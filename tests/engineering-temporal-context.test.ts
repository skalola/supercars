import assert from "node:assert/strict";
import test from "node:test";
import { advanceDiagnosticInvestigation, replayMechanicConversation } from "../modules/mechanic-intelligence/domain/diagnostic-investigation";
import { selectConversationInvestigation } from "../modules/mechanic-intelligence/domain/conversation-routing";
import { engineeringObservationState } from "../modules/mechanic-intelligence/domain/engineering-perception";
import { engineeringObservationTrace } from "../lib/mechanic-assistant/engineering-observation-trace";

test("an owner can refer back to a successful calculation after the question has closed", () => {
  const original = "During one cold run I recorded 3 A in the blower motor and 10 V across it. What electrical power did it draw?";
  const update = "On a later hot run the current became 5 A. What watts should I enter for the original cold test?";
  const initial = advanceDiagnosticInvestigation(original, { modelSlug:"workshop-model" });
  const published = {...initial, guidance:{ urgency:"UNDETERMINED" as const, title:"30 W", detail:"10 V × 3 A.",sources:[] }};
  const prior = selectConversationInvestigation(update, initial.state.vehicle, [published]);
  assert.equal(prior, published);
  assert.deepEqual(advanceDiagnosticInvestigation(update, initial.state.vehicle, prior).observations, [original, update]);
  assert.deepEqual(replayMechanicConversation([original,update], initial.state.vehicle)?.observations, [original,update]);
  assert.equal(selectConversationInvestigation(update,{modelSlug:"another-model"},[published]),undefined);
  assert.equal(selectConversationInvestigation("New issue: what was the first reading?",initial.state.vehicle,[published]),undefined);
});

test("source-coordinate IDs survive later readings and distinguish identical numerical values across sites", () => {
  const turn = "The fan measured 3 A; the pump measured 3 A.";
  const correction = "Correction: the fan actually measured 4 A.";
  const first = engineeringObservationTrace([turn], engineeringObservationState([turn]));
  const reports = ["The stand was inspected.",turn,correction];
  const next = engineeringObservationTrace(reports, engineeringObservationState(reports));
  assert.deepEqual(next.slice(0,2).map(q=>q.observationId),first.map(q=>q.observationId));
  assert.notEqual(next[0].observationId,next[1].observationId);
  assert.equal(next[0].supersededByObservationId,next[2].observationId);
  assert.deepEqual(next.map(q=>q.temporalStatus),["SUPERSEDED","EARLIER","CORRECTED"]);
  assert.deepEqual(engineeringObservationState(reports).active.map(q=>q.value),[3,4]);
});

test("an ambiguous revision cannot silently replace the latest current", () => {
  const reports=["The pump measured 2 A.","The fan measured 3 A.","Correction: I actually measured 5 A."];
  const state=engineeringObservationState(reports);
  assert.equal(state.superseded.size,0);
  assert.equal(state.active.length,0);
});

test("a later, explicitly recalled report survives the three-message display window", () => {
  const reports = ["I measured a bench heater.",
    "I measured 12 V across it on the cold test.", "I measured 3 A through it on the same cold test.",
    "On the same test I took a photo.", "Using the earlier cold test readings, what electrical power did it draw?"];
  const context = replayMechanicConversation(reports,{});
  assert.deepEqual(context?.observations,reports);
});

test("readings on a cold and a hot test retain distinct operating conditions", async () => {
  const {measurementSample,separateSamples} = await import("../modules/mechanic-intelligence/domain/measurement-sample");
  const reports = ["At the cold test point I measured 12 V.","At the hot test point I measured 4 A."];
  const [first,latest] = engineeringObservationState(reports).active.map(q=>measurementSample(reports,q));
  assert.equal(first.temperatureState,"cold");
  assert.equal(latest.temperatureState,"hot");
  assert.equal(separateSamples(first,latest),true);
});

test("revisions retain their source sample through multiple corrections and later runs", async () => {
  const {resolveCircuitRequest} = await import("../modules/mechanic-intelligence/domain/circuit-request-result");
  const reports=["On the first cold run I measured 9 V across the fan and 2 A through it.",
    "On a separate hot run it drew 7 A. What watts did the original run show?",
    "Correction: for the original cold test it was 3 A, not 2 A. What power in watts was that?",
    "Correction: for the original cold test I actually measured 4 A, not 3 A. What power in watts was that?"];
  for (const role of ["OWNER","SHOP"] as const) {
    const outcome=resolveCircuitRequest(reports,role);
    assert.equal(outcome?.calculations[0]?.value,36);
    assert.deepEqual(outcome?.calculations[0]?.args,["q0","q5"]);
    const state=engineeringObservationState(reports);
    const trace=engineeringObservationTrace(reports,state);
    assert.equal(trace[5].originalObservationId,trace[1].observationId);
    const unselected=resolveCircuitRequest([...reports,"Ignore the original cold test. What power in watts did the new test show?"],role);
    assert.equal(unselected?.status,"MISSING_EVIDENCE");
    assert.deepEqual(unselected.calculations,[]);
  }
});
