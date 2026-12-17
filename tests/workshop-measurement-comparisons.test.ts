import assert from "node:assert/strict";
import test from "node:test";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

function owner(inquiry: string, observations: string[]) {
  return replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown", powertrain: "UNKNOWN",
    symptom: inquiry, observations, evidence: [], fitment: [] }).at(-1)!.replies[0];
}
function pair(inquiry: string, followUp?: string) {
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(shop.providerRequests, 0);
  return { owner: owner(inquiry, followUp ? [followUp] : []), shop: shop.result };
}
function answer(inquiry: string, expected: string, followUp?: string) {
  const result = pair(inquiry, followUp);
  assert.equal(result.shop.answer, expected);
  assert.equal(result.owner.title, expected);
}
function missing(inquiry: string, wanted: RegExp, followUp?: string) {
  const result = pair(inquiry, followUp);
  assert.equal(result.shop.disposition, "ABSTAIN");
  assert.match(result.shop.explanation, wanted);
  assert.match(result.owner.question ?? "", wanted);
}
test("toe combines one signed wheel per side, requests the opposite wheel, then resolves direction", () => {
  const half = "Right front toe is -0.32 deg on the alignment report. What is the front total toe?";
  missing(half, /left front toe/i);
  missing(half, /positive.*toe-in/i, "Left front toe is +0.12 deg");
  assert.equal(owner(half, ["Left front toe is +0.12 deg", "Negative means toe-in"]).title, "0.2 degrees toe-in");
  answer("The rear alignment sheet uses negative for toe-out. RR is -0.25 deg and LR is +0.25 deg. What is the rear total toe?", "0 degrees total toe");
  const crossed = pair("A front alignment printout uses negative for toe-in. RR is -0.2 deg and LR is -0.3 deg. What is the rear total toe?");
  assert.equal(crossed.shop.answer, null);
  assert.doesNotMatch(crossed.owner.title, /0\.5 degrees/);
});
test("disc wear uses the lowest sampled point and requires the limit for this disc", () => {
  const sample = "Four valid thickness readings on a rotor are 0.85, 0.81, 0.84 and 0.83 inches. What specification is needed to decide whether it is below its wear limit?";
  missing(sample, /minimum thickness in in/i);
  answer(sample, "Below minimum by 0.01 in", "Discard thickness is 0.82 inches");
  answer(sample, "At the minimum", "0.81 in");
  answer(sample, "Above minimum by 0.06 in", "0.75 in");
  missing(sample, /minimum thickness/i, "Min th 20 mm");
  const conflict = pair("A brake disc is stamped MIN TH 20 mm. Minimum thickness is 21 mm. Four thickness readings are 22, 23, 24 and 25 mm. Which finding follows from this thickness check?");
  assert.equal(conflict.shop.answer, null);
  assert.doesNotMatch(conflict.owner.title, /above minimum/i);
});
test("vent performance selects the supplied row and does not interpolate or mix temperature scales", () => {
  const chart = "The chart permits up to 58 F at 90 F ambient or 54 F at 80 F ambient.";
  const inquiry = `At the required AC test settings the centre-vent reads 55 F. ${chart} Which limit applies?`;
  missing(inquiry, /ambient air temperature/i);
  answer(inquiry.replace("58 F at 90 F ambient or 54 F at 80 F ambient", "at 80 F ambient: maximum 54 F or at 90 F ambient: maximum 58 F"), "Meets the applicable maximum by 3 F", "90 F");
  answer(inquiry, "Misses the applicable maximum by 1 F", "Ambient is 80 F");
  answer(inquiry, "Meets the applicable maximum by 3 F", "90 F");
  missing(inquiry, /service chart/i, "Ambient is 85 F");
  assert.equal(owner(inquiry, ["Ambient is 85 F", "Chart maximum is 55 F at 85 F ambient"]).title, "At the applicable maximum");
  for (const invalid of [inquiry.replace("54 F", "54 C"), inquiry.replace("80 F ambient", "90 F ambient")]) {
    const responses = pair(invalid, "Ambient is 90 F");
    assert.equal(responses.shop.answer, null);
    assert.doesNotMatch(responses.owner.title, /meets|misses/i);
  }
});
test("misfire trends compare rates across unequal exposure, including zero counts and missing windows", () => {
  const ask = " How did the misfire rate change?";
  const inquiry = "One cylinder logged 3 misfires in 150 revolutions, then 6 in the second window at the same speed and load." + ask;
  missing(inquiry, /revolutions.*second window/i);
  answer(inquiry, "Stayed constant", "300 revolutions");
  answer(inquiry, "Fell by a factor of two", "The second window covered 600 revolutions");
  answer(inquiry, "Tripled", "100 revolutions");
  const labeled = "For the same cylinder at the same load and speed, the first window recorded 0 misfires in 300 revolutions and the second had 8 misfires in 800 revolutions.";
  answer("For the same cylinder at the same load and speed, the second window logged 3 misfires in 600 revolutions and the first had 3 misfires in 150 revolutions." + ask, "Fell by a factor of four");
  answer(labeled + ask, "Increased from zero");
  answer(labeled.replace("0 misfires", "2 misfires").replace("8 misfires", "0 misfires") + ask, "Fell to zero");
  assert.equal(pair(inquiry, "600 rpm").shop.answer, null);
  assert.equal(pair(labeled.replace("same load and speed", "different loads") + ask).shop.answer, null);
});

