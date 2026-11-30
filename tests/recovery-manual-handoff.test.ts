import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildManualHandoffArtifact, hashManualHandoffArtifact, parseManualHandoffRequest } from "../modules/demand-recovery/domain/manual-handoff";

test("manual handoff requests require bounded idempotency keys", () => {
  assert.deepEqual(parseManualHandoffRequest({ idempotencyKey: "handoff:case-123" }), { idempotencyKey: "handoff:case-123" });
  assert.equal(parseManualHandoffRequest({ idempotencyKey: "short" }), null);
  assert.equal(parseManualHandoffRequest({}), null);
});

test("manual handoff artifacts are deterministic, bounded, and integrity hashed", () => {
  const artifact = buildManualHandoffArtifact({
    packageId: "package-1",
    generatedAt: new Date("2026-12-01T12:00:00.000Z"),
    requestReference: "request-1",
    productReference: "product-1",
    evidenceReferences: ["reviewed-application-1"],
    quantity: 2,
    unitPriceMinor: 12900,
    currency: "USD",
    deliveryDays: 3,
    expiresAt: new Date("2026-12-01T18:00:00.000Z"),
  });
  assert.equal(artifact.quote.totalPriceMinor, 25800);
  assert.equal(artifact.controls.externalDelivery, "DISABLED");
  assert.equal(artifact.controls.execution, "BLOCKED");
  assert.match(hashManualHandoffArtifact(artifact), /^[a-f0-9]{64}$/);
  assert.equal(hashManualHandoffArtifact(artifact), hashManualHandoffArtifact(artifact));
});

test("manual handoff creation is tenant scoped, audited, and has no external execution", () => {
  const source = readFileSync(join(import.meta.dirname, "../lib/enterprise/recovery-manual-handoff.ts"), "utf8");
  assert.match(source, /organizationId_idempotencyKey/);
  assert.match(source, /status !== "RELEASE_AUTHORIZED"/);
  assert.match(source, /externalDelivery: "DISABLED"/);
  assert.match(source, /executionStatus: "BLOCKED"/);
  assert.doesNotMatch(source, /fetch\(|sendMail|webhook|order\.create|reservation\.create|payment/i);
});
