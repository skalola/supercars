import assert from "node:assert/strict";
import test from "node:test";
import { workshopObservations } from "../modules/mechanic-intelligence/domain/workshop-observations";
import { prepareCognitiveSelection } from "../modules/mechanic-intelligence/domain/cognitive-investigation";
import { getConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { prepareVehicleReasoning } from "../modules/intelligence-orchestration/application/reason-about-vehicle";
import { MECHANIC_GENERAL_PROFILES } from "../modules/mechanic-intelligence/domain/assistant-profiles";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

test("workshop facts cite the exact reported clause and distinguish the request", () => {
  const line = "🛠 Shop notes. The rear-right wheel didn’t turn; the rear-right wheel didn’t turn. Did the left front wheel spin?";
  const { facts, questions } = workshopObservations([line]);
  assert.equal(facts.length, 2);
  assert.ok(facts[1].source.start > facts[0].source.end);
  for (const fact of facts) {
    assert.equal(fact.position, "rear-right");
    assert.equal(fact.response, "stationary");
    assert.equal(line.slice(fact.source.start, fact.source.end).toLowerCase(), "the rear-right wheel didn’t turn");
  }
  assert.deepEqual(questions.map(q => line.slice(q.start, q.end)), ["Did the left front wheel spin?"]);
});

test("a workshop note distinguishes documented work, a missing reading and observed absence", () => {
  const turns = ["My invoice lists a tire rotation. I heard a whine while moving. The whine disappears at rest.",
    "We tested dry compression on cylinder 5; the reading was unavailable."];
  const { facts } = workshopObservations(turns);
  assert.deepEqual(facts.map(f => [f.test, f.condition, f.response, f.status]), [
    ["rotation", undefined, undefined, "documented"], ["noise", "moving", "present", "observed"],
    ["noise", "stationary", "absent", "observed"], ["compression", "dry", undefined, "result-unknown"],
  ]);
  assert.equal(turns[1].slice(facts[3].source.start, facts[3].source.end), turns[1].slice(0, -1));
  for (const audience of ["OWNER", "SHOP"] as const) {
    const prompt = JSON.parse(prepareCognitiveSelection(turns, [], audience).user);
    assert.equal(prompt.workshop.length, 4);
    assert.deepEqual(prompt.workshop.at(-1).spans, ["s3", "s4"]);
  }
});

test("hypotheses, specifications, proposed commands and ambiguous measurements supply no observed value", () => {
  for (const turn of ["If the left rear wheel spun. What then?", "The shop will command the fan on.",
    "The manual says wet compression on cylinder 1 is 100 psi.", "Is the fan commanded on?",
    "Dry compression on cylinder 2 or cylinder 4 was 110 psi.", "Wet compression on cylinder 7 was not 90 psi.",
    "Dry compression on cylinder 4 was 90 to 115 psi.", "The scanner claimed the fan spun.",
    "What happened? A. The left front wheel spun. B. The left front wheel did not spin."]) {
    assert.deepEqual(workshopObservations([turn]).facts, [], turn);
  }
});

test("owner and shop both reject an unmatched compression comparison and distinguish fan command from motion", () => {
  for (const [message, expected] of [
    ["Dry compression on cylinder 7 read 80.5 psi. Wet compression on cylinder 8 read 124 psi. Can that confirm bad rings?", "The compression readings came from different cylinders"],
    ["The radiator fan was commanded on. The fan was stationary. Would this show the motor itself failed?", "Verify what reaches the fan while it is commanded on"],
  ]) {
    assert.equal(getConsumerGuidance(message).title, expected);
    const response = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry: message });
    assert.equal(response.result.answer, expected);
    assert.equal(response.providerRequests, 0);
  }
  const [withheld] = workshopObservations(["We didn’t command the radiator fan on."]).facts;
  assert.equal(withheld.target, "on");
  assert.equal(withheld.status, "unperformed");
  assert.equal(withheld.response, undefined);
  for (const report of ["The radiator fan was commanded off. The fan was stationary.",
    "The radiator fan was commanded on. The condenser fan was stationary.",
    "The radiator fan was commanded on. The fan was spinning."]) {
    const message = report + " Would this show the motor itself failed?";
    assert.notEqual(getConsumerGuidance(message).title, "Verify what reaches the fan while it is commanded on");
  }
});

test("both reasoning prompts preserve component, test and status across workshop paraphrases", () => {
  const cases = [
    [["The cooling fan was requested off.", "The controller requested my cooling fan off."], { test: "command", component: "fan", status: "observed", response: "off" }],
    [["The scan tool requested the valve to shut.", "The valve was commanded closed."], { test: "command", component: "valve", status: "observed", response: "closed" }],
    [["The left rear wheel never rotated.", "Our rear-left wheel remained stopped."], { test: "motion", component: "wheel", position: "rear-left", status: "observed", response: "stationary" }],
    [["My front-right wheel turned.", "The right-front wheel was rotating."], { test: "motion", component: "wheel", position: "front-right", status: "observed", response: "moving" }],
    [["Cylinder 8 registered 8.45 bar on the wet test of compression.", "Wet compression at cyl 8 measured 8.45 bar."], { test: "compression", component: "cylinder", position: "8", condition: "wet", status: "observed", response: "8.45 bar" }],
    [["The dry compression retest on cyl #4 has not been run.", "I never performed the dry compression retest on cyl 4."], { test: "compression", component: "cylinder", position: "4", condition: "dry", status: "unperformed" }],
    [["We ran the dry compression test on cyl 4; the outcome was not recorded.", "Dry compression was tested on cylinder #4 but its reading is unknown."], { test: "compression", component: "cylinder", position: "4", condition: "dry", status: "result-unknown" }],
    [["The vibration stops at a standstill.", "Our vibration is absent when the vehicle is stopped."], { test: "noise", component: "vehicle", status: "observed", condition: "stationary", response: "absent" }],
  ] as const;
  for (const [pair, expected] of cases) {
    for (const audience of ["OWNER", "SHOP"] as const) {
      const facts = pair.map(text => {
        const packet = JSON.parse(prepareCognitiveSelection([text + " What does this establish?"], [], audience).user);
        assert.equal(packet.workshop.length, 1);
        const { spans, ...fact } = packet.workshop[0];
        assert.ok(spans.length);
        assert.equal(packet.questions.length, 1);
        for (const [field, value] of Object.entries(expected)) assert.equal(fact[field], value);
        return fact;
      });
      assert.deepEqual(facts[0], facts[1]);
    }
  }
});

test("neither agent delegates an invalid cross-cylinder comparison to the model", () => {
  const message = "Dry compression on cylinder 6 measured 85 psi. Cylinder 3 gave 130 psi on the wet compression test. Does this show worn rings?";
  for (const profile of [MECHANIC_GENERAL_PROFILES.CONSUMER, MECHANIC_GENERAL_PROFILES.SERVICE_SHOP]) {
    const review = prepareVehicleReasoning([message], { profile, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] }, [], new Date(), true);
    assert.equal(review.guidance.testComparisonStatus, "INCOMPARABLE");
    assert.equal(review.input, null);
  }
});