test("spoken measurements stay attached to the correct location, regardless of value order", () => {
  answer("0.11 deg at the right rear and left rear is -0.03 degrees. My rear alignment sheet labels toe-out positive on both wheels. What is their combined toe?", "0.08 degrees toe-out");
  answer("On a steady run the drive shaft spins at 1800 rpm. My vibration meter shows a 90 Hz peak. What is the driveshaft vibration order?", "3 cycles per shaft revolution");
  answer("My vibration analyzer shows a 10 Hz peak. The propshaft turns 1200 rpm. How many cycles per propshaft revolution?", "0.5 cycles per shaft revolution");
  for (const field of ["The engine spins at 1200 rpm", "The propshaft turns 0 rpm", "The propshaft turns 20 Hz", "The propshaft turns 1200 rpm and propshaft speed is 1800 rpm"]) {
    assert.equal(pair(field + ". My vibration meter shows a 90 Hz peak. What is the vibration order?").shop.answer, null);
  }
});

test("the piston range uses identified dimensions, units and the specified gauge points", () => {
  const inquiry = "The manual specifies 0.020 to 0.050 mm diametral clearance. The piston skirt is 89.970 mm and bore is 90.034 mm. Where does the pair land?";
  const setup = "Both were measured cold at the specified gauge points";
  missing(inquiry, /gauge points/i);
  const completed = pair(inquiry, setup);
  assert.match(completed.shop.explanation, /above the supplied/i);
  assert.equal(completed.owner.title, "0.064 mm diametral clearance");
  for (const input of [inquiry.replace("89.970 mm", "89.970 inches"), inquiry.replace("bore is", "piston skirt is")]) {
    assert.equal(pair(setup + ". " + input).shop.answer, null);
  }
});

test("selector ranges in a reference table cannot supply the selector position in the measurement", () => {
  const inquiry = "The service chart for that temperature gives 7-9 bar in Reverse and 4-6 bar in Drive. Line pressure was 8 bar at idle with fluid at 65 C. Which range do I need to identify?";
  missing(inquiry, /which range was selected/i);
  answer(inquiry, "Line pressure is within the supplied reverse range", "Reverse");
  answer(inquiry, "Line pressure is above the supplied drive range", "In drive");
  assert.equal(pair(inquiry, "Possibly reverse").shop.answer, null);
  assert.equal(pair(inquiry.replace("4-6 bar in Drive", "8-4 bar in Drive"), "Drive").shop.answer, null);
});

test("a drum uses the largest valid diameter and a disc uses the smallest thickness", () => {
  const ask = " Does the drum meet this size limit? Give me the margin.";
  const diameters = "Four valid diameters on the drum are 205.10, 205.00, 204.91 and 204.98 mm.";
  answer(diameters + " The service manual lists a maximum drum inside diameter of 205.20 mm." + ask, "Below maximum by 0.1 mm");
  answer("Maximum drum inside diameter is 205.10 mm. " + diameters + ask, "At the maximum");
  assert.equal(pair("Maximum drum inside diameter is 205.10 mm. " + diameters.replace("Four", "Three") + ask).shop.answer, null);
});

