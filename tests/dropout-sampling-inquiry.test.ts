import test from "node:test";
import assert from "node:assert/strict";
import { comparativeWorkshopInquiry } from "../modules/mechanic-intelligence/domain/comparative-workshop-inquiry";
import { readVoltageRows } from "../modules/mechanic-intelligence/domain/voltage-log-rows";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";

function answers(inquiry: string, followUp: string) {
  const partner = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  const owner = replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown",
    powertrain: "UNKNOWN", symptom: inquiry, observations: [followUp], evidence: [], fitment: [] }).at(-1)!.replies[0];
  assert.equal(partner.providerRequests, 0);
  return [partner.result.answer + " " + partner.result.explanation, owner.title + " " + owner.detail];
}

test("voltage log gaps span consecutive missing rows and never extrapolate beyond valid endpoints", () => {
  const values = readVoltageRows("1000 = blank, 1000.5 = 12000 mV, 1001 = n/a, 1002 = blank, 1003.5 = 11 V, 1004 = missing", "ms");
  assert.deepEqual(values, { gaps: [0.003], valid: 2, missing: 4, minimum: 11, openBoundary: true });
  assert.equal(readVoltageRows("1 = 12 v, 1 = missing, 2 = 12 v", "ms"), undefined);
  assert.equal(readVoltageRows("1 = 12 v, 2 = 9 a", "ms"), undefined);
  assert.equal(readVoltageRows("1 = 12 v, 0 = missing", "ms"), undefined);
});

test("a current-channel follow-up supplies cadence or the missing target duration for both agents", () => {
  for (const reply of answers("The recorder was set to 10 kHz for the blower voltage channel. Could it have missed a 3 ms dip?", "0 ms, 1 ms and 7 ms.")) {
    assert.match(reply, /longest gap.*6 ms/i);
    assert.match(reply, /fall entirely between/i);
  }
  for (const reply of answers("Across the headlamp, the logger saved raw voltage samples every 0.5 ms throughout the flicker. Could it have missed a dropout?", "2 ms.")) {
    assert.match(reply, /2 ms sustained dip/i);
    assert.match(reply, /0.5 ms/);
  }
});

test("capture timing does not mix channels, treat a short record as full coverage, or answer a diagnostic cause question", () => {
  const setup = "the recorder was set to 4 khz for the fuel pump voltage channel.";
  const question = "could it have missed a 2 ms dropout?";
  assert.equal(comparativeWorkshopInquiry(setup, question, ["across the blower, consecutive raw voltage samples during the stumble were at 0 ms and 4 ms"]), undefined);
  const short = comparativeWorkshopInquiry("job card: headlamp raw voltage timestamps (ms) during the flicker: 0, 0.1, 0.2", question, []);
  assert.match(short?.title ?? "", /shorter than/);
  assert.equal(comparativeWorkshopInquiry(setup, "could the pump cause a dropout?", []), undefined);
  const empty = comparativeWorkshopInquiry("headlamp voltage log during the flicker (ms): 0 = blank, 1 = blank", question, []);
  assert.match(empty?.detail ?? "", /0 valid/);
});

test("a scope mention without sampling evidence retains the event-aligned voltage interpretation", () => {
  const prior = "the blower cuts out intermittently. my meter averaged 12.1 v across the blower during the cutout. earlier the scope across the blower recorded 0 v for 3 ms.";
  const reply = comparativeWorkshopInquiry(prior, "does that rule out a dropout?", []);
  assert.match(reply?.detail ?? "", /scope reading came from a different time/);
});
