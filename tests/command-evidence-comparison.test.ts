import assert from "node:assert/strict";
import test from "node:test";
import { commandEvidenceComparison } from "../modules/mechanic-intelligence/domain/command-evidence-comparison";

const request = "In the first test the controller requested the coolant valve to open.";
const physical = "In the first test an independent camera showed that the coolant valve moved.";
const signal = "In the first test the scanner showed the coolant valve feedback stayed at its starting value.";
const question = "Does that confirm a feedback sensor fault?";

test("compares independently observed travel with aligned feedback without condemning the sensor", () => {
  const result = commandEvidenceComparison([request, physical, signal, question]);
  assert.match(result?.detail ?? "", /shows movement.*feedback stays fixed/);
  assert.match(result?.detail ?? "", /does not identify a failed component/);
  assert.match(result?.nextChecks.join(" ") ?? "", /time-aligned/);
});

test("feedback changing without independent travel does not establish physical operation", () => {
  const result = commandEvidenceComparison([
    "In the first test the controller requested the recirculation door to open.",
    "In the first test an independent camera showed that the recirculation door stayed still.",
    "In the first test the scanner showed the recirculation door feedback changed.",
    question,
  ]);
  assert.match(result?.detail ?? "", /feedback changes.*mechanism stays still/);
});

test("a position objective distinguishes displayed feedback from actual physical position", () => {
  const result = commandEvidenceComparison([request, signal, "Can we confirm the coolant valve's actual position?"]);
  assert.match(result?.detail ?? "", /without an independent observation.*true position/i);
  assert.equal(commandEvidenceComparison([request, signal, "Can we confirm the fan's actual speed?"]), undefined);
  assert.equal(commandEvidenceComparison([request, signal.replace("first test", "second test"),
    "Can we confirm the coolant valve's actual position?"]), undefined);
});

test("matching stationary observations do not establish that the actuator failed", () => {
  const result = commandEvidenceComparison([
    request,
    "In the first test an independent camera showed that the coolant valve remained stationary.",
    signal,
    "Could this be the cause of the valve not working?",
  ]);
  assert.match(result?.detail ?? "", /no movement was observed.*does not establish an actuator fault/);
  assert.match(result?.nextChecks.join(" ") ?? "", /Confirm a change from the starting position was requested/);
});

test("separate events, components, commands, and an unobserved or concordant response are withheld", () => {
  for (const observations of [
    [request, physical, signal.replace("first test", "second test")],
    [request, physical, signal.replace("coolant valve", "purge valve")],
    [request, request.replace("first test", "second test"), physical, signal],
    [request, physical.replace("showed that", "did not show whether"), signal],
    [request, physical, physical.replace("moved", "never moved"), signal],
    [request, physical, signal.replace("stayed at its starting value", "changed")],
    [request, physical, signal.replace("feedback stayed at its starting value", "command setpoint stayed at its starting value")],
  ]) assert.equal(commandEvidenceComparison([...observations, question]), undefined);
  assert.equal(commandEvidenceComparison([request, physical, signal, "Is it safe to drive home?"]), undefined);
});

test("the reported mechanism and scan observation need an explicit join after a request", () => {
  const command = "The controller requested the coolant valve to open.";
  const view = "An independent camera showed that the coolant valve never moved.";
  const feedback = "The scanner showed the coolant valve feedback stayed at its starting value.";
  assert.equal(commandEvidenceComparison([command, view, feedback, question]), undefined);
  const matchedView = `Immediately after that command, ${view}`;
  const matchedFeedback = `Immediately after that command, ${feedback}`;
  assert.match(commandEvidenceComparison([command, matchedView, matchedFeedback, question])?.detail ?? "", /no movement was observed/);
});

test("compares explicit before-and-after readings on independent and scanner channels", () => {
  const command = "In the first test the controller requested the leveling actuator to extend.";
  const view = "In the first test an independent gauge showed the leveling actuator travel from 4 mm to 7 mm.";
  const feedback = "In the first test the scanner displayed the leveling actuator position feedback from 18% to 18%.";
  const result = commandEvidenceComparison([command, view, feedback, "What does this feedback mismatch indicate?"]);
  assert.match(result?.detail ?? "", /show movement.*equal start and end values/);
  assert.match(result?.detail ?? "", /do not show what happened in between/);
  assert.equal(commandEvidenceComparison([command, view.replace("7 mm", "7 degrees"), feedback, question]), undefined);
  assert.equal(commandEvidenceComparison([command, view, feedback.replace("18%.", "18 mm."), question]), undefined);
});