test("loaded contact loss binds the named load, common reference and simultaneous terminals", () => {
  const inquiry = "My fan is running. Black probe stays on battery negative. I read 10.1 V on the fan side and 12.3 V on the supply side of the closed relay contacts at the same instant. How many volts are lost across these contacts?";
  answer(inquiry, "Signed relay drop: 2.2 V");
  missing(inquiry.replace(" at the same instant", ""), /same instant/i);
  for (const invalid of [inquiry.replace("fan side", "pump side"), inquiry.replace("Black probe", "Red probe"), inquiry.replace("is running", "is off")]) {
    assert.equal(pair(invalid).shop.answer, null);
  }
});

test("ambient rows and misfire exposure survive spoken units and quantitative follow-up requests", () => {
  const vent = "The A/C test chart allows a maximum centre-vent temperature of 50 F at 70 F outside or 58 F at 85 F outside. We used the chart settings, recorded 55 F at the vent and measured 85 F outside. Which limit applies?";
  answer(vent, "Meets the applicable maximum by 3 F");
  assert.equal(pair(vent.replace("used the chart settings", "did not use the chart settings")).shop.answer, null);
  const rate = "A single cylinder had 9 misses over 300 crank revs, then 6 over 600 at the same load and speed. Did its misfire rate improve? Quantify the difference.";
  answer(rate, "Fell by a factor of three");
  assert.equal(pair(rate.replace("300 crank revs", "300 milliseconds")).shop.answer, null);
});

test("a table's selector abbreviations stay separate from the actual selector position", () => {
  const setup = "My gearbox chart gives 550-600 kPa for R and 300-400 kPa for D at that temperature. The oil was at 65 C and we measured 6 bar at idle.";
  const ask = " Can you call the pressure good?";
  missing(setup + ask, /which range was selected/i);
  answer(setup + ask, "Line pressure is within the supplied reverse range", "R");
  answer(setup + " It was in D." + ask, "Line pressure is above the supplied drive range");
  missing(setup + ask, /pressure range.*park/i, "Park");
  for (const conflict of [setup + " It was in R. It was in D.", setup.replace("for D", "for Reverse"), setup.replace("at idle", "under acceleration")]) {
    assert.equal(pair(conflict + ask).shop.answer, null);
  }
});

test("short side labels inherit only a declared measurement axle", () => {
  const stem = "The legend shows positive means toe-out. Front toe readings: right -0.20 deg and left +0.08 deg.";
  answer(stem + " What's the net toe for this axle?", "0.12 degrees toe-in");
  const unscoped = "Left +0.08 deg and right -0.20 deg. The legend says positive is toe-out. What is the total toe?";
  missing(unscoped, /which axle/i);
  answer(unscoped, "0.12 degrees toe-in", "Rear axle");
  for (const crossed of [stem + " What is the rear total toe?", stem.replace("left +", "rear left +") + " What is the total toe?"]) {
    assert.equal(pair(crossed).shop.answer, null);
  }
});

test("component shorthand shares a named device, meter reference and capture instant", () => {
  const setup = "My COM lead was connected to chassis ground. The fan is running. At the same instant, I saw 9850 mV coming out and 11.05 V entering the switch.";
  answer(setup + " How many volts did the switch drop?", "Signed switch drop: 1.2 V");
  missing(setup.replace("At the same instant, ", "") + " How much does the switch lose?", /same instant/i);
  for (const bad of [setup.replace("coming out", "leaving the fuse"), setup.replace("entering the switch", "going in"), setup.replace("COM lead", "red lead")]) {
    assert.equal(pair(bad + " How much does the switch lose?").shop.answer, null);
  }
});

test("first and next counts stay attached to the named cylinder and recorded conditions", () => {
  const fields = "Cylinder 7 logged eight misfires in its second 400 revs and two in its first 200 revs.";
  const ask = " Did its miss rate change?";
  answer("At the same rpm and load, " + fields + ask, "Doubled");
  missing(fields + ask, /same engine speed and load/i);
  answer(fields + ask, "Doubled", "Same rpm and load");
  const mixed = fields.replace("and two", "and cylinder 3 had two");
  missing("At the same rpm and load, " + mixed + ask, /second window on the cylinder/i);
  assert.equal(pair("At the same rpm and load, " + fields.replace("first", "second") + ask).shop.answer, null);
  assert.equal(pair("At the same rpm and load, " + fields.replace("200 revs", "200 seconds") + ask).shop.answer, null);
});
