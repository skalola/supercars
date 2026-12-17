import assert from "node:assert/strict";
import test from "node:test";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";
import { brakePressureRelief } from "../modules/mechanic-intelligence/domain/brake-pressure-relief";

const drag = "The rear left brake stayed tight after the pedal was released.";
const action = "The shop opened the left rear bleeder";
const ask = "What does the test show?";
function both(inquiry: string, followUp?: string) {
  const review = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(review.providerRequests, 0);
  const turns = replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown", powertrain: "UNKNOWN", symptom: inquiry, observations: followUp ? [followUp] : [], evidence: [], fitment: [] });
  const owner = turns.at(-1)!.replies[0];
  return [[owner.title, owner.detail, owner.question].join(" "), [review.result.answer, review.result.explanation].join(" ")];
}

test("missing or delayed wheel response can be completed with a same-wheel observation", () => {
  for (const extra of ["", " and the wheel freed up later"]) {
    const inquiry = [drag, action + extra + ".", ask].join(" ");
    for (const text of both(inquiry)) assert.match(text, /immediate/i);
    for (const text of both(inquiry, "The left rear wheel immediately spun freely.")) assert.match(text, /trapped hydraulic pressure/);
  }
});

test("a test at another corner requires a fresh record for the affected one", () => {
  const other = "The shop opened the right rear bleeder and the wheel immediately turned freely.";
  const inquiry = [drag, other, ask].join(" ");
  for (const text of both(inquiry)) assert.match(text.replace(/\s+/g, " "), /right rear.*left rear/);
  for (const text of both(inquiry, action + " and the wheel immediately spun freely.")) assert.match(text, /trapped hydraulic pressure/);
  for (const text of both(inquiry, "The wheel immediately spun freely.")) assert.doesNotMatch(text, /supports trapped hydraulic pressure/);
});

test("mechanical work alongside pressure relief prevents hydraulic attribution", () => {
  const inquiry = [drag, action + " and lubricated the slider and the wheel immediately spun freely.", ask].join(" ");
  for (const text of both(inquiry)) {
    assert.match(text, /both pressure relief and mechanical work/);
    assert.doesNotMatch(text, /supports trapped hydraulic pressure/);
  }
  for (const modified of ["will open", "did not open", "might have opened"]) {
    const report = (drag + " " + action.replace("opened", modified) + " and the wheel immediately spun freely").toLowerCase();
    assert.equal(brakePressureRelief(report, ask.toLowerCase(), []), undefined);
  }
});

test("an unmatched cylinder requires an explicit matched retest before attributing a swap", () => {
  const inquiry = "Cylinder 1 was misfiring. We moved the coil and plug between cylinders 1 and 4. The misfire moved to cylinder 6. Have we isolated it?";
  for (const text of both(inquiry)) assert.match(text, /outside the exchange/);
  for (const text of both(inquiry, "On retest, cylinder 4 misfired.")) assert.match(text, /one at a time/);
  for (const text of both(inquiry, "Cylinder 4 misfired.")) assert.doesNotMatch(text, /one at a time/);
});
