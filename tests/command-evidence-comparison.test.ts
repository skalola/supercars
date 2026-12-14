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
