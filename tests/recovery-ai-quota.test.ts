import assert from "node:assert/strict";
import test from "node:test";
import { aiAllowance, aiDay, aiLimitMessages, aiQuotaBlock, recoveryAiLimits } from "@/modules/demand-recovery/domain/recovery-ai-quota";

const now = new Date("2026-11-30T23:58:00Z");
const defaults = recoveryAiLimits({});
const available = { admin: false, hasUser: true, user: 0, workspace: 0, shared: 0, active: 0, minute: 0, daily: 0, adminTokens: 0, now };
const block = (input: Partial<typeof available>) => aiQuotaBlock({ ...available, ...input }, defaults)?.code;

test("quota defaults reject invalid settings and respect deliberate overrides", () => {
  assert.deepEqual(defaults, {
    adminRuns: 30, userRuns: 10, workspaceRuns: 20, sharedRuns: 50, adminTokens: 90_000,
    dailyTokens: 150_000, minuteTokens: 7_000, runTokens: 6_000, concurrentRuns: 1,
  });
  const limits = recoveryAiLimits({ RECOVERY_AI_ADMIN_DAILY_RUNS: "-1", RECOVERY_AI_PROSPECT_USER_DAILY_RUNS: "", RECOVERY_AI_MAX_DAILY_RUNS: "42", RECOVERY_AI_MAX_RUN_TOKENS: "1234.5" });
  assert.equal(limits.adminRuns, 30);
  assert.equal(limits.userRuns, 10);
  assert.equal(limits.sharedRuns, 42);
  assert.equal(limits.runTokens, 6_000);
});

test("admins, prospects, and credential trials use their own allowances", () => {
  assert.equal(block({ admin: true, user: 29, workspace: 20 }), undefined);
  assert.equal(block({ admin: true, user: 30 }), "ADMIN_DAILY_RUN_LIMIT");
  assert.equal(block({ user: 9, workspace: 19 }), undefined);
  assert.equal(block({ user: 10 }), "PROSPECT_USER_DAILY_RUN_LIMIT");
  assert.equal(block({ workspace: 20 }), "PROSPECT_ORG_DAILY_RUN_LIMIT");
  assert.equal(block({ hasUser: false, user: 10, workspace: 19 }), undefined);
  assert.equal(block({ hasUser: false, workspace: 20 }), "PROSPECT_ORG_DAILY_RUN_LIMIT");
});

test("both Groq calls fit inside the reservation and shared safety limits apply to admins", () => {
  for (const admin of [true, false]) {
    assert.equal(block({ admin, shared: 49, daily: 144_000, minute: 1_000 }), undefined);
    assert.equal(block({ admin, shared: 50 }), "DAILY_RUN_LIMIT_REACHED");
    assert.equal(block({ admin, daily: 144_001 }), "TOKEN_DAILY_LIMIT_REACHED");
    assert.equal(block({ admin, minute: 1_001 }), "TOKEN_MINUTE_LIMIT_REACHED");
    assert.equal(block({ admin, active: 1 }), "CONCURRENCY_LIMIT_REACHED");
  }
  assert.equal(block({ admin: true, adminTokens: 84_000 }), undefined);
  assert.equal(block({ admin: true, adminTokens: 84_001 }), "ADMIN_TOKEN_POOL_LIMIT");
  assert.equal(block({ admin: false, adminTokens: 90_000 }), undefined);
});

test("UTC reset and allowance metadata are deterministic, and messages identify the blocking budget", () => {
  assert.equal(aiDay(now).start.toISOString(), "2026-11-30T00:00:00.000Z");
  const { retryAt, code } = aiQuotaBlock({ ...available, workspace: 20 }, defaults)!;
  assert.equal(retryAt.toISOString(), "2026-12-01T00:00:00.000Z");
  assert.match(aiLimitMessages[code], /workspace/);
  assert.match(aiLimitMessages.PROVIDER_RATE_LIMITED, /provider/);
  assert.deepEqual(aiAllowance(false, 3, now, defaults), { admin: false, limit: 10, remaining: 7, resetsAt: retryAt.toISOString() });
  assert.equal(aiAllowance(true, 6, now, defaults).remaining, 24);
});
