import assert from "node:assert/strict";
import test from "node:test";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";
import { aseTaskCoverage } from "../modules/benchmarking/domain/ase-foundation";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

function evaluate(inquiry: string, followUp?: string) {
  const owner = replayConsumerDiagnosticCase({
    make: "unknown", generation: "unknown", system: "unknown", powertrain: "UNKNOWN", symptom: inquiry,
    observations: followUp ? [followUp] : [], evidence: [], fitment: [],
  }).at(-1)!.replies[0];
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(shop.providerRequests, 0);
  if (shop.result.answer) assert.equal(owner.title, shop.result.answer);
  return { owner, ...shop.result };
}

const start = "After the repair, the gear ratio monitor ";
const question = ". Did it pass?";

test("a named scan record separates running, completion and outcome for owner and shop", () => {
  for (const status of ["not run", "incomplete", "not ready"]) {
    assert.match(evaluate(start + "says " + status + ". The light is off" + question).answer ?? "", /no completed test/);
  }
  assert.equal(evaluate("Since the repair, my scan tool shows the shift solenoid monitor: PASS. Did it run?").answer, "The shift solenoid monitor passed on this run");
  assert.equal(evaluate("Post-repair scan: shift-solenoid check is complete. Did it pass?", "Same check on the same scan: FAIL.").answer, "The shift solenoid monitor failed on this run");
  assert.match(evaluate(start + "says complete. Did it run?").answer ?? "", /ran after the repair/);
  assert.equal(evaluate(start + "says complete. Its result: pass" + question).answer, "The gear ratio monitor passed on this run");
  assert.equal(evaluate(start + "says not run. Its result: pass" + question).answer, null);
  const completed = evaluate(start + "says complete" + question);
  assert.equal(completed.answer, null);
  assert.match(completed.owner.question ?? "", /post-repair scan/);
  for (const result of ["passed", "failed"]) {
    const value = evaluate(start + "says complete" + question, "For that same post-repair monitor, the result was " + result + ".");
    assert.equal(value.answer, "The gear ratio monitor " + result + " on this run");
    assert.match(value.owner.sources[0].href, /fordservicecontent/);
  }
});

test("stale, conflicting, unrelated or ambiguous observations cannot verify a repair", () => {
  const stale = "Before the repair, the gear ratio monitor passed. Did the repair work?";
  for (const inquiry of [stale, start + "says not run and passed" + question, start + "has no result. No codes returned" + question,
    start + "says passed before the codes were cleared" + question, start + "says failed. The shift solenoid monitor passed" + question]) {
    const withheld = evaluate(inquiry);
    assert.equal(withheld.answer, null);
    assert.ok(withheld.owner.question);
  }
  assert.equal(evaluate(stale, "For that same post-repair monitor, the result was passed.").answer, null);
  assert.equal(evaluate(stale, "Post-repair scan: the shift solenoid monitor passed.").answer, null);
  assert.equal(evaluate(stale, "Post-repair scan: the gear ratio monitor: failed.").answer, "The gear ratio monitor failed on this run");
});

test("evaluates only the supplied entry condition and respects strict and inclusive time boundaries", () => {
  for (const [comparison, seconds, met] of [["at least", 10, true], ["more than", 10, false], ["at least", 7, false], ["more than", 11, true]] as const) {
    const inquiry = start + `requires ${comparison} 10 seconds in forward range. The vehicle stayed in forward range for ${seconds} seconds. Did it meet the entry condition?`;
    assert.match(evaluate(inquiry).answer ?? "", met ? /meets/ : /falls short/);
    assert.equal(evaluate(inquiry.replace("stayed in forward range", "stayed in neutral")).answer, null);
    assert.equal(evaluate(inquiry.replace("Did it meet the entry condition?", "Did it pass?")).answer, null);
  }
  const tasks = aseTaskCoverage().topics.flatMap(topic => topic.tasks);
  for (const id of ["A2.A.6", "A2.A.7"]) assert.equal(tasks.find(task => task.id === id)?.evidence?.id, "transmission-monitor-entry-and-result");
});