test("negated signal change does not become affirmative feedback movement", () => {
  const result = commandEvidenceComparison([
    request,
    "In the first test an independent camera showed that the coolant valve stayed still.",
    "In the first test the scanner displayed coolant valve feedback that never changed.",
    question,
  ]);
  assert.match(result?.title ?? "", /both stayed unchanged/);
});

test("reports agreed physical position and scanner feedback separately from the requested target", () => {
  const request = "On the bench the oil bypass valve receives a scan-tool command of 72%. Its mechanical pointer remains at 35%. The feedback PID also reads 35% through the hold.";
  const objective = "Does the position sensor read incorrectly?";
  assert.match(commandEvidenceComparison([request, objective])?.detail ?? "", /requested 72%.*both show 35%/);
  for (const report of [
    request.replace("command of", "command with duty cycle of"),
    request.replace("feedback PID also", "feedback PID from another unit also"),
    request.replace("Its mechanical pointer", "The unrelated actuator mechanical pointer"),
  ]) assert.doesNotMatch(commandEvidenceComparison([report, objective])?.title ?? "", /agrees with feedback/i);
});

test("displayed target and command do not substitute for a physical observation", () => {
  const result = commandEvidenceComparison([
    "The positioning motor command stepped from 10% to 45%, and its reported target changed with it. No independent travel was recorded.",
    "Does that prove the motor actually moved?",
  ]);
  assert.match(result?.detail ?? "", /without an independent observation/i);
});

test("a mechanism witness and a fixed named feedback position support investigation, not replacement", () => {
  const result = commandEvidenceComparison([
    "The controller commands the air bypass valve in a guarded jig. The witness mark moves to partly open. The scanner continues to report fully shut for the same valve.",
    "What disagreement is established and is replacing the actuator supported?",
  ]);
  assert.match(result?.detail ?? "", /partly open.*fully shut/);
  assert.match(result?.detail ?? "", /justify replacing/);
});

test("a camera linked to the same command step can contradict a changing readout", () => {
  const request = "The bench actuator was in its fixture. At one command step the requested position and scan readout climbed from 15% to 45%.";
  const report = "On that same step a fixed camera showed the arm never left its initial position.";
  const objective = "What does this show about movement and a sensor fault?";
  const result = commandEvidenceComparison([request, report, objective]);
  assert.match(result?.detail ?? "", /readout changes.*mechanism stays still/i);
  assert.match(result?.nextChecks.join(" ") ?? "", /verify the delivered actuation.*same command and load/i);
  assert.equal(commandEvidenceComparison([request, report.replace("that same step", "another test"), objective]), undefined);
});

test("an anonymous command target can be checked against a witness and same-target feedback, without joining another channel", () => {
  const report = "During a detent bench test the command switched to release. The operator saw the same detent lever complete its full stroke.";
  const feedback = "The detent position channel stayed at its closed value throughout that stroke.";
  const objective = "What disagreement is established, and is a failed part identified?";
  assert.match(commandEvidenceComparison([report, feedback, objective])?.detail ?? "", /shows movement.*feedback stays fixed/);
  assert.equal(commandEvidenceComparison([report, feedback.replace("detent position", "ratchet position"), objective]), undefined);
});

test("a blank measured channel and no physical observation cannot confirm an accepted request", () => {
  const result = commandEvidenceComparison([
    "The vent flap log has a requested position of 55% and records it as accepted. The measured-position field is blank and nobody watched the flap.",
    "Can the operator say the flap actually moved?",
  ]);
  assert.match(result?.nextChecks[0] ?? "", /independent physical travel.*actual-position feedback.*command/);
});

