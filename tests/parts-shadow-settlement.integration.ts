// TEST_PARTS_SHADOW_DATABASE_URL must refer to a disposable, migrated test branch.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import test from "node:test";
import { promisify } from "node:util";
import { prisma } from "@/lib/prisma";
import { runRecoveryAgent } from "@/lib/enterprise/recovery-agent-runs";
import { expireInterruptedPartsRuns, settlePartsShadowUsage } from "@/lib/enterprise/parts-shadow-settlement";
import { PARTS_SHADOW_RATE } from "@/modules/enterprise-billing/domain/parts-shadow-billing";
import { waivePartsShadowSettlement } from "@/modules/enterprise-billing/infrastructure/parts-shadow-waiver";
import { PARTNER_IMPORT_VERSION } from "@/modules/demand-recovery/domain/partner-import";

test("terminal shadow settlements are tenant-scoped and persisted once across replay", {
  skip: !process.env.TEST_PARTS_SHADOW_DATABASE_URL,
}, async (t) => {
  process.env.DATABASE_URL = process.env.TEST_PARTS_SHADOW_DATABASE_URL!;
  const tag = crypto.randomUUID();
  const org = await prisma.enterpriseOrganization.create({
    data: { slug: `shadow-fixture-${tag}`, name: "Shadow fixture", partnerType: "PARTS_RESELLER" },
  });
  t.after(async () => {
    await prisma.enterprisePartsShadowWaiver.deleteMany({ where: { settlement: { organizationId: org.id } } });
    await prisma.enterprisePartsShadowSettlement.deleteMany({ where: { organizationId: org.id } });
    await prisma.enterpriseRecoveryAgentRun.deleteMany({ where: { organizationId: org.id } });
    await prisma.enterpriseEnquiryConversation.deleteMany({ where: { organizationId: org.id } });
    await prisma.enterpriseOrganization.delete({ where: { id: org.id } });
    await prisma.$disconnect();
  });
  process.env.PARTS_SHADOW_BILLING_ORGANIZATIONS = org.id;

  const revision = await prisma.enterpriseEnquiryDatasetRevision.create({
    data: { organizationId: org.id, name: "Shadow sample", classification: "CUSTOMER", sourceReference: "Fixture",
      checksum: tag, recordCount: 0, records: [] },
  });
  const args = {
    organizationId: org.id, actorUserId: null,
    credential: { id: "isolated-live-credential", environment: "live" as const },
    idempotencyKey: "sku-stock", source: { version: PARTNER_IMPORT_VERSION, records: [] },
    snapshot: { task: "CHECK_STOCK" },
    turn: { datasetRevisionId: revision.id, title: "Check stock", message: "Check stock", vehicle: { mode: "PRODUCT" } },
    reserveExecutionUnit: async () => {},
  };
  const first = await runRecoveryAgent(args);
  const duplicate = await runRecoveryAgent(args);
  assert.equal(duplicate.id, first.id);
  assert.equal(duplicate.replayed, true);
  const row = await prisma.enterprisePartsShadowSettlement.findUniqueOrThrow({ where: { runId: first.id } });
  assert.equal(row.credentialId, args.credential.id);
  assert.equal(row.rateVersion, PARTS_SHADOW_RATE.version);
  assert.equal(row.deterministicTurns, 1);
  const sandbox = await runRecoveryAgent({ ...args, idempotencyKey: "sandbox", credential: { id: "sandbox", environment: "test" } });
  assert.equal(await prisma.enterprisePartsShadowSettlement.findUnique({ where: { runId: sandbox.id } }), null);
  delete process.env.PARTS_SHADOW_BILLING_ORGANIZATIONS;
  const notEnrolled = await runRecoveryAgent({ ...args, idempotencyKey: "not-enrolled" });
  assert.equal(await prisma.enterprisePartsShadowSettlement.findUnique({ where: { runId: notEnrolled.id } }), null);
  const expired = await prisma.enterpriseRecoveryAgentRun.create({
    data: { organizationId: org.id, actorCredentialId: args.credential.id, idempotencyKey: "stopped", inputHash: "test",
      provider: "GROQ", model: "fixture", input: {}, shadowRateVersion: PARTS_SHADOW_RATE.version, updatedAt: new Date(0) },
  });
  await prisma.$transaction((tx) => expireInterruptedPartsRuns(tx, new Date()));
  const waived = await prisma.enterprisePartsShadowSettlement.findUniqueOrThrow({ where: { runId: expired.id } });
  assert.equal(waived.disposition, "WAIVED");

  const measured = await prisma.enterpriseRecoveryAgentRun.create({
    data: { organizationId: org.id, actorCredentialId: args.credential.id, idempotencyKey: "measured", inputHash: "fixture", status: "COMPLETED",
      provider: "GROQ", model: "fixture", input: {}, shadowRateVersion: PARTS_SHADOW_RATE.version, completedAt: new Date(),
      promptTokens: 400, completionTokens: 115, totalTokens: 515, providerRequests: 1, reservedTokens: 3_000 },
  });
  await prisma.$transaction(async (tx) => {
    await settlePartsShadowUsage(tx, measured, args, true);
    await settlePartsShadowUsage(tx, measured, args, false);
  });
  const usage = await prisma.enterprisePartsShadowSettlement.findUniqueOrThrow({ where: { runId: measured.id } });
  assert.equal(usage.inputTokens, 400);
  assert.equal(usage.outputTokens, 115);
  assert.equal(usage.disposition, "MEASURED");

  const adjustment = { organizationId: org.id, runId: measured.id, operator: "fixture-operator", reason: "Test correction" };
  await assert.rejects(waivePartsShadowSettlement(prisma, { ...adjustment, organizationId: "other" }), /No chargeable/);
  const voided = await waivePartsShadowSettlement(prisma, adjustment);
  assert.deepEqual(await waivePartsShadowSettlement(prisma, adjustment), voided);
  await assert.rejects(waivePartsShadowSettlement(prisma, { ...adjustment, reason: "Different reason" }), /different waiver/);
  const statementUsage = await prisma.enterprisePartsShadowSettlement.aggregate({
    where: { organizationId: org.id, waiver: null },
    _sum: { inputTokens: true, outputTokens: true, deterministicTurns: true },
  });
  assert.deepEqual(statementUsage._sum, { inputTokens: 0, outputTokens: 0, deterministicTurns: 1 });
  assert.equal((await prisma.enterprisePartsShadowSettlement.findUniqueOrThrow({ where: { runId: measured.id } })).inputTokens, 400);
  const month = measured.completedAt!.toISOString().slice(0, 7);
  const { stdout } = await promisify(execFile)(process.execPath, [
    "--import", "tsx", "scripts/parts-shadow-statement.ts", org.id, month,
  ]);
  const report = JSON.parse(stdout);
  assert.equal(report.waivedRuns, 1);
  assert.deepEqual(report.statement.lines.map((line: { units: string }) => line.units), ["0", "0", "1"]);
});