test("separates a reported paddle request, the solenoid command, and physical confirmation", () => {
  assert.match(evaluate("My shift paddle does nothing. Which tool checks the input and the solenoid output?").explanation, /transmission live data.*scope/);
  const paddle = "I tapped the downshift paddle. TCM downshift request ";
  assert.match(evaluate(paddle + "inactive, solenoid command off. Where should I look?").answer ?? "", /request into the controller/);
  const active = paddle + "on. What should I check next?";
  assert.match(evaluate(active).owner.question ?? "", /command/);
  assert.match(evaluate(active, "During that same shift the solenoid command was off.").answer ?? "", /shift calls for the solenoid/);
  assert.match(evaluate(active, "During that same shift the solenoid command was on.").answer ?? "", /physical solenoid response/);
  assert.equal(evaluate(active, "Yesterday the solenoid command was on.").answer, null);
  assert.equal(evaluate(paddle.replace("TCM downshift", "TCM upshift") + "off. What should I check next?").answer, null);
});

test("locates excessive steady loaded drop only between two matched control-wire endpoints", () => {
  const readings = "Shift solenoid A, steady ON under load. Same instant, same ground: TCM control pin 0.2 V, solenoid control pin 2.6 V.";
  const question = " Where is the loss?";
  const input = readings + " Maximum wire drop 300 mV." + question;
  assert.match(evaluate(input).explanation, /2.4 V.*maximum is 0.3 V/);
  assert.match(evaluate(input.replace("2.6 V", "500 mV")).answer ?? "", /meets the supplied drop limit/);
  assert.match(evaluate(readings + question).owner.question ?? "", /maximum drop/);
  assert.equal(evaluate(readings + question, "For that same control wire under that load, the maximum drop is 300 mV.").answer, evaluate(input).answer);
  for (const invalid of [
    input.replace("same ground", "different grounds"), input.replace("Same instant", "Separate captures"),
    input.replace("steady ON under load", "unloaded"), input.replace("solenoid control pin", "controller control terminal"),
    input.replace("2.6 V", "2.6 amps"), input.replace("300 mV", "-1 V"), input.replace("300 mV.", "300 mV. Another limit was 0.1 V."),
  ]) assert.equal(evaluate(invalid).answer, null);
});

test("uses synchronized PWM observations to identify the measured segment without condemning a part", () => {
  const inquiry = "Shift solenoid B, PWM under load. Where is the loss?";
  const trace = "Same loaded capture, same ground: expected pulses at the TCM control pin, no pulses at the solenoid control pin.";
  const result = evaluate(inquiry, trace);
  assert.match(result.answer ?? "", /lost between the two control pins/);
  assert.match(result.explanation, /solenoid B/);
  assert.match(evaluate(inquiry, trace.replace("no pulses", "expected pulses")).answer ?? "", /reached/);
  assert.match(evaluate(inquiry, trace.replace("expected pulses", "no pulses")).answer ?? "", /Verify the controller output/);
  assert.equal(evaluate(inquiry, trace.replace("same ground", "different grounds")).answer, null);
  assert.equal(evaluate(inquiry, trace.replace("solenoid control", "TCM control")).answer, null);
  assert.equal(evaluate(inquiry, "Yesterday the TCM output pulsed. Today the solenoid pin was flat.").answer, null);
  assert.equal(evaluate(inquiry.replace("Where", "Same instant, same ground: TCM control pin 0.2 V, solenoid control pin 2.6 V. Maximum wire drop 0.3 V. Where")).answer, null);
  const tasks = aseTaskCoverage().topics.flatMap(topic => topic.tasks);
  for (const id of ["A2.A.5", "A2.A.19"]) assert.equal(tasks.find(task => task.id === id)?.evidence?.id, "shift-request-command-and-loaded-control-path");
});
