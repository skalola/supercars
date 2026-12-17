import test from "node:test";
import assert from "node:assert/strict";
import { orderedLog, repeatedOutcome, comparisonRecord } from "../modules/mechanic-intelligence/domain/comparison-record";
import { diagnosticComparison } from "../modules/mechanic-intelligence/domain/diagnostic-comparison";
import { prepareSharedInquiry } from "../lib/mechanic-assistant/prepare-shared-inquiry";
import { evaluateMechanicReasoningTrial } from "../lib/mechanic-assistant/evaluate-provider-trial";

const facts = "Dye emerged first at the rim. The collar stayed dry.";
test("question order, punctuation and chat layout do not change an observed origin", async () => {
  for (const audience of ["CONSUMER","SERVICE_SHOP"] as const) {
    for (const turns of [[facts+" Where was the source?"], ["Where was the source? "+facts],
      [facts, "Where was this source"], [facts, "Which region does this support? Does this prove a defect?"],
      ["Dye emerged first at the rim\nThe collar stayed dry\nIdentify the source"]]) {
      const inquiry = await prepareSharedInquiry(turns,audience);
      const result = await evaluateMechanicReasoningTrial(inquiry,{reserve:async()=>assert.fail("unexpected provider")});
      assert.match(result.guidance.detail,/rim/,JSON.stringify(turns)+" "+result.guidance.title);
      assert.match(result.guidance.detail,/does not establish/);
    }
  }
});
test("question premises are never converted into events", () => {
  assert.equal(comparisonRecord(["Was dye visible at the rim?", "What is the source?"]),undefined);
  assert.equal(diagnosticComparison(["Was dye visible at the rim? The collar stayed dry."]),undefined);
  assert.equal(diagnosticComparison([facts, "New topic: where is the source?"]),undefined);
});
test("sort explicit log coordinates, preserve exclusions across permutations", () => {
  for (const subject of ["clatter","stutter","flutter"]) {
    const rows = ["Entry 1: A "+subject+" was present.", "Entry 2: The shim was replaced.",
      "Entry 3: The "+subject+" disappeared.", "Entry 4: The cover was adjusted."];
    for (const sequence of [rows, [...rows].reverse(), [rows[2],rows[0],rows[3],rows[1]]]) {
      const answer = diagnosticComparison([sequence.join(" ")+" Which change caused this?"]);
      assert.match(answer?.title ?? "",/later intervention/);
    }
  }
  assert.equal(orderedLog("Entry 2: X. Entry 2: Y"),undefined);
  assert.equal(orderedLog("23:55 X. 00:05 Y"),undefined);
  assert.equal(repeatedOutcome("A wobble was present","A rattle disappeared"),undefined);
  assert.equal(repeatedOutcome("A wobble was present","The wobble disappeared but the wobble persisted"),undefined);
});

import { comparisonObligation } from "../modules/mechanic-intelligence/domain/comparison-obligations";
test("withhold a causal decision when a specific independent observation is missing", () => {
  const ask = "Can we identify the cause?";
  const conditions = ["A channel dropped out under full load.", "The shop exchanged modules.", "It worked unloaded."];
  assert.match(comparisonObligation([...conditions, ask])?.detail ?? "",/load/);
  assert.equal(comparisonObligation([...conditions.slice(0,2),"It worked under full load.",ask]),undefined);
  assert.equal(comparisonObligation([...conditions, "How do I repair it?"]),undefined);
  const missing = ["The request was acknowledged.", "Travel was unrecorded."];
  assert.match(comparisonObligation([...missing,ask])?.detail ?? "", /actual movement/);
  assert.equal(comparisonObligation([...missing,"A camera showed it moved.",ask]),undefined);
  assert.match(comparisonObligation(["The supply pressure was measured at zero flow.", "Actuator port pressure under load was not recorded.",ask])?.detail ?? "", /jam is not established/);
});

test("an outcome after a series cannot be assigned to a single change", () => {
  const finding = diagnosticComparison(["A bracket rattled. They tightened the brace. They replaced the pad. On the repeat run the noise was gone. Which change fixed it?"]);
  assert.match(finding?.detail ?? "", /after each individual change/);
});

test("sampling resolution is independent of names or a final image's order", () => {
  for (const subject of ["both drain tubes","two capillaries"]) {
    const result = diagnosticComparison(["The inspection started dry. The final image showed droplets on "+subject+". Which one leaked first?"]);
    assert.match(result?.detail ?? "",/does not establish which/);
  }
  assert.equal(diagnosticComparison(["The camera showed no dye on either surface. Which site leaked first?"]),undefined);
});

test("temporal precedence alone is not a matched retest", () => {
  const claim = diagnosticComparison(["The console rattled. They secured the carrier. The sound was gone before the wheel was adjusted. Which change explains the result?"]);
  assert.match(claim?.title ?? "",/precedes/);
  assert.match(claim?.detail ?? "",/Timing alone/);
});

