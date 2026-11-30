import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { validateAgentInterpretation } from "@/modules/demand-recovery/domain/agent-interpretation";

const root = process.cwd();
const provider = readFileSync(join(root, "lib/enterprise/recovery-agent-provider.ts"), "utf8");
const runtime = readFileSync(join(root, "lib/enterprise/recovery-agent-runs.ts"), "utf8");
const route = readFileSync(join(root, "app/api/account/enterprise-recovery-agent-runs/route.ts"), "utf8");
const schema = readFileSync(join(root, "prisma/schema.prisma"), "utf8");

test("agent interpretation accepts only bounded approved read tools", () => {
  assert.deepEqual(validateAgentInterpretation({ requestedComponent: "engine air filter", quantity: 2, qualifiers: ["factory airbox"], toolPlan: ["CHECK_APPLICATION", "CHECK_INVENTORY"], explanation: "Explicit request details extracted." }), {
    requestedComponent: "engine air filter", quantity: 2, qualifiers: ["factory airbox"], toolPlan: ["CHECK_APPLICATION", "CHECK_INVENTORY"], explanation: "Explicit request details extracted.",
  });
  assert.equal(validateAgentInterpretation({ requestedComponent: "filter", quantity: 1, qualifiers: [], toolPlan: ["ORDER_PART"], explanation: "Order it." }), null);
  assert.equal(validateAgentInterpretation({ requestedComponent: "filter", quantity: 101, qualifiers: [], toolPlan: [], explanation: "Too many." }), null);
});

test("provider uses strict non-retained structured output with bounded duration and tokens", () => {
  assert.match(provider, /store: false/);
  assert.match(provider, /strict: true/);
  assert.match(provider, /additionalProperties: false/);
  assert.match(provider, /max_output_tokens/);
  assert.match(provider, /controller\.abort/);
  assert.match(provider, /RECOVERY_AI_INPUT_COST_MICROS_PER_MILLION_TOKENS/);
});

test("durable runtime is tenant scoped, idempotent, cancellable, and model calls stay outside transactions", () => {
  assert.match(schema, /model EnterpriseRecoveryAgentRun/);
  assert.match(schema, /@@unique\(\[organizationId, idempotencyKey\]\)/);
  assert.match(route, /getPartnerImportMembership/);
  assert.match(runtime, /CONCURRENCY_LIMIT_REACHED/);
  assert.match(runtime, /DAILY_RUN_LIMIT_REACHED/);
  assert.match(runtime, /DAILY_SPEND_LIMIT_REACHED/);
  assert.match(runtime, /cancelRequestedAt/);
  const transactionBody = runtime.slice(runtime.indexOf("async function reserveRun"));
  assert.doesNotMatch(transactionBody, /interpretRecoveryRequest\(/);
  assert.match(runtime, /execution: "BLOCKED"/);
});
