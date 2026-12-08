import test from "node:test";
import assert from "node:assert/strict";
import { comparativeWorkshopInquiry } from "../modules/mechanic-intelligence/domain/comparative-workshop-inquiry";
import { pulseCycle } from "../modules/mechanic-intelligence/domain/pulse-cycle";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

function both(inquiry: string, followUp: string) {
  const partner = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(partner.providerRequests, 0);
  const owner = replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown", powertrain: "UNKNOWN",
    symptom: inquiry, observations: [followUp], evidence: [], fitment: [] }).at(-1)!.replies[0];
  return [owner.title + " " + owner.detail, partner.result.answer + " " + partner.result.explanation];
}

test("cycle RMS and mean retain amplitude, polarity and duty boundaries", () => {
  for (const duty of [0, 0.125, 0.5, 0.8, 1]) {
    const result = pulseCycle(6, -6, duty)!;
    assert.ok(Math.abs(result.rms - 6) < 1e-12);
    assert.ok(Math.abs(result.mean - (12 * duty - 6)) < 1e-12);
  }
  for (const duty of [-0.1, 1.01, NaN]) assert.equal(pulseCycle(6, 0, duty), undefined);
  assert.equal(pulseCycle(1, 8, 0.25), undefined);
});

test("both agents use a measured follow-up for the outstanding waveform question", () => {
  const command = "The scan tool requested 80% PWM for the blower motor. What is its average voltage?";
  for (const reply of both(command, "12 V high, 0 V low, 25% high.")) assert.match(reply, /3 V cycle mean/);
  const levels = "Scope across the cooling fan: rectangular PWM, high 14 V, low 2 V. What is its average voltage?";
  for (const reply of both(levels, "75% low.")) assert.match(reply, /5 V cycle mean/);
});

test("a minimum gives no duration until both edges belong to the event trace", () => {
  const meter = "My meter averaged 11.8 V across the pump during the event. The meter minimum across the pump was 2 V during that same event.";
  for (const reply of both(meter + " How long did the voltage dip last?", "On the same trace the falling edge was at 20 ms and the recovery edge was at 0.026 s."))
    assert.match(reply, /6 ms between the recorded edges/);
  const earlier = meter.toLowerCase() + " earlier the scope across the pump recorded 1 v for 5 ms.";
  const result = comparativeWorkshopInquiry(earlier, "how long did the voltage dip last?", ["on the same trace the falling edge was at 20 ms and the recovery edge was at 26 ms"]);
  assert.doesNotMatch(result?.title ?? "", /6 ms/);
});

test("partial cycles, another device and unsupported meter modes cannot provide a delivered mean or RMS", () => {
  const report = "across the blower motor the scope shows a rectangular pwm waveform: 12 v for 2 ms and 0 v for 2 ms each cycle.";
  for (const [stem, question] of [
    [report, "what is the rms voltage across the fuel pump?"],
    [report, "what is the average voltage at the connector pin?"],
    [report, "what is the average voltage across fan?"],
    [report, "what is its ac-only rms voltage?"],
    [report.replace("each cycle", "in part of a cycle"), "what is its average voltage?"],
    [report.replace("2 ms and", "0 ms and"), "what is its average voltage?"],
  ]) assert.equal(comparativeWorkshopInquiry(stem, question, []), undefined);
});