test("a site can be the grammatical subject of an onset report", () => {
  const first = "The outer sleeve showed the first bead of oil.";
  const control = "The inner ring was still dry.";
  for (const reports of [[first,control],[control,first]]) {
    assert.match(diagnosticComparison([...reports,"Which site is implicated?"])?.detail ?? "", /outer sleeve/);
  }
  assert.doesNotMatch(diagnosticComparison([first,"The outer sleeve was still dry.","Which site is implicated?"])?.title ?? "",/Localize/);
});

test("a change in severity can precede later work without establishing full resolution", () => {
  const answer = diagnosticComparison(["The latch rattled. The shop aligned it. The rattle improved. Subsequently the spring was replaced. Can the last change account for this improvement?"]);
  assert.match(answer?.title ?? "",/improvement was observed before/);
  assert.match(answer?.detail ?? "",/completely absent/);
});

test("a follow-up uses only the active record and keeps all its evidence", async () => {
  for (const role of ["CONSUMER","SERVICE_SHOP"] as const) {
    const observations = ["The camera showed fresh oil first at the sleeve.", "During that same check the ring stayed dry."];
    const full = await prepareSharedInquiry([...observations, "What does this evidence establish about the source?"],role);
    assert.match(full.guidance.detail,/sleeve/);
    const reset = await prepareSharedInquiry([...observations, "New issue: what does this evidence establish about the source?"],role);
    assert.doesNotMatch(reset.guidance.detail,/sleeve/);
  }
});

test("the shared investigation keeps two comparator sites across an objective-only third message", async () => {
  for (const role of ["CONSUMER","SERVICE_SHOP"] as const) {
    for (const turns of [
      ["The outer sleeve showed the first bead of oil.","The inner ring was still dry.","Which site is implicated?"],
      ["The collar remained clean.", "Along the upper rail, a mechanic saw the first fresh streak appear.", "Which site is implicated?"],
    ]) {
      const trial = await prepareSharedInquiry(turns, role);
      const reply = await evaluateMechanicReasoningTrial(trial,{reserve:async()=>assert.fail("unexpected provider")});
      assert.match(reply.guidance.detail,/outer sleeve|upper rail/);
      assert.match(reply.guidance.detail,/inner ring|collar/);
    }
  }
});

test("termination belongs to the symptom, not loss of the operating condition", () => {
  const ask = "Which adjustment resolved this?";
  for (const [initial,final] of [["bounced","bouncing"],["shuddered","shuddering"],["clicked","clicking"]]) {
    const finding = diagnosticComparison(["The mechanism "+initial+". They aligned the rail. During the repeat run the "+final+" stopped. Later they adjusted the stop.",ask]);
    assert.match(finding?.title ?? "",/later intervention/);
  }
  const stopped = diagnosticComparison(["The rig rotated. They aligned the rail. During the repeat run the motor stopped. Later they adjusted the stop.",ask]);
  assert.equal(stopped,undefined);
});

test("the pretest state is not simultaneous control evidence", () => {
  const first = "A dye bead formed first at the fitting.";
  const prior = "Both sites were initially dry.";
  const ask = "Which site is the source?";
  assert.doesNotMatch(diagnosticComparison([prior, first, ask])?.title ?? "", /Localize/);
  const complete = diagnosticComparison([prior,first,"The tube remained dry.",ask]);
  assert.match(complete?.detail ?? "",/tube/);
  assert.doesNotMatch(complete?.detail ?? "",/initially dry/);
});

test("simultaneous onset can span separate clauses but requires positive evidence", () => {
  const ask = "Where was the source?";
  const seen = diagnosticComparison(["The camera covered both joints. Dye appeared at the rim and at the collar in the same frame.",ask]);
  assert.match(seen?.title ?? "",/timing cannot distinguish/);
  const none = diagnosticComparison(["The camera covered both joints. Neither showed dye in the same frame.",ask]);
  assert.doesNotMatch(none?.title ?? "",/timing cannot distinguish/);
});

test("station setup, samples and objective remain one scoped measurement", async () => {
  const header = "Common-reference static taps directly bracket a flow restrictor and were read simultaneously during steady flow.";
  const sample = "The downstream pressure measured 750 Pa. Upstream pressure: 1.1 kPa.";
  const ask = "What is the pressure difference across the section?";
  for (const role of ["CONSUMER","SERVICE_SHOP"] as const) {
    for (const turns of [[header,sample,ask],[header,sample+" "+ask],[header,...sample.split(". Upstream").map((s,i)=>i?"Upstream"+s:s+"."),ask]]) {
      const trial = await prepareSharedInquiry(turns,role);
      const reply = await evaluateMechanicReasoningTrial(trial,{reserve:async()=>assert.fail("unexpected provider")});
      assert.match(reply.guidance.detail,/350 Pa/);
    }
    for (const prefix of ["New issue: ", "On another vehicle, "]) {
      const trial = await prepareSharedInquiry([header,prefix+sample,ask],role);
      assert.doesNotMatch(trial.guidance.detail,/350 Pa/);
    }
  }
});
