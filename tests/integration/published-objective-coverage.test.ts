import assert from "node:assert/strict";
import { test } from "node:test";
import { getE2eEnvironment } from "../e2e/environment";

test("a cited result is bound to the approved assertion and every explicit request", async () => {
  Object.assign(process.env, getE2eEnvironment().env, { MECHANIC_KNOWLEDGE_GRAPH: "1" });
  const { prisma } = await import("../../lib/prisma");
  const { civilianPrinciples } = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/civilian-principles");
  const { workshopRelationships } = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/workshop-relationships");
  const { cognitivePassages, lookupAgentKnowledge } = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/retrieval");
  const { approvedObjectiveAssertion } = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/published-objective-coverage");
  const owner = { channel: "CONSUMER_DISPLAY" } as const;
  const shop = { channel: "B2B_API" } as const;
  try {
    await civilianPrinciples(true);
    await workshopRelationships(true);
    const covered = [
      {
        question: "The tops of the wheels tilt outward. What alignment angle is this?",
        subject: "wheel-camber", results: ["outward-top-positive"],
      },
      {
        question: "What mechanism helps a clutch-type limited-slip differential resist a difference in speed between axle outputs?",
        subject: "clutch-type-limited-slip-differential", results: ["relative-axle-motion"],
      },
      {
        question: "How does the cabin cooling coil draw heat from incoming air and remove moisture?",
        subject: "evaporator", results: ["cabin-air-heat-transfer", "moisture-condensation"],
      },
      {
        question: "Why does a thermostat modulate circulation through the radiator and control engine temperature?",
        subject: "coolant-thermostat", results: ["coolant-flow-regulation", "engine-temperature-regulation"],
      },
      {
        question: "How does the angle of the steering axis appear from the side and contribute to self-centering after a bend?",
        subject: "steering-caster", results: ["steering-pivot-inclination", "steering-return-tendency"],
      },
      {
        question: "How does a refrigerant compressor elevate vapor pressure?",
        subject: "refrigerant-compressor", results: ["refrigerant-pressure-rise"],
      },
    ];
    const withheld = [
      "The wheel tops lean outward. What angle is this and what causes tire wear?",
      "The tire tops lean outward. Which steering angle is this?",
      "The wheel tops lean inward. Which alignment angle is this?",
      "How does a helical limited-slip differential reduce speed difference between axle outputs?",
      "How does the evaporator absorb heat and control compressor speed?",
      "What is the evaporator and by what mechanism does the expansion valve operate?",
      "Which heat exchanger removes heat from the cabin air, and which part controls refrigerant pressure?",
      "How does the evaporator remove moisture? Identify what regulates the compressor motor.",
      "What is the purpose of the thermostat and at what temperature does it begin to open?",
      "How does a refrigerant compressor increase pressure and which internal mechanism does it use?",
      "How does the steering pivot tilt from the side and change the toe setting?",
      "How does an air-assisted shock increase spring rate?",
    ];
    const receipts: unknown[] = [];
    for (const control of covered) {
      const displayed = await lookupAgentKnowledge(control.question, owner);
      const receipt = displayed?.groundedObjective;
      assert.ok(receipt, control.question);
      assert.deepEqual(receipt.coveredResults.sort(), control.results.sort(), control.question);
      assert.equal(receipt.assertionId, displayed.assertionId);
      assert.equal(receipt.sourceRevision, "1");
      const passages = await cognitivePassages([control.question], shop);
      const matched = passages.find(passage => passage.relation.subject === "principle:" + control.subject);
      assert.deepEqual(matched?.groundedObjective, receipt);
      receipts.push({ question: control.question, subject: control.subject, ...receipt });
    }
    for (const question of withheld) {
      assert.equal(await lookupAgentKnowledge(question, owner), null, question);
      assert.deepEqual(await cognitivePassages([question], shop), [], question);
      receipts.push({ question, assertionId: null });
    }
    assert.equal(approvedObjectiveAssertion({
      subject: "principle:evaporator", object: "function:cabin-air-cooling",
      predicate: "PRODUCES", statement: "The evaporator is a heat exchanger.", conditions: [],
    }), false);
    console.log(JSON.stringify(receipts));
  } finally {
    await prisma.$disconnect();
  }
});