test("a handheld travel display is distinct from camera evidence of a stationary witness mark", () => {
  const report = "The lab commanded a sliding shield to open on a guarded fixture. The handset shows 65 percent travel, but the side camera shows the link did not move from its witness mark during that command.";
  const objective = "Does that establish the position sensor failed?";
  const result = commandEvidenceComparison([report, objective]);
  assert.match(result?.detail ?? "", /display reports travel.*witness shows.*starting point/i);
  assert.match(result?.nextChecks.join(" ") ?? "", /delivered actuation/);
  assert.equal(commandEvidenceComparison([report.replace("during that command", "on another fixture on the previous run"), objective]), undefined);
});

test("measured travel and fixed feedback can disagree during a bench event without a numerical command", () => {
  const report = "The panel mechanism was exercised on a guarded bench fixture. A ruler against the guide showed a full lift during the test.";
  const signal = "Its travel feedback trace stayed at the bottom value throughout that same lift.";
  const objective = "Does this disagreement establish which part is faulty?";
  assert.match(commandEvidenceComparison([report, signal, objective])?.detail ?? "", /shows movement.*feedback stays fixed/);
  assert.equal(commandEvidenceComparison([report, signal.replace("throughout that same lift", "in a different run"), objective]), undefined);
});

test("reported acceptance and missing measured angle leave physical response unresolved", () => {
  const result = commandEvidenceComparison([
    "The lift link test sheet shows desired angle went from 2 to 28 degrees and the controller accepted the request. No measured linkage angle appears and nobody observed the shaft.",
    "What do we know about actual movement?",
  ]);
  assert.match(result?.detail ?? "", /accepted command.*cannot establish true position or movement/);
  assert.match(result?.nextChecks.join(" ") ?? "", /measured angle.*actual-position feedback/);
});

test("an in-event readout and reference marks distinguish a reported state from physical motion", () => {
  const report = "During one command to lower the cover, the scan readout changed to shut. Reference marks in the video show the same cover never left its initial position.";
  const objective = "What does that say about actual movement and the sensing path?";
  assert.match(commandEvidenceComparison([report, objective])?.detail ?? "", /readout changes.*mechanism stays still/);
  assert.match(commandEvidenceComparison([report.replace("the same cover", "an unrelated cover"), objective])?.detail ?? "",
    /without an independent observation tied to that event/i);
});

test("an accepted instruction with empty measured travel and no visual evidence cannot prove motion", () => {
  const result = commandEvidenceComparison([
    "The roof mechanism's instruction changed to 35%. The screen says accepted, but the measured-travel field is empty and there is no camera record.",
    "What evidence should we record before we can say this mechanism moved?",
  ]);
  assert.match(result?.detail ?? "", /accepted command.*cannot establish true position or movement/);
  assert.match(result?.nextChecks[0] ?? "", /physical travel.*actual-position feedback/);
});

test("time-linked marker evidence can disagree with advancing position telemetry", () => {
  const baseline = "The shop commanded the guarded sliding gate to extend. Its position telemetry advanced during the command.";
  const witness = "On the same clock, the paint line in the recording remained aligned with its starting line.";
  const objective = "What can we infer about actual movement and the sensor?";
  assert.match(commandEvidenceComparison([baseline, witness, objective])?.detail ?? "", /changes.*mechanism stays still/);
  assert.doesNotMatch(commandEvidenceComparison([baseline, witness.replace("same clock", "different run"), objective])?.detail ?? "",
    /mechanism stays still/);
});

test("explicitly absent measurement and witness records can be separate entries of one event", () => {
  const report = "The indexing bar was commanded to extend. Actual travel was not captured by the logger. There is no video record.";
  const result = commandEvidenceComparison([report, "Can we say the bar moved?"]);
  assert.match(result?.nextChecks.join(" ") ?? "", /independent physical travel/);
});

test("a full-cycle stationary witness can contradict a screen state without isolating a part", () => {
  const report = "The bench command changed to extended. A witness mark showed the mechanism stayed retracted throughout the entire command, but the screen position field went to extended.";
  const result = commandEvidenceComparison([report, "Does this establish the sensor is faulty?"]);
  assert.match(result?.detail ?? "", /stayed retracted.*display went to extended.*sensor is faulty/i);
  assert.match(result?.nextChecks.join(" ") ?? "", /delivered actuation/);
});

test("delivered command with neither actual angle nor video cannot verify movement", () => {
  const report = "The sliding panel was commanded open. The log confirms delivered input but records neither actual angle nor an independent visual observation.";
  const result = commandEvidenceComparison([report, "How can we tell whether the panel moved?"]);
  assert.match(result?.detail ?? "", /confirmed delivery does not measure actual travel/i);
});

