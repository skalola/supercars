import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { canDeliverIntegrationWebhook, canExecuteIntegration } from "@/modules/integration-center/domain/adapter-policy";
import { runBoundedBatch } from "@/modules/integration-center/application/run-bounded-batch";
import { integrationWebhookPayload, integrationWebhookSigningInput } from "@/modules/integration-center/domain/webhook";

const adapter = { id: "adapter", organizationId: "org-a", environment: "live" as const, workflow: "VEHICLE_RESOLUTION_BATCH" as const, status: "VALIDATED" as const, validatedAt: new Date(), webhookUrl: "https://partner.example/webhooks/supercardash", webhookSigningKeyId: "partner-a" };

test("integration execution requires the exact validated tenant workflow", () => {
  assert.equal(canExecuteIntegration(adapter, "org-a", "live", "VEHICLE_RESOLUTION_BATCH"), true);
  assert.equal(canExecuteIntegration(adapter, "org-b", "live", "VEHICLE_RESOLUTION_BATCH"), false);
  assert.equal(canExecuteIntegration({ ...adapter, status: "DRAFT" }, "org-a", "live", "VEHICLE_RESOLUTION_BATCH"), false);
});

test("webhooks require validated HTTPS adapters with a signing-key reference", () => {
  assert.equal(canDeliverIntegrationWebhook(adapter), true);
  assert.equal(canDeliverIntegrationWebhook({ ...adapter, webhookUrl: "http://localhost:3000/hook" }), false);
  assert.equal(canDeliverIntegrationWebhook({ ...adapter, webhookUrl: "https://169.254.169.254/hook" }), false);
  assert.equal(canDeliverIntegrationWebhook({ ...adapter, webhookUrl: "https://10.0.0.2/hook" }), false);
  assert.equal(canDeliverIntegrationWebhook({ ...adapter, webhookSigningKeyId: null }), false);
});

test("bounded batches isolate item failures and emit a resumable checkpoint", async () => {
  const batch = await runBoundedBatch({ items: [1, 2, 3], evaluate: async (item) => { if (item === 2) throw { code: "UNRESOLVED" }; return item * 2; } });
  assert.deepEqual(batch.results.map((result) => result.status), ["SUCCEEDED", "FAILED", "SUCCEEDED"]);
  assert.deepEqual(batch.checkpoint, { nextIndex: 3, processedCount: 3, succeededCount: 2, failedCount: 1, complete: true });
});

test("bounded batches stop at their execution budget without losing position", async () => {
  let tick = 0;
  const batch = await runBoundedBatch({ items: [1, 2, 3], durationLimitMs: 2, now: () => tick++, evaluate: async (item) => item });
  assert.equal(batch.checkpoint.complete, false);
  assert.equal(batch.checkpoint.nextIndex, 1);
  const resumed = await runBoundedBatch({ items: [1, 2, 3], checkpoint: batch.checkpoint, evaluate: async (item) => item });
  assert.deepEqual(resumed.checkpoint, { nextIndex: 3, processedCount: 3, succeededCount: 3, failedCount: 0, complete: true });
});

test("batch size and webhook signing inputs are deterministic and bounded", async () => {
  await assert.rejects(() => runBoundedBatch({ items: Array.from({ length: 11 }), evaluate: async () => null }), /between 1 and 10/);
  const payload = integrationWebhookPayload({ eventId: "evt", eventType: "batch.completed", occurredAt: "2026-01-01T00:00:00.000Z", data: { runId: "run" } });
  assert.equal(integrationWebhookSigningInput(10, payload), `10.${payload}`);
});

test("integration persistence is additive and isolated from consumer domains", () => {
  const migration = readFileSync(resolve("prisma/migrations/20261129220000_add_enterprise_integration_center/migration.sql"), "utf8");
  assert.match(migration, /CREATE TABLE "EnterpriseIntegrationAdapter"/);
  assert.match(migration, /CREATE TABLE "EnterpriseBatchRun"/);
  assert.doesNotMatch(migration, /ALTER TABLE "(?:User|Vehicle|Payment|Fulfillment|Part|Meet|CarClub)/);
  assert.doesNotMatch(migration, /DROP TABLE|DROP COLUMN/);
});
