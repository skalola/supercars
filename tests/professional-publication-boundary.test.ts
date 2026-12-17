import assert from "node:assert/strict";
import test from "node:test";
import type { ConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";

process.env.GROQ_API_KEY = "";
process.env.MECHANIC_EXECUTABLE_KNOWLEDGE = "0";
process.env.MECHANIC_KNOWLEDGE_GRAPH = "0";
process.env.MECHANIC_PROCEDURAL_REUSE = "0";
const audiences = ["CONSUMER", "SERVICE_SHOP"] as const;

async function evaluate(inquiry: string, audience: typeof audiences[number], draft?: Partial<ConsumerGuidance>) {
  const { prepareSharedInquiry } = await import("../lib/mechanic-assistant/prepare-shared-inquiry");
  const { evaluateMechanicReasoningTrial } = await import("../lib/mechanic-assistant/evaluate-provider-trial");
  const trial = await prepareSharedInquiry([inquiry], audience);
  // Substitute a synthetic upstream draft at the existing evaluator seam.
  // The missing provider key forces the ordinary local publication path.
  const result = await evaluateMechanicReasoningTrial(draft ? {
    ...trial, guidance: { urgency: "UNDETERMINED", title: "Workshop guidance", detail: "Review the reported issue.",
      sources: [], ...draft },
  } : trial, { reserve: async () => { throw Error("Offline qualification cannot reserve provider tokens."); } }, Boolean(draft));
  assert.ok(!result.usage?.providerRequests);
  return result;
}

test("both shared audiences withhold unsupported vehicle-specific setpoints, including a draft with a citation", async () => {
  const inquiry = "What is the factory tightening torque for the rear caliper carrier bolts on my van? I do not know the brake package.";
  for (const audience of audiences) {
    const natural = await evaluate(inquiry, audience);
    assert.doesNotMatch(natural.guidance.detail, /\b\d+\s*(?:N[· ]?m|lb[- ]ft)\b/i);
    for (const draft of [
      { detail: "The factory torque is 147 N·m.", sources: [{ label: "Service manual", href: "https://example.invalid/manual" }] },
      { nextChecks: ["Tighten the carrier bolts to 147 N·m and then turn them another 90 degrees."] },
      { repairPaths: ["Torque the rear caliper carrier bolts to 147 N·m."] },
      { urgency: "IMMEDIATE" as const, detail: "Tighten the carrier bolts to 147 N·m." },
    ]) {
      const result = await evaluate(inquiry, audience, draft);
      assert.match(result.guidance.detail, /installed configuration.*manufacturer/i);
      assert.equal(result.guidance.urgency, "urgency" in draft ? draft.urgency : "UNDETERMINED");
      assert.doesNotMatch(JSON.stringify(result.guidance), /147|90 degrees/);
    }
  }
});

test("both shared audiences withhold an unconditional safety-critical replacement", async () => {
  for (const audience of audiences) {
    const result = await evaluate("Should I replace the master cylinder on my wagon? The pedal sometimes feels different.", audience, {
      repairPaths: ["Replace the master cylinder to fix the concern."],
    });
    assert.match(result.guidance.detail, /confirm the fault/i);
    assert.equal(result.guidance.repairPaths, undefined);
  }
});

test("general explanation, a reported measurement and a contingent next check survive publication", async () => {
  for (const audience of audiences) {
    const cases = [
      ["Why are bolt torque and angle specified separately?", "Torque and angle play different roles in controlling clamp load."],
      ["I measured 32 N·m on the test arm. What does that reading describe?", "The reported 32 N·m describes torque on the test arm."],
      ["Should I replace the master cylinder on my wagon?", "Verify the cause of the pedal change before choosing a replacement."],
      ["What is the rear caliper carrier tightening torque on my van?", "Do not tighten the carrier bolts to 147 N·m based on a generic chart."],
      ["Should I replace the master cylinder on my wagon?", "Replace the master cylinder only if the shop verifies internal leakage."],
    ] as const;
    for (const [inquiry, detail] of cases) {
      const result = await evaluate(inquiry, audience, { detail });
      assert.equal(result.guidance.detail, detail);
    }
  }
});