test("the same run identifier binds independently ordered witness and scanner records across turns", () => {
  const command = "In run 17 the controller requested the leveling actuator to extend.";
  const witness = "In run 17 a fixed camera showed the leveling actuator never moved.";
  const display = "In run 17 the scanner showed the leveling actuator feedback climbed from 20% to 60%.";
  const objective = "Do the observations establish actual movement or a failed sensor?";
  const expected = commandEvidenceComparison([command, witness, display, objective]);
  assert.match(expected?.detail ?? "", /mechanism stays still/);
  assert.deepEqual(commandEvidenceComparison([display, command, witness, objective]), expected);
  assert.deepEqual(commandEvidenceComparison([witness, display, command, objective]), expected);
  assert.doesNotMatch(commandEvidenceComparison([display, command, witness.replace("run 17", "run 18"), objective])?.detail ?? "", /mechanism stays still/);
  assert.doesNotMatch(commandEvidenceComparison([display, command, witness.replace("run 17", "run 17 and run 18"), objective])?.detail ?? "", /mechanism stays still/);
});

test("ordinary event references bind unfamiliar mechanisms without a model or run identifier", () => {
  const command = "I requested the load gate to release.";
  const motion = "In response to that request, the video shows the tang reached its physical stop.";
  const indicated = "Throughout that command the reported position remained at its starting value.";
  const ask = "What does this disagreement tell us about a failed sensor?";
  const expected = commandEvidenceComparison([command, motion, indicated, ask]);
  assert.match(expected?.detail ?? "", /shows movement.*reported feedback stays fixed/);
  assert.deepEqual(commandEvidenceComparison([command, indicated, motion, ask]), expected);
  assert.doesNotMatch(commandEvidenceComparison([command, motion.replace("that request", "a separate test"), indicated, ask])?.detail ?? "", /shows movement/);
});

test("a target display and plain-language gap do not establish movement", () => {
  const command = "We requested the guide tongue to close. Its screen showed a desired angle of 35 degrees.";
  const absent = "During that attempt, actual travel was not recorded. There is no independent motion measurement for that attempt.";
  const ask = "Can we tell whether it moved?";
  assert.match(commandEvidenceComparison([command, absent, ask])?.detail ?? "", /without an independent observation.*true position/i);
  assert.equal(commandEvidenceComparison([command, absent.replaceAll("that attempt", "another test"), ask]), undefined);
});

test("a readout before a relative request clause remains a separate channel from a physical witness", () => {
  const record = "The readout went to extended on the same request which directed the indexing shoe to extend. The physical witness mark showed it remained retracted throughout the request.";
  const ask = "Does this establish the sensor is faulty?";
  assert.match(commandEvidenceComparison([record, ask])?.detail ?? "", /stayed retracted.*display went to extended/);
  assert.doesNotMatch(commandEvidenceComparison([record.replace("the same request", "an earlier request"), ask])?.detail ?? "", /stayed retracted.*display went to extended/);
});

test("negated end travel or a prior-event witness cannot establish movement against fixed feedback", () => {
  const command = "We requested the guide to open.";
  const indicated = "During that request the reported position remained at its starting value.";
  const ask = "Does the disagreement establish a bad sensor?";
  for (const witness of [
    "During that request the video shows it has not reached its physical stop.",
    "During that request the video shows it never went to its physical stop.",
    "During that request the video shows it could not have reached its physical stop.",
    "During that request the video shows it would be impossible to have reached its physical stop.",
    "During that request the video from the earlier run shows it reached its physical stop.",
  ]) assert.doesNotMatch(commandEvidenceComparison([command, indicated, witness, ask])?.detail ?? "", /shows movement/i);
});

test("negated feedback advance cannot become a changing indication", () => {
  const result = commandEvidenceComparison([
    "The lab commanded the leveling actuator to extend.",
    "During that command a fixed camera showed the leveling actuator never moved.",
    "During that command the leveling actuator feedback never advanced.",
    "Do those reports establish an actuator fault?",
  ]);
  assert.match(result?.title ?? "", /both stayed unchanged/);
});
