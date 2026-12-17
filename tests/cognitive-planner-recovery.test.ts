import test from "node:test";
import assert from "node:assert/strict";
import { planCognitiveInquiry } from "../lib/enterprise/recovery-agent-provider";

for (const audience of ["OWNER", "SHOP"] as const) {
  test(audience + " revises an inapplicable tool once within one metered investigation", async t => {
    const previous = process.env.GROQ_API_KEY;
    process.env.GROQ_API_KEY = "local-test";
    t.after(() => {
      if (previous === undefined) delete process.env.GROQ_API_KEY;
      else process.env.GROQ_API_KEY = previous;
    });
    let calls = 0;
    const reservations: number[] = [];
    t.mock.method(globalThis, "fetch", async (_url: unknown, options: RequestInit) => {
      const body = JSON.parse(String(options.body));
      calls++;
      if (calls === 2) assert.match(body.messages.at(-1).content, /TOOL_NOT_APPLICABLE/);
      const plan = {calculation:calls === 1 ? "difference q0 q8" : "difference q0 q1",
        method:"none", passage:"none", contradiction:"none", facts:[]};
      return Response.json({choices:[{message:{content:JSON.stringify(plan)}}],
        usage:{prompt_tokens:90, completion_tokens:30, total_tokens:120}});
    });
    const result = await planCognitiveInquiry({observations:["The measured pressure fell from 170 psi to 125 psi. What is the difference?"], systems:[], cognitive:audience},
      {reserve:async tokens => { reservations.push(tokens); }});
    assert.equal(result.review?.status, "VALIDATED");
    assert.match(result.review?.result?.finding ?? "", /45/);
    assert.equal(result.recovery?.reason, "TOOL_NOT_APPLICABLE");
    assert.equal(reservations.length, 2);
    assert.equal(result.usage.totalTokens, 240);
  });
}

test("missing evidence stops immediately and a second rejected selection stops after one retry", async t => {
  const previous = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = "local-test";
  t.after(() => {
    if (previous === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = previous;
  });
  let calculation = "none";
  t.mock.method(globalThis, "fetch", async () => Response.json({
    choices:[{message:{content:JSON.stringify({calculation, method:"none", passage:"none", contradiction:"none", facts:[]})}}],
    usage:{prompt_tokens:100, completion_tokens:20, total_tokens:120},
  }));
  const input = {observations:["The input fell from 13 V to 8 V. What is the difference?"], systems:[], cognitive:"SHOP" as const};
  const execution = {reserve:async () => {}};
  const empty = await planCognitiveInquiry(input, execution);
  assert.equal(empty.usage.providerRequests, 1);
  assert.equal(empty.review?.status, "MISSING_EVIDENCE");
  calculation = "difference q0 q9";
  const rejected = await planCognitiveInquiry(input, execution);
  assert.equal(rejected.usage.providerRequests, 2);
  assert.equal(rejected.review?.result, null);
  assert.equal(rejected.recovery?.outcome, "INVALID_ENGINEERING");
});

test("retains a supported method when the rejected calculation was its only companion", async t => {
  const prior = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = "local-test";
  t.after(() => {
    if (prior === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = prior;
  });
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => Response.json({
    choices:[{message:{content:JSON.stringify({calculation:++calls === 1 ? "invalid" : "none",
      method:"command_feedback", passage:"none", contradiction:"none", facts:[]})}}],
    usage:{prompt_tokens:100, completion_tokens:20, total_tokens:120},
  }));
  const result = await planCognitiveInquiry({observations:["The actuator command is on. No physical response was measured. Is operation proven?"],
    systems:[], cognitive:"OWNER"}, {reserve:async () => {}});
  assert.equal(result.review?.status, "VALIDATED");
  assert.equal(calls, 2);
});
