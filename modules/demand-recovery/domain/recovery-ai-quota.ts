const settings = {
  adminRuns: ["RECOVERY_AI_ADMIN_DAILY_RUNS", 50, 1, 100],
  userRuns: ["RECOVERY_AI_PROSPECT_USER_DAILY_RUNS", 10, 1, 100],
  workspaceRuns: ["RECOVERY_AI_PROSPECT_ORG_DAILY_RUNS", 20, 1, 100],
  sharedRuns: ["RECOVERY_AI_MAX_DAILY_RUNS", 80, 1, 100],
  adminTokens: ["RECOVERY_AI_ADMIN_POOL_TOKENS_PER_DAY", 90_000, 1_000, 1_000_000],
  dailyTokens: ["RECOVERY_AI_MAX_TOKENS_PER_DAY", 150_000, 10_000, 1_000_000],
  minuteTokens: ["RECOVERY_AI_MAX_TOKENS_PER_MINUTE", 7_000, 1_000, 100_000],
  runTokens: ["RECOVERY_AI_MAX_RUN_TOKENS", 6_000, 1_000, 12_000],
  concurrentRuns: ["RECOVERY_AI_MAX_CONCURRENT_RUNS", 1, 1, 5],
} as const;

export function recoveryAiLimits(env: Readonly<Record<string, string | undefined>> = process.env) {
  const limits = Object.fromEntries(Object.entries(settings).map(([key, [name, fallback, min, max]]) => {
    const value = Number(env[name]);
    return [key, Number.isInteger(value) && value >= min && value <= max ? value : fallback];
  })) as Record<keyof typeof settings, number>;
  limits.adminTokens = Math.min(limits.adminTokens, limits.dailyTokens);
  return limits;
}

export type AiAllowance = { admin: boolean; limit: number; remaining: number; resetsAt: string };

export function aiDay(now: Date) {
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  return { start, reset: new Date(start.getTime() + 86_400_000) };
}

export function aiAllowance(admin: boolean, count: number, now: Date, limits = recoveryAiLimits()): AiAllowance {
  const limit = admin ? limits.adminRuns : limits.userRuns;
  return { admin, limit, remaining: Math.max(0, limit - count), resetsAt: aiDay(now).reset.toISOString() };
}

export function aiQuotaBlock(input: {
  admin: boolean; hasUser: boolean; user: number; workspace: number; shared: number;
  active: number; minute: number; daily: number; adminTokens: number; now: Date; plannedTokens?: number;
}, limits = recoveryAiLimits()) {
  const reset = aiDay(input.now).reset;
  const planned = input.plannedTokens ?? limits.runTokens;
  if (input.active >= limits.concurrentRuns) return { code: "CONCURRENCY_LIMIT_REACHED", retryAt: new Date(input.now.getTime() + 30_000) };
  if (input.shared >= limits.sharedRuns) return { code: "DAILY_RUN_LIMIT_REACHED", retryAt: reset };
  if (input.admin && input.user >= limits.adminRuns) return { code: "ADMIN_DAILY_RUN_LIMIT", retryAt: reset };
  if (!input.admin && input.hasUser && input.user >= limits.userRuns) return { code: "PROSPECT_USER_DAILY_RUN_LIMIT", retryAt: reset };
  if (!input.admin && input.workspace >= limits.workspaceRuns) return { code: "PROSPECT_ORG_DAILY_RUN_LIMIT", retryAt: reset };
  if (!planned) return null;
  if (input.daily + planned > limits.dailyTokens) return { code: "TOKEN_DAILY_LIMIT_REACHED", retryAt: reset };
  if (input.admin && input.adminTokens + planned > limits.adminTokens) return { code: "ADMIN_TOKEN_POOL_LIMIT", retryAt: reset };
  if (input.minute + planned > limits.minuteTokens) return { code: "TOKEN_MINUTE_LIMIT_REACHED", retryAt: new Date(input.now.getTime() + 60_000) };
  return null;
}

export const aiLimitMessages: Readonly<Record<string, string>> = {
  CONCURRENCY_LIMIT_REACHED: "The Assistant is processing another AI enquiry.",
  DAILY_RUN_LIMIT_REACHED: "SupercarDash has reached its shared daily AI run limit.",
  ADMIN_DAILY_RUN_LIMIT: "You’ve reached your daily admin testing allowance.",
  PROSPECT_USER_DAILY_RUN_LIMIT: "You’ve reached your daily AI run allowance.",
  PROSPECT_ORG_DAILY_RUN_LIMIT: "This workspace has reached its shared daily AI run allowance.",
  TOKEN_DAILY_LIMIT_REACHED: "SupercarDash has reached its shared daily AI token budget.",
  ADMIN_TOKEN_POOL_LIMIT: "Site admins have reached their shared daily testing token budget.",
  TOKEN_MINUTE_LIMIT_REACHED: "The Assistant has reached its short-term AI token limit.",
  RUN_TOKEN_LIMIT_EXCEEDED: "This enquiry exceeds the AI token budget for a single run. Try a shorter request.",
  PROVIDER_RATE_LIMITED: "The AI provider has temporarily reached its capacity.",
};

export function rollingTokenRetry(used: readonly { at: Date; tokens: number }[], planned: number, capacity: number, now: Date) {
  const window = used.filter(({ at }) => at.getTime() + 60_000 > now.getTime()).sort((a, b) => a.at.getTime() - b.at.getTime());
  let charged = window.reduce((sum, entry) => sum + entry.tokens, 0);
  if (charged + planned <= capacity) return null;
  for (const entry of window) {
    charged -= entry.tokens;
    if (charged + planned <= capacity) return new Date(entry.at.getTime() + 60_000);
  }
  return null;
}
