// Set TEST_RECOVERY_AI_DATABASE_URL to an isolated, migrated Neon test branch.
// Run with: node --conditions=react-server --import tsx --test tests/recovery-ai-ledger.integration.ts
import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "@/lib/prisma";
import { getAiAllowance, runRecoveryAgent, RecoveryAgentRunError } from "@/lib/enterprise/recovery-agent-runs";
import { PARTNER_IMPORT_VERSION } from "@/modules/demand-recovery/domain/partner-import";

const testDatabase = process.env.TEST_RECOVERY_AI_DATABASE_URL;
const source = { version: PARTNER_IMPORT_VERSION, records: [{
  kind: "UNRESOLVED_REQUEST", externalId: "fixture", requestText: "Need an engine air filter for a 2020 Honda Civic",
  requestedComponent: "engine air filter", make: "Honda", model: "Civic", year: 2020, quantity: 1,
}] };
const expectError = (code: string) => (error: unknown) => error instanceof RecoveryAgentRunError && error.code === code;

test("the durable reservation isolates admins, credentials, retries, and deterministic runs", { skip: !testDatabase }, async (t) => {
  assert.ok(testDatabase);
  process.env.DATABASE_URL = testDatabase;
  delete process.env.GROQ_API_KEY;

  const tag = crypto.randomUUID();
  const users = await Promise.all(["ADMIN", "USER", "USER"].map((role, index) => prisma.user.create({
    data: { role, email: `quota-${tag}-${index}@example.com` },
  })));
  const [admin, prospect, colleague] = users;
  const organization = await prisma.enterpriseOrganization.create({
    data: { slug: `quota-${tag}`, name: "Quota fixture", partnerType: "PARTS_RESELLER",
      memberships: { create: users.map(({ id }) => ({ userId: id, role: "OWNER" })) } },
  });
  const organizationId = organization.id;
  t.after(async () => {
    await prisma.enterpriseRecoveryAgentRun.deleteMany({ where: { organizationId } });
    await prisma.enterpriseEnquiryConversation.deleteMany({ where: { organizationId } });
    await prisma.enterpriseOrganization.delete({ where: { id: organizationId } });
    await prisma.user.deleteMany({ where: { id: { in: users.map(({ id }) => id) } } });
    await prisma.$disconnect();
  });
  const execute = (actorUserId: string | null, idempotencyKey: string, credential?: { id: string; environment: "test" }) =>
    runRecoveryAgent({ organizationId, actorUserId, idempotencyKey, source, credential });
  const seed = async (actorUserId: string | null, siteAdminRun: boolean, count: number, tokens = 100) => {
    const createdAt = new Date();
    const completedAt = new Date(createdAt.getTime() - 90_000);
    await prisma.enterpriseRecoveryAgentRun.createMany({ data: Array.from({ length: count }, () => ({
      organizationId, actorUserId, siteAdminRun, idempotencyKey: crypto.randomUUID(), inputHash: "fixture",
      status: "COMPLETED", provider: "GROQ", model: "fixture", input: {}, reservedTokens: tokens,
      totalTokens: tokens, providerRequests: 2, createdAt, completedAt,
    })) });
  };

  await seed(admin.id, true, 6);
  await seed(prospect.id, false, 9);
  await seed(null, false, 10);
  await assert.rejects(execute(admin.id, "before-provider"), expectError("PROVIDER_NOT_CONFIGURED"));
  assert.equal((await getAiAllowance(admin.id)).remaining, 44);
  await assert.rejects(execute(prospect.id, "workspace-seat-20"), expectError("PROVIDER_NOT_CONFIGURED"));
  assert.equal((await getAiAllowance(prospect.id)).remaining, 1);

  process.env.GROQ_API_KEY = "mock-only";
  let signalStarted!: () => void;
  let releaseProvider!: () => void;
  const started = new Promise<void>((resolve) => { signalStarted = resolve; });
  const waiting = new Promise<void>((resolve) => { releaseProvider = resolve; });
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    signalStarted();
    await waiting;
    return Response.json({ usage: { prompt_tokens: 75, completion_tokens: 25, total_tokens: 100 }, choices: [] });
  });
  const pending = execute(prospect.id, "same-key");
  const failure = assert.rejects(pending, expectError("PROVIDER_TOOL_CALL_INVALID"));
  await Promise.race([started, failure.then(() => { throw new Error("Provider did not start"); })]);
  try {
    const replay = await execute(prospect.id, "same-key");
    assert.equal(replay.replayed, true);
    assert.equal(replay.status, "RUNNING");
    await assert.rejects(execute(admin.id, "concurrent"), expectError("CONCURRENCY_LIMIT_REACHED"));
  } finally {
    releaseProvider();
    await failure;
  }

  const replay = await execute(prospect.id, "same-key");
  assert.equal(replay.replayed, true);
  assert.equal(replay.providerRequests, 1);
  assert.equal(replay.reservedTokens, 100);
  assert.equal(fetch.mock.callCount(), 1);
  await assert.rejects(execute(prospect.id, "prospect-user-limit"), expectError("PROSPECT_USER_DAILY_RUN_LIMIT"));
  await assert.rejects(execute(colleague.id, "workspace-owner-limit"), expectError("PROSPECT_ORG_DAILY_RUN_LIMIT"));
  await assert.rejects(execute(null, "trial-key-limit", { id: "test-key", environment: "test" }), expectError("PROSPECT_ORG_DAILY_RUN_LIMIT"));

  const dataset = await prisma.enterpriseEnquiryDatasetRevision.create({
    data: { organizationId, classification: "SAMPLE", name: "Quota sample", sourceReference: "Synthetic", checksum: tag, recordCount: 0, records: [] },
  });
  const deterministic = await runRecoveryAgent({
    organizationId, actorUserId: prospect.id, idempotencyKey: "free-stock",
    source: { version: PARTNER_IMPORT_VERSION, records: [] }, snapshot: { task: "CHECK_STOCK" },
    turn: { datasetRevisionId: dataset.id, title: "Stock check", message: "Check stock", vehicle: { mode: "PRODUCT" } },
  });
  assert.equal(deterministic.provider, "NONE");
  assert.equal(deterministic.reservedTokens, 0);
  assert.equal(fetch.mock.callCount(), 1);

  await prisma.enterpriseRecoveryAgentRun.update({
    where: { id: replay.id }, data: { reservedTokens: 1_267, totalTokens: 1_267, completedAt: new Date() },
  });
  await assert.rejects(execute(admin.id, "adjacent-call"), expectError("PROVIDER_TOOL_CALL_INVALID"));
  assert.equal(fetch.mock.callCount(), 2, "actual usage leaves capacity for an immediately adjacent request");

  await seed(admin.id, true, 1, 89_000);
  await assert.rejects(execute(admin.id, "admin-pool"), expectError("ADMIN_TOKEN_POOL_LIMIT"));
  await seed(null, false, 1, 60_000);
  await assert.rejects(execute(admin.id, "shared-token"), expectError("TOKEN_DAILY_LIMIT_REACHED"));
  assert.equal(fetch.mock.callCount(), 2);
});
