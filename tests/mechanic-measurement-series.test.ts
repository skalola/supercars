import assert from "node:assert/strict";
import test from "node:test";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";

function both(inquiry: string, followUp?: string) {
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(shop.providerRequests, 0);
  const owner = replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown",
    powertrain: "UNKNOWN", symptom: inquiry, observations: followUp ? [followUp] : [], evidence: [], fitment: [] }).at(-1)!.replies[0];
  return { shop: shop.result, owner };
}
const askRotor = "What is the thickness variation?";
const askWheel = "Which signal needs confirmation?";
const rotor = (data: string) => `Rotor thickness readings at four points on the same radius are ${data}. ${askRotor}`;
const trace = (data: string) => `During straight steady travel the wheel speeds are ${data} while all four wheels are rolling. ${askWheel}`;

function answered(prompt: string, expected: string, followUp?: string) {
  const { owner, shop } = both(prompt, followUp);
  assert.equal(shop.disposition, "ANSWERED", prompt);
  assert.equal(shop.answer, expected, prompt);
  assert.equal(owner.title, expected, prompt);
  return owner;
}
function needsEvidence(prompt: string, followUp?: string) {
  const { owner, shop } = both(prompt, followUp);
  assert.equal(shop.disposition, "ABSTAIN", prompt);
  assert.equal(shop.answer, null);
  assert.ok(owner.question, prompt);
}

test("owner and shop compare thickness on one rotor with common units and radius", () => {
  answered(rotor("21.014, 21.009, 21.031 and 21.022 mm"), "0.022 mm");
  answered("On the same radius of one rotor, I measured 19.916, 19.931 and 19.925 mm. What's the thickness variation?", "0.015 mm");
  answered(rotor("21 mm, 21 mm, 21 mm, and 21 mm"), "0 mm");
  answered("On one rotor at the same radius, I measured .951, .953 and .952 inches. What's the spread?", "0.002 in");
  answered("I measured 1.001, 1.004 and 1.002 inches around the same rotor at the same radius. What's the variation?", "0.003 in");
  for (const bad of ["20, 20, 21 mm", "20 mm, 21 in, 20 mm, 21 mm", "20 mm, 21, 22 and 23 mm", "22, -1, 21 and 21 mm",
    "20, 20, 20 and 20", "20, , 20 and 20 mm", "20,01 and 20,03 mm", "20, 20, 21 and 21 km/h"]) needsEvidence(rotor(bad));
  for (const report of ["at different radii", "on the same radius of two rotors", "at an unknown radius"]) {
    needsEvidence(rotor("21, 20, 21 and 22 mm").replace("on the same radius", report));
  }
});

test("isolates a signal in capture order, and only names a wheel from explicit labels", () => {
  for (const [i, name] of ["First", "Second", "Third", "Fourth"].entries()) {
    const speeds = [47, 48, 49, 48];
    speeds[i] = 0;
    const result = answered(trace(speeds.join(", ") + " km/h"), name);
    assert.match(result.detail, /scan-tool wheel label/);
  }
  answered(trace("RR 29 mph, LF 30 mph, RF 12 mph, LR 31 mph"), "Front right");
  answered(trace("RR 30, FL 30, RL 30 and FR 30 mph"), "All four readings agree");
  answered(trace("50, 50, 51 and 51 kph"), "No unique wheel-speed outlier");
  answered(trace("50, 51, 52 and 53 kph"), "No unique wheel-speed outlier");
  answered(trace("50, 0, 0 and 51 km/h"), "Multiple channels report zero");
  for (const data of ["LF 32, FL 0, LR 32, RR 32 mph", "LF 32, 0, LR 32, RR 32 mph", "50, 50, 0 mph", "4,5 and 4,5 mph", "50, 50, 0, 50, 51 mph",
    "50 mph, 50 mph, 0 kph, 50 mph", "4, -1, 4 and 4 mph"]) needsEvidence(trace(data));
  for (const prompt of [trace("30, 30, 0, 30 mph").replace("straight steady travel", "a turn"),
    trace("30, 30, 0, 30 mph").replace("all four wheels are rolling", "one wheel locked"),
    trace("30, 30, 0, 30 mph").replace("while all", "from separate captures while all")]) needsEvidence(prompt);
});

test("binds explicit same-test confirmations to a previously incomplete series", () => {
  const missingRadius = rotor("25.1, 25.1, 25.2, 25.3 mm").replace(" on the same radius", "");
  needsEvidence(missingRadius);
  answered(missingRadius, "0.2 mm", "All readings were at the same radius on one rotor.");
  const motion = trace("30, 30, 30, 0 mph").replace(" while all four wheels are rolling", "");
  needsEvidence(motion);
  answered(motion, "Fourth", "All four wheels were rolling.");
  const cross = both(motion, "All readings were at the same radius on one rotor.");
  assert.equal(cross.shop.disposition, "ABSTAIN");
  assert.notEqual(cross.owner.title, "Fourth");
});
