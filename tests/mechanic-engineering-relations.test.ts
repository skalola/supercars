import assert from "node:assert/strict";
import test from "node:test";
import { engineeringCalculation } from "../modules/mechanic-intelligence/domain/engineering-calculation";
import { measurementQuestionStem } from "../modules/mechanic-intelligence/domain/measurement-report";
import { prepareVehicleReasoning } from "../modules/intelligence-orchestration/application/reason-about-vehicle";
import { MECHANIC_GENERAL_PROFILES } from "../modules/mechanic-intelligence/domain/assistant-profiles";

test("derives each resistive quantity from two readings on the same load", () => {
  for (const [inquiry, answer] of [
    ["The connector has 25 milliohms and carries 4 A. What voltage drop is expected?", "0.1 V"],
    ["With 6 V across a 4 ohm heater, how much current flows?", "1.5 A"],
    ["My resistor drops 400 mV at 2 A. What is its resistance?", "0.2 Ω"],
    ["The heater has 5 ohms across 0 V. What current flows?", "0 A"],
  ]) assert.equal(engineeringCalculation(inquiry)?.title, answer);
  for (const inquiry of [
    "The heater has 0 ohms across 12 V. What current flows?",
    "The heater has 5 MΩ across 12 V. What current flows?",
    "The heater carries 5 ohms across 12 V. What current flows?",
    "The connector has 0.1 ohm cold and carries 20 A when hot. What voltage drop is expected?",
    "The bulb has 4 ohms and the blower draws 3 A. What voltage drop is expected?",
    "The cable has 0.1 ohms. What voltage drop is expected? A) 5 A B) 8 A",
  ]) assert.equal(engineeringCalculation(inquiry), undefined, inquiry);
  const report = "The load has 2 ohms and carries 3 A. What voltage drop follows?";
  assert.equal(measurementQuestionStem(report + "\nA) 12 V\nB) 6 V").trim(), report);
});

test("preserves measurement roles through owner and service-shop follow-ups", () => {
  const report = "A heater has 3 ohms across 12 V. What current is expected?";
  for (const profile of [MECHANIC_GENERAL_PROFILES.CONSUMER, MECHANIC_GENERAL_PROFILES.SERVICE_SHOP]) {
    const context = { profile, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] } as const;
    const initial = prepareVehicleReasoning([report], context);
    assert.equal(initial.guidance.title, "4 A");
    const updated = prepareVehicleReasoning([report, "On the same load with the same voltage, its resistance is now 6 ohms."], context);
    assert.equal(updated.guidance.title, "2 A");
    assert.equal(updated.input, null);
  }
  assert.equal(engineeringCalculation("On the other load with the same voltage, its resistance is now 6 ohms.", report), undefined);
  assert.equal(engineeringCalculation("On the same load with the same voltage, its resistance is now 6 A.", report), undefined);
});

test("keeps rotation, pulse counts and hydraulic units separate", () => {
  const gear = "The input shaft turns 3 times per output turn.";
  assert.equal(engineeringCalculation(gear + " At 900 input rpm, what is the output speed?")?.title, "300 rpm");
  assert.equal(engineeringCalculation(gear + " At 300 output rpm, what is the input speed?")?.title, "900 rpm");
  assert.equal(engineeringCalculation("I count two pulses per output revolution. " + gear + " At 900 input rpm, what is the pulse rate per minute?")?.title, "600 events/min");
  assert.equal(engineeringCalculation(gear + " At 900 input rpm, what is the pulse rate per minute?"), undefined);
  assert.equal(engineeringCalculation("The signal sometimes repeats twice per output turn. " + gear + " At 900 input rpm, what is the pulse rate per minute?"), undefined);
  assert.equal(engineeringCalculation("A piston has 2 square cm effective area. At a 3 bar pressure difference, what is ideal hydraulic force?")?.title, "60 N");
  assert.equal(engineeringCalculation("A piston has 2 square cm effective area. At a 3 bar inlet pressure, what is ideal hydraulic force?"), undefined);
});

test("distinguishes a unique open return, an alternate return, and unrelated position signals", () => {
  const supply = "The heater has supply voltage. ";
  assert.equal(engineeringCalculation(supply + "Its only ground path is open. Can current still flow?")?.title, "Zero current");
  assert.match(engineeringCalculation(supply + "One return wire is open but another return remains connected. Can current still flow?")?.detail ?? "", /current cannot be determined/);
  assert.equal(engineeringCalculation("The EGR request is 10%. Verified throttle position feedback reads 45%. What is the difference in percentage points?"), undefined);
});
