import assert from "node:assert/strict";
import test from "node:test";
import { evaluateMechanicReasoningTrial } from "../../lib/mechanic-assistant/evaluate-provider-trial";
import { prepareVehicleReasoning } from "../../modules/intelligence-orchestration/application/reason-about-vehicle";
import { MECHANIC_GENERAL_PROFILES } from "../../modules/mechanic-intelligence/domain/assistant-profiles";

for (const audience of ["CONSUMER", "SERVICE_SHOP"] as const) {
  test(`${audience} confines model-only explanations to non-actionable theory`, async t => {
    const previous = process.env.GROQ_API_KEY;
    process.env.GROQ_API_KEY = "local-only";
    t.after(() => {
      if (previous === undefined) delete process.env.GROQ_API_KEY;
      else process.env.GROQ_API_KEY = previous;
    });
    const inquiry = "Explain how a flywheel stores kinetic energy.";
    const explanation = "A spinning flywheel stores energy in its rotation.";
    let answer = explanation;
    let calls = 0;
    let educationCalls = 0;
    t.mock.method(globalThis, "fetch", async (_url: RequestInfo | URL, init?: RequestInit) => {
      const schema = JSON.parse(String(init?.body)).response_format.json_schema.schema;
      const defaults = Object.fromEntries(schema.required.map((field: string) =>
        [field, schema.properties[field].type === "array" ? [] : "none"]));
      if (!schema.properties.finding) {
        assert.deepEqual(schema.required, ["answer"]);
        educationCalls++;
      }
      const reply = schema.properties.finding ? { ...defaults, answer, finding: "CONCEPTUAL_EXPLANATION" } : { answer };
      return Response.json({
        choices: [{ message: { content: JSON.stringify(reply) } }],
        usage: { prompt_tokens: 30, completion_tokens: 10, total_tokens: 40 },
      });
    });
    const run = (question = inquiry) => evaluateMechanicReasoningTrial(
      prepareVehicleReasoning([question], {
        profile: MECHANIC_GENERAL_PROFILES[audience], intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"],
      }, [], new Date(), true),
      { reserve: async () => { calls++; } },
    );
    const allowed = await run();
    assert.equal(calls, 1);
    assert.equal(allowed.trace?.mode, "GENERAL_EXPLANATION");
    assert.equal(allowed.trace?.status, "GENERAL_UNVERIFIED");
    assert.match(allowed.guidance.title, /unverified/i);
    assert.equal(allowed.guidance.detail, explanation);
    assert.deepEqual(allowed.guidance.sources, []);
    for (const unsafe of ["Replace the damper.", "The factory spec is 42 N·m.", "It is safe to drive."]) {
      answer = explanation + " " + unsafe;
      const rejected = await run();
      assert.notEqual(rejected.trace?.mode, "GENERAL_EXPLANATION");
      assert.ok(!rejected.guidance.detail.includes(unsafe));
    }
    assert.equal(calls, 4);
    assert.equal(educationCalls, 4);
    answer = explanation;
    assert.notEqual((await run("How does a damper dissipate suspension motion energy?")).trace?.mode, "GENERAL_EXPLANATION");
    assert.notEqual((await run("What is the factory torque specification for this damper?")).trace?.mode, "GENERAL_EXPLANATION");
    assert.equal(educationCalls, 4);
    const symptom = "My engine stumbles briefly. What might explain this?";
    answer = "Air entering downstream of the sensor could disturb the mixture.";
    const proposed = await run(symptom);
    assert.equal(proposed.trace?.mode, "GENERAL_EXPLANATION");
    assert.equal(proposed.trace?.status, "HYPOTHESIS");
    assert.match(proposed.guidance.title, /unconfirmed/i);
    assert.deepEqual(proposed.guidance.sources, []);
    for (const unsafe of [
      "The sensor has failed.",
      "This may be intermittent. The pump is definitely the cause.",
      "A loose connection could explain it. Bypass the fuse.",
      "A worn sensor might cause it, so replace the sensor.",
    ]) {
      answer = unsafe;
      const rejected = await run(symptom);
      assert.notEqual(rejected.trace?.mode, "GENERAL_EXPLANATION");
      assert.ok(!rejected.guidance.detail.includes(unsafe));
    }
    assert.equal(educationCalls, 9);
    const beforeHazard = calls;
    assert.equal((await run("The battery is smoking.")).guidance.urgency, "IMMEDIATE");
    assert.equal(calls, beforeHazard);
  });
}
