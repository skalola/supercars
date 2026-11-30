import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { explicitEngineAirFilter, parseAgentInterpretation, validateAgentInterpretation } from "@/modules/demand-recovery/domain/agent-interpretation";

const root = process.cwd();
const provider = readFileSync(join(root, "lib/enterprise/recovery-agent-provider.ts"), "utf8");
const runtime = readFileSync(join(root, "lib/enterprise/recovery-agent-runs.ts"), "utf8");
const quota = readFileSync(join(root, "modules/demand-recovery/domain/recovery-ai-quota.ts"), "utf8");
const route = readFileSync(join(root, "app/api/account/enterprise-recovery-agent-runs/route.ts"), "utf8");
const schema = readFileSync(join(root, "prisma/schema.prisma"), "utf8");

test("execution-unit reservation runs inside the idempotency transaction after replay detection", () => {
  const reservation = runtime.slice(runtime.indexOf("async function reserveRun"), runtime.indexOf("async function finishCancelled"));
  const lock = reservation.indexOf("pg_advisory_xact_lock");
  const replay = reservation.indexOf("if (existing)");
  const debit = reservation.indexOf("input.reserveExecutionUnit");
  const create = reservation.indexOf("tx.enterpriseRecoveryAgentRun.create");
  assert.ok(lock >= 0 && lock < replay && replay < debit && debit < create);
  assert.match(reservation, /reserveExecutionUnit\?\.\(tx, now\)/);
});

test("an explicit engine air filter request survives missing model extraction", () => {
  assert.equal(explicitEngineAirFilter("I need an engine air filter for a 2020 Honda Civic."), "engine air filter");
  assert.equal(explicitEngineAirFilter("I need a cabin air filter for a 2020 Honda Civic."), null);
  assert.equal(explicitEngineAirFilter("I need an engine air filter or a cabin air filter."), null);
  assert.equal(explicitEngineAirFilter("What is the difference between an engine air filter and a cabin filter?"), null);
});

test("agent interpretation accepts only bounded approved read tools", () => {
  assert.deepEqual(validateAgentInterpretation({ requestedComponent: "engine air filter", position: null, quantity: 2, currentConfiguration: "factory airbox", qualifiers: ["factory airbox"], toolPlan: ["CHECK_APPLICATION", "CHECK_INVENTORY"], evidenceReferences: ["reviewed-row-1"], unresolvedConditions: [], explanation: "Explicit request details extracted." }), {
    requestedComponent: "engine air filter", position: null, quantity: 2, currentConfiguration: "factory airbox", qualifiers: ["factory airbox"], toolPlan: ["CHECK_APPLICATION", "CHECK_INVENTORY"], evidenceReferences: ["reviewed-row-1"], unresolvedConditions: [], explanation: "Explicit request details extracted.",
  });
  assert.equal(validateAgentInterpretation({ requestedComponent: "filter", quantity: 1, qualifiers: [], toolPlan: ["ORDER_PART"], explanation: "Order it." }), null);
  assert.equal(validateAgentInterpretation({ requestedComponent: "filter", quantity: 101, qualifiers: [], toolPlan: [], explanation: "Too many." }), null);
});

test("truncated output and invented evidence fail closed", () => {
  assert.equal(parseAgentInterpretation('{"requestedComponent":"filter"', new Set()), null);
  const result = JSON.stringify({ requestedComponent: "engine air filter", position: null, quantity: 1, currentConfiguration: null, qualifiers: [], toolPlan: ["CHECK_APPLICATION"], evidenceReferences: ["invented-row"], unresolvedConditions: [], explanation: "Candidate found." });
  assert.equal(parseAgentInterpretation(result, new Set(["reviewed-row-1"])), null);
});

test("Groq provider separates sequential tool use from strict structured output", () => {
  assert.match(provider, /api\.groq\.com\/openai\/v1\/chat\/completions/);
  assert.match(provider, /GROQ_API_KEY/);
  assert.match(provider, /openai\/gpt-oss-20b/);
  assert.doesNotMatch(provider, /parallel_tool_calls/);
  assert.match(provider, /message\.tool_calls\.length !== 1/);
  assert.match(provider, /include_reasoning: false/);
  assert.match(provider, /reasoning_effort: "low"/);
  assert.match(provider, /strict: true/);
  assert.match(provider, /additionalProperties: false/);
  assert.match(provider, /max_completion_tokens/);
  assert.match(provider, /controller\.abort/);
  assert.match(provider, /x-ratelimit-remaining-tokens/);
});

test("durable runtime is tenant scoped, idempotent, cancellable, and model calls stay outside transactions", () => {
  assert.match(schema, /model EnterpriseRecoveryAgentRun/);
  assert.match(schema, /@@unique\(\[organizationId, idempotencyKey\]\)/);
  assert.match(route, /getPartnerImportMembership/);
  assert.match(quota, /CONCURRENCY_LIMIT_REACHED/);
  assert.match(quota, /DAILY_RUN_LIMIT_REACHED/);
  assert.match(quota, /TOKEN_MINUTE_LIMIT_REACHED/);
  assert.match(quota, /TOKEN_DAILY_LIMIT_REACHED/);
  assert.match(runtime, /pg_advisory_xact_lock/);
  assert.match(runtime, /resumeRecoveryAgent/);
  assert.match(runtime, /cancelRequestedAt/);
  const transactionBody = runtime.slice(runtime.indexOf("async function reserveRun"));
  assert.doesNotMatch(transactionBody, /interpretRecoveryRequest\(/);
  assert.match(runtime, /execution: "BLOCKED"/);
});
