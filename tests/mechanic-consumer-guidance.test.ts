import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";

test("automatic transmission intake distinguishes engagement, RPM flare and steady shudder", () => {
  const delay = getConsumerGuidance("It takes a few seconds to go into Reverse after sitting overnight.");
  assert.match(delay.nextChecks?.join(" ") ?? "", /range request, command, and actual engagement/);
  const flare = getConsumerGuidance("The RPM spikes during the 2–3 upshift.");
  assert.match(flare.nextChecks?.join(" ") ?? "", /commanded gear with input and output speeds/);
  const symptom = "My truck shudders at steady throttle.";
  const shudder = getConsumerGuidance(symptom);
  assert.match(shudder.question ?? "", /same gear/);
  const followUp = getConsumerGuidance(symptom, "It stays in the same gear.");
  assert.equal(followUp.question, undefined);
  assert.equal(followUp.showParts, undefined);
  assert.equal(getConsumerGuidance(symptom, "The dash says do not drive.").urgency, "IMMEDIATE");
});
import { advanceDiagnosticInvestigation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { omitPairedCoolantCodeFromLookup } from "@/modules/mechanic-intelligence/domain/j1939-references";

test("guest guidance escalates immediate concerns before ordinary follow-up prompts", () => {
  const fire = getConsumerGuidance("A warning came on", "Smoke coming from under the hood");
  assert.equal(fire.urgency, "IMMEDIATE");
  assert.equal(fire.question, undefined);
  assert.match(fire.sources[0].href, /usfa\.fema\.gov/);
  assert.equal(getConsumerGuidance("The brake pedal went to the floor").urgency, "IMMEDIATE");
});

test("guest guidance collects observations without announcing a cause, a safe-to-drive status, or a replacement", () => {
  const initial = getConsumerGuidance("My car clicks when I start it");
  assert.equal(initial.urgency, "UNDETERMINED");
  assert.match(initial.question ?? "", /turn over, click, or stay silent/);
  const followUp = getConsumerGuidance("My car clicks when I start it", "It stays silent after the click");
  assert.equal(followUp.urgency, "UNDETERMINED");
  assert.match(followUp.question ?? "", /dashboard lights/);
  assert.match(followUp.detail, /test the battery and connections before replacing a starter/);
  assert.equal(followUp.showParts, undefined);
});

test("uses observations already supplied and keeps parts browsing separate from diagnosis", () => {
  const noStart = getConsumerGuidance("My car won’t start. It clicks once and the headlights dim.");
  assert.equal(noStart.title, "Have the battery and connections tested");
  assert.equal(noStart.question, undefined);
  const code = getConsumerGuidance("The check engine light came on with P0302");
  assert.match(code.title, /P0302.*cylinder 2/i);
  assert.doesNotMatch(code.question ?? "", /exact warning message or code/);
  assert.equal(getConsumerGuidance("Find an engine air filter").showParts, true);
  assert.equal(getConsumerGuidance("Find brake pads because my pedal feels different").showParts, undefined);
  assert.equal(getConsumerGuidance("Find brake pads", "The brake pedal went to the floor").urgency, "IMMEDIATE");
});

test("explicitly unavailable symptoms do not generate a speculative check or another question", () => {
  for (const prompt of ["A former owner said there was a problem but could not describe it.", "There is no symptom description."]) {
    const unavailable = getConsumerGuidance(prompt);
    assert.match(unavailable.title, /enough information/);
    assert.equal(unavailable.question, undefined);
    assert.equal(unavailable.nextChecks, undefined);
    assert.equal(unavailable.showParts, undefined);
  }
  assert.ok(getConsumerGuidance("There is a vibration while driving.").question);
  assert.equal(getConsumerGuidance("Nobody knows what happened. My brake pedal just went to the floor.").urgency, "IMMEDIATE");
});

test("engine code guidance resolves cited definitions, related codes, and an unknown scanner code", () => {
  const known = getConsumerGuidance("Can you explain p0299 and P0171? p0299 was pending.");
  assert.match(known.title, /P0299.*boost pressure/i);
  assert.equal(known.otherCodes?.length, 1);
  assert.match(known.otherCodes?.[0] ?? "", /P0171.*bank 1/i);
  assert.ok(known.nextChecks?.length);
  assert.ok(known.sources.every(({ href }) => href.startsWith("https://static.nhtsa.gov/")));
  assert.match(known.question ?? "", /year, make, model, and engine/);
  assert.equal(getConsumerGuidance("P0299", undefined, { year: 2018 }).question, undefined);
  const unknown = getConsumerGuidance("My scanner shows P1FAB");
  assert.match(unknown.detail, /don’t have a verified definition/);
  assert.match(unknown.nextChecks?.[0] ?? "", /Save the scan report/);
});

test("catalog descriptions give system-specific next checks and preserve scanner suffixes", () => {
  const result = getConsumerGuidance("B0001-13", undefined, undefined, {
    B0001: { title: "Driver airbag deployment circuit", scope: "GENERIC" },
  });
  assert.match(result.title, /B0001-13.*airbag/);
  assert.match(result.nextChecks?.[0] ?? "", /suffix/);
  assert.ok(result.nextChecks?.some((check) => check.includes("safety-critical")));
  assert.equal(result.showParts, undefined);
  assert.match(getConsumerGuidance("Truck has SPN 123 FMI 5").title, /SPN 123 FMI 5/);
  assert.match(getConsumerGuidance("Car shakes when braking").title, /brake and wheel inspection/);
});

test("uses Detroit J1939 evidence only for the listed fault, controller and engine configuration", () => {
  const scope = "GHG14 DD13 engine model 471927, MCM";
  for (const [scan, finding] of [
    ["spn: 102, fmi: 18", "below range"],
    ["SPN 102/FMI 16", "above range"],
    ["SPN 3464 – FMI 16", "above range in restricted mode"],
  ]) {
    const result = getConsumerGuidance(`${scope}: ${scan}`);
    assert.equal(result.title, `${scan} — Intake manifold pressure ${finding}`);
    assert.equal(result.vehicleReferences?.[0].label, "Detroit Diesel bulletin 17 TS-13");
    assert.equal(result.showParts, undefined);
  }
  for (const context of [
    "GHG17 DD13 engine model 471927, MCM",
    "GHG14 DD13 engine model 471928, MCM",
    "GHG14 DD13 engine model 471927, source address 0",
    "GHG14 DD13 engine model 471927, ACM",
    "GHG14 DD13 engine models 471927 and 471928, MCM",
    "GHG14 DD13 engine model 471927, MCM or ACM",
    "GHG14 DD13 engine model 471927, maybe MCM",
    "GHG14 DD13 engine model 471927, MCM or ECM",
  ]) {
    const result = getConsumerGuidance(`${context}: SPN 102 FMI 18`);
    assert.match(result.detail, /don’t have a verified definition/, context);
    assert.equal(result.vehicleReferences, undefined, context);
  }
  assert.equal(getConsumerGuidance(`${scope}: SPN 102 FMI 18. Red stop engine lamp.`).urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance(`${scope}: SPN 102 FMI 18. My brake pedal went to the floor.`).title, "Stop driving as soon as it’s safe");
});

test("J1939 conversations carry a partial scan forward and ask for a clean line when numbers conflict", () => {
  const partial = advanceDiagnosticInvestigation("Scanner shows SPN: 102", {});
  assert.equal(partial.guidance.title, "Find the FMI for SPN: 102");
  const complete = advanceDiagnosticInvestigation("FMI: 18. MCM on a GHG14 DD13 engine model 471933.", {}, partial);
  assert.match(complete.guidance.title, /^SPN: 102 \/ FMI: 18 — Intake manifold pressure below range/);
  const unclear = advanceDiagnosticInvestigation("DD13 GHG14 engine model 471934. SPN 102 FMI 18", {});
  const repeated = advanceDiagnosticInvestigation("MCM: SPN 102 FMI 18", {}, unclear);
  assert.match(repeated.guidance.title, /pressure below range/);
  const other = advanceDiagnosticInvestigation("SPN 123 FMI 5", {}, unclear);
  assert.equal(other.observations.length, 1);
  assert.match(other.guidance.title, /SPN 123 FMI 5/);
  const replacesPartial = advanceDiagnosticInvestigation("SPN 123 FMI 5", {}, partial);
  assert.deepEqual(replacesPartial.observations, ["SPN 123 FMI 5"]);
  for (const scan of ["SPN 102 FMI 99", "SPN 102 FMI -1", "SPN 524288 FMI 1", "SPN 10.2 FMI 18", "SPN 1O2 FMI 18", "SPN 102 FMI 18 / SPN 3464 FMI 16"]) {
    const result = getConsumerGuidance(scan);
    assert.match(result.title, /Confirm one SPN and FMI/, scan);
    assert.ok(result.question, scan);
  }
});

test("Detroit medium-duty J1939 references distinguish MCM pressure from CPC coolant level", () => {
  for (const [engine, module, scan, bulletin, finding] of [
    ["DD5", "Motor control module", "SPN 102 FMI 16", "01 29-17", "Intake manifold pressure above range"],
    ["DD8", "MCM", "SPN 102 FMI 18", "01 29-17", "Intake manifold pressure below range"],
    ["DD5", "Common Powertrain Controller", "SPN 111 FMI 1", "07 07-17", "Engine coolant level reported very low"],
    ["DD8", "CPC", "SPN 111 FMI 18", "07 07-17", "Engine coolant level reported low"],
  ]) {
    const result = getConsumerGuidance(`GHG17 ${engine}. ${module}: ${scan}`);
    assert.equal(result.title, `${scan} — ${finding}`);
    assert.equal(result.vehicleReferences?.[0].label, `Detroit Diesel service bulletin ${bulletin}`);
    assert.equal(result.showParts, undefined);
  }
  for (const scan of [
    "GHG17 DD5. MCM: SPN 111 FMI 1",
    "GHG17 DD8. CPC: SPN 102 FMI 18",
    "GHG17 DD8. MCM or CPC: SPN 102 FMI 18",
    "GHG17 DD5 or DD13. CPC: SPN 111 FMI 1",
    "GHG17 DD13. CPC: SPN 111 FMI 1",
    "GHG14 DD8. CPC: SPN 111 FMI 18",
    "DD5. CPC: SPN 111 FMI 1",
    "GHG17 DD5. Source address 0: SPN 111 FMI 1",
  ]) {
    assert.equal(getConsumerGuidance(scan).vehicleReferences, undefined, scan);
  }
  const coolant = "GHG17 DD8. CPC: SPN 111 FMI 18";
  assert.match(getConsumerGuidance(coolant).nextChecks?.[0] ?? "", /fully cold/);
  assert.equal(getConsumerGuidance(coolant, "The engine is overheating.").urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance(coolant, "The red stop engine lamp came on.").urgency, "IMMEDIATE");
  const completed = advanceDiagnosticInvestigation(coolant, {});
  const urgent = advanceDiagnosticInvestigation("The red stop engine lamp just came on.", {}, completed);
  assert.equal(urgent.guidance.urgency, "IMMEDIATE");
});

test("keeps Volvo Buses and Mack GuardDog references scoped to the paired coolant report", () => {
  const pair = "P2560-00 // SPN 111 FMI 1";
  for (const [label, context] of [
    ["Volvo Buses remote diagnostics bulletin RD18-002", "Volvo bus with US17 emissions"],
    ["Mack GuardDog Connect bulletin GDC18-056", "Mack GuardDog Connect alert"],
  ]) {
    const guidance = getConsumerGuidance(`${context}. ${pair}.`);
    assert.match(guidance.title, /^P2560-00 \/\/ SPN 111 FMI 1 — Engine coolant level reported low$/);
    assert.equal(guidance.vehicleReferences?.[0]?.label, label);
    assert.match(guidance.nextChecks?.[0] ?? "", /fully cold/);
    assert.equal(guidance.showParts, undefined);
    assert.equal(getConsumerGuidance(`${context}. ${pair}. The engine is overheating.`).urgency, "IMMEDIATE");
  }
  for (const scan of [
    `Volvo truck with US17 emissions. ${pair}.`,
    `Volvo bus with US21 emissions. ${pair}.`,
    `Volvo bus with US17 or US20 emissions. ${pair}.`,
    `Mack truck ECM scan. ${pair}.`,
    `Maybe Mack GuardDog Connect. ${pair}.`,
    `Mack and Volvo GuardDog Connect. ${pair}.`,
    "Mack GuardDog Connect. P2560-01 // SPN 111 FMI 1.",
    "Mack GuardDog Connect. P2560-00 on an older report. SPN 111 FMI 1 on this report.",
    "Mack GuardDog Connect. SPN 111 FMI 1.",
  ]) assert.equal(getConsumerGuidance(scan).vehicleReferences, undefined, scan);

  const partial = advanceDiagnosticInvestigation("Volvo bus with SPN 111 FMI 1.", {});
  const resolved = advanceDiagnosticInvestigation(`The emissions label is US20. ${pair}.`, {}, partial);
  assert.match(resolved.guidance.vehicleReferences?.[0]?.label ?? "", /Volvo Buses/);
  assert.ok(omitPairedCoolantCodeFromLookup(pair));
  assert.ok(omitPairedCoolantCodeFromLookup("SPN 111 FMI 1 / p2560-00"));
  assert.ok(!omitPairedCoolantCodeFromLookup("P2560-00 on its own"));
  assert.ok(!omitPairedCoolantCodeFromLookup("P2560-00 / SPN 111 FMI 1.2"));
  assert.ok(!omitPairedCoolantCodeFromLookup(`${pair}. An older report shows P2560-01.`));
  assert.ok(!omitPairedCoolantCodeFromLookup(`${pair}. An older report shows P256001.`));
});

test("legacy faults preserve the identifier type and match only exact vehicle and module scope", () => {
  const mack = "Mack CHU, EPA2007 MP8, North American market";
  const prevost = "Prevost unit L-0909 with TPMS Lite";
  for (const fmi of [3, 5, 12]) {
    const scan = `mid: 128 / pid: 411 / fmi: ${fmi}`;
    const result = getConsumerGuidance(`${mack}. ${scan}.`);
    assert.equal(result.title, `${scan} — EGR differential pressure sensor signal fault`);
    assert.equal(result.vehicleReferences?.[0].label, "Mack field service bulletin 293-007");
    assert.equal(result.showParts, undefined);
  }
  const tire = getConsumerGuidance(`${prevost}. MID 188 SID 107 FMI 2.`);
  assert.equal(tire.vehicleReferences?.[0].label, "Prevost maintenance information MI20-07");
  assert.match(tire.nextChecks?.[0] ?? "", /accompanying TPMS fault/);
  for (const scan of [
    `${mack}. MID 128 PPID 411 FMI 3`,
    `${mack}. MID 128 SID 411 FMI 3`,
    `${mack}. MID 128 PID 411 FMI 1`,
    `${mack}. MID 130 PID 411 FMI 3`,
    `${mack}. MID 128 PID 411 FMI 3 / SID 411 FMI 3`,
    `${mack}. MID 128 from one entry and PID 411 FMI 3 from another`,
    `${mack}. MID 128 PID 411 FMI 3 and an SPN 411 FMI 3`,
    "Mack CHU EPA2010 MP8 North America. MID 128 PID 411 FMI 3",
    "Mack CHU EPA2007 MP8 Australian market. MID 128 PID 411 FMI 3",
    "Prevost unit L-9999 with TPMS Lite. MID 188 SID 107 FMI 2",
    `${prevost}. MID 188 PSID 107 FMI 2`,
  ]) assert.equal(getConsumerGuidance(scan).vehicleReferences, undefined, scan);
  assert.equal(getConsumerGuidance(`${mack}. MID 128 PID 411 FMI 3. Red stop engine lamp.`).urgency, "IMMEDIATE");
});

test("legacy context accepts a missing FMI, resets for a new entry, and distinguishes ordinary wording", () => {
  const partial = advanceDiagnosticInvestigation("Mack CHU EPA2007 MP8 North America. MID 128 PID 411.", {});
  assert.match(partial.guidance.title, /Complete the legacy fault entry/);
  const complete = advanceDiagnosticInvestigation("FMI 3", {}, partial);
  assert.match(complete.guidance.vehicleReferences?.[0]?.label ?? "", /293-007/);
  const replacement = advanceDiagnosticInvestigation("Prevost L-6516 TPMS Lite. MID 188 SID 107 FMI 2.", {}, partial);
  assert.equal(replacement.observations.length, 1);
  assert.match(replacement.guidance.vehicleReferences?.[0]?.label ?? "", /MI20-07/);
  assert.match(getConsumerGuidance("The rattle started in mid 2020.").question ?? "", /When do you notice/);
  assert.match(getConsumerGuidance("MID 128 PID 411 FMI 3.5").title, /Confirm one complete legacy/);
});

test("battery measurements use the stated units, location, and test condition", () => {
  const battery = "My flooded 12V battery.";
  const rest = getConsumerGuidance(`${battery} Measured 12,2 volts across the posts after it rested overnight.`);
  assert.equal(rest.title, "Check charge before judging battery health");
  assert.match(rest.detail, /12,2 volts/);
  const millivolts = getConsumerGuidance(`${battery} Measured 12200 mV at the battery posts with the engine off overnight.`);
  assert.equal(millivolts.title, rest.title);
  const healthyLooking = getConsumerGuidance(`${battery} Measured 12.6 V at the posts after it rested overnight.`);
  assert.match(healthyLooking.nextChecks?.[0] ?? "", /under load/);
  assert.equal(healthyLooking.showParts, undefined);

  const cranking = getConsumerGuidance(`${battery} At the battery posts I got 12.6 V at rest, 9.1 V while cranking.`);
  assert.match(cranking.detail, /12.6 V with the engine off, 9.1 V during cranking/);
  assert.match(cranking.nextChecks?.[0] ?? "", /voltage drop/);
  const charging = getConsumerGuidance("My battery reads 12.6 V at the posts while running.");
  assert.equal(charging.title, "Check charging under the vehicle’s test conditions");
  assert.match(charging.detail, /electrical load/);
});

test("battery measurements with conflicting, unrelated, or incomplete evidence avoid thresholds", () => {
  const prefix = "My 12V flooded battery.";
  for (const reading of [
    "Only the dashboard shows 12.1 V with the engine off.",
    "I read 12.1 V at the posts.",
    "I got -12.1 V across the posts while cranking.",
    "At the posts it was 12.1 V at rest and 12.9 V at rest.",
  ]) assert.equal(getConsumerGuidance(`${prefix} ${reading}`).title, "Confirm how the battery voltage was measured", reading);
  assert.equal(getConsumerGuidance(`${prefix} 12.1 V at the posts with the engine off right after charging.`).title, "Check the resting-voltage conditions");
  assert.equal(getConsumerGuidance("12V AGM battery. 12.1 V at the posts with the engine off overnight.").title, "Check the resting-voltage conditions");
  assert.doesNotMatch(getConsumerGuidance("My car needs a 12V flooded battery.").title, /voltage|charge/);
  assert.doesNotMatch(getConsumerGuidance("My EV traction battery reports 385 V.").title, /confirm how the battery voltage/);
  assert.doesNotMatch(getConsumerGuidance("My 24V battery bank reads 24.3 V at the posts.").title, /confirm how the battery voltage/i);
  assert.equal(getConsumerGuidance(`${prefix} There is smoke pouring from the battery. 12.1 V at the posts.`).urgency, "IMMEDIATE");

  const partial = advanceDiagnosticInvestigation("My flooded 12V battery reads 12.1 V.", {});
  const located = advanceDiagnosticInvestigation("At the battery posts with the engine off overnight.", {}, partial);
  assert.equal(located.guidance.title, "Check charge before judging battery health");
  const corrected = advanceDiagnosticInvestigation("Correction: 12.7 V at the posts with the engine off overnight.", {}, located);
  assert.equal(corrected.guidance.title, "Check how the battery performs under load");
  assert.match(corrected.guidance.detail, /12\.7 V/);
});

test("HVAC vent readings compare Celsius and Fahrenheit only under matching conditions", () => {
  const settings = "I measured both center vents in the same test at the same settings.";
  const mixed = getConsumerGuidance(`My A/C blows warm. Driver vent 8°C, passenger vent 59°F. ${settings}`);
  assert.equal(mixed.title, "Compare the center vent temperatures");
  assert.match(mixed.detail, /driver 8°C and passenger 59°F/);
  assert.match(mixed.detail, /passenger vent was warmer by about 7°C \(12.6°F\)/);
  assert.match(mixed.nextChecks?.[0] ?? "", /compare commanded and actual temperature-door movement/);
  assert.equal(mixed.showParts, undefined);

  const equal = getConsumerGuidance(`Left vent: 20,5 Celsius. Right vent: 68.9 Fahrenheit. ${settings}`);
  assert.match(equal.detail, /approximately equal/);
  assert.match(equal.nextChecks?.[0] ?? "", /overall performance/);
  const equalWithCoolingComplaint = getConsumerGuidance(`My A/C blows warm. Left vent: 20,5 Celsius. Right vent: 68.9 Fahrenheit. ${settings}`);
  assert.match(equalWithCoolingComplaint.nextChecks?.[0] ?? "", /if cabin cooling is still weak.*compare both front outlet temperatures/i);
  assert.match(equalWithCoolingComplaint.nextChecks?.[1] ?? "", /qualified technician/);
  assert.doesNotMatch(equalWithCoolingComplaint.nextChecks?.join(" ") ?? "", /temperature-door movement/);
  assert.equal(getConsumerGuidance("A/C driver center vent 8°C, passenger center vent 59°F. Different settings in the same test.").title,
    "Check the vent readings under matching conditions");
  assert.equal(getConsumerGuidance("A/C driver vent 8, passenger vent 59°F.").title, "Confirm the vent readings and units");
  assert.equal(getConsumerGuidance("A/C driver vent 800°C, passenger vent 59°F.").title, "Confirm the vent readings and units");
  assert.equal(getConsumerGuidance("A/C driver vent 8°C, passenger vent 59°F. Driver vent 12°C.").title, "Confirm one set of vent readings");
  assert.equal(getConsumerGuidance("A/C driver vent 8°C and right vent 59°F.").title, "Measure the matching front vent");
  assert.doesNotMatch(getConsumerGuidance("A/C driver set to 68°F and passenger set to 75°F.").title, /vent reading|vent temperature/);
  assert.equal(getConsumerGuidance(`A/C driver vent 8°C and passenger vent 59°F. ${settings} Smoke coming from the dashboard.`).urgency, "IMMEDIATE");
});

test("HVAC measurement follow-ups retain separate vent readings and use confirmed setup", () => {
  const initial = advanceDiagnosticInvestigation("My A/C blows warm and airflow is strong.", {});
  const oneSide = advanceDiagnosticInvestigation("Driver center vent measured 8°C.", {}, initial);
  assert.equal(oneSide.guidance.title, "Measure the matching front vent");
  const twoSides = advanceDiagnosticInvestigation("Passenger center vent measured 59°F.", {}, oneSide);
  assert.equal(twoSides.guidance.title, "Check the vent readings under matching conditions");
  const setup = advanceDiagnosticInvestigation("It was the same test with the same settings.", {}, twoSides);
  assert.match(setup.guidance.detail, /about 7°C \(12.6°F\)/);
  const conflict = advanceDiagnosticInvestigation("Driver center vent measured 9°C.", {}, setup);
  assert.equal(conflict.guidance.title, "Confirm one set of vent readings");
  const retest = advanceDiagnosticInvestigation(
    "I retested both center vents. Driver measured 10°C, passenger measured 59°F. Same test, same settings.", {}, conflict,
  );
  assert.match(retest.guidance.detail, /about 5°C \(9°F\)/);
});

test("ranks inspections using combinations of scan codes and observations", () => {
  const lean = getConsumerGuidance("P0171 and P0174, runs rough at idle");
  assert.match(lean.nextChecks?.[0] ?? "", /compare fuel trims at idle/);
  assert.match(lean.nextChecks?.[1] ?? "", /Both banks/);
  assert.doesNotMatch(getConsumerGuidance("P0171, runs rough at idle").nextChecks?.[0] ?? "", /Both banks/);
  const catalyst = getConsumerGuidance("P0420 and P0302");
  assert.match(catalyst.nextChecks?.[0] ?? "", /misfire alongside the catalyst code/);
  const overheating = getConsumerGuidance("P0171 and steam coming from under the hood");
  assert.equal(overheating.urgency, "IMMEDIATE");
  assert.equal(overheating.nextChecks, undefined);
});

test("surfaces model-specific bulletin links only within their scoped clues", () => {
  assert.match(getConsumerGuidance("2017 Honda Civic shows P0302").vehicleReferences?.[0]?.label ?? "", /19-033/);
  assert.deepEqual(getConsumerGuidance("2017 Honda Civic 2.0L shows P0302").vehicleReferences, []);
  assert.deepEqual(getConsumerGuidance("2020 Honda Civic shows P0302").vehicleReferences, []);
  const honda = { makeSlug: "honda", modelSlug: "civic", year: 2017 };
  assert.equal(getConsumerGuidance("What does P0172 mean?", undefined, honda).vehicleReferences?.length, 1);
  assert.deepEqual(getConsumerGuidance("2017 Ford Focus P0302", undefined, honda).vehicleReferences, []);
  assert.deepEqual(getConsumerGuidance("2017 Honda Civic and 2022 Ford Focus P0302", undefined, honda).vehicleReferences, []);
  assert.deepEqual(getConsumerGuidance("2017 Honda Civic P0302", undefined, { makeSlug: "ferrari" }).vehicleReferences, []);
  assert.deepEqual(getConsumerGuidance("2014 Toyota Prius Prime with P0302 at cold start").vehicleReferences, []);
  assert.deepEqual(getConsumerGuidance("2014 Toyota Prius with P0302 while cruising").vehicleReferences, []);
  assert.match(getConsumerGuidance("2014 Toyota Prius with P0302 after a cold start").vehicleReferences?.[0]?.label ?? "", /T-SB-0147-16/);
  assert.deepEqual(getConsumerGuidance("2018 GMC Canyon P0171").vehicleReferences?.map(({ label }) => label), ["GM bulletin 22-NA-171 — Canyon intake duct"]);
  assert.match(getConsumerGuidance("2018 GMC Canyon P0171 and P0174").vehicleReferences?.[0]?.label ?? "", /17-NA-391/);
});

test("distinguishes mismatched and missing OEM reference details", () => {
  const civic = "2017 Honda Civic 1.5L P0302";
  assert.deepEqual(getConsumerGuidance(civic).vehicleReferences?.[0]?.missingDetails, ["original market"]);
  assert.deepEqual(getConsumerGuidance(`${civic} U.S.-market`).vehicleReferences?.[0]?.missingDetails, []);
  assert.deepEqual(getConsumerGuidance(`${civic} Canadian-market`).vehicleReferences, []);
  assert.deepEqual(getConsumerGuidance(`${civic} U.S. market or Canadian market`).vehicleReferences, []);

  const canyon = "2018 GMC Canyon P0171 and P0174. Canadian market.";
  assert.deepEqual(getConsumerGuidance(canyon).vehicleReferences?.[0]?.missingDetails, ["engine code"]);
  assert.deepEqual(getConsumerGuidance(`${canyon} LGZ`).vehicleReferences?.[0]?.missingDetails, []);
  assert.deepEqual(getConsumerGuidance(`${canyon} engine code LWN`).vehicleReferences, []);

  const miata = "2016 Mazda Miata. U.S. market, soft-top manual, grinds into 2nd.";
  assert.deepEqual(getConsumerGuidance(miata).vehicleReferences?.[0]?.missingDetails, ["build date"]);
  assert.deepEqual(getConsumerGuidance(`${miata} Built 2016-02-31.`).vehicleReferences?.[0]?.missingDetails, ["build date"]);
  assert.deepEqual(getConsumerGuidance(`${miata} Built 2016-09-05.`).vehicleReferences?.[0]?.missingDetails, []);
  assert.deepEqual(getConsumerGuidance(`${miata} Built 2016-09-06.`).vehicleReferences, []);
  assert.deepEqual(getConsumerGuidance(miata.replace("manual", "automatic")).vehicleReferences, []);
});

test("uses the 2017 MX-5 VIN cutoff and keeps contradictory build dates out", () => {
  const miata = { makeSlug: "mazda", modelSlug: "mx-5", year: 2017 };
  const symptom = "U.S. market, soft-top manual, grinds into 2nd.";
  assert.deepEqual(getConsumerGuidance(symptom, undefined, miata).vehicleReferences?.[0]?.missingDetails, ["build date", "VIN range"]);
  assert.deepEqual(getConsumerGuidance(`${symptom} Built 2016-09-05`, undefined, miata).vehicleReferences?.[0]?.missingDetails, ["VIN range"]);
  const before = { ...miata, vin: "JM1NDAAA0H0121391" };
  assert.deepEqual(getConsumerGuidance(symptom, undefined, before).vehicleReferences?.[0]?.missingDetails, []);
  assert.deepEqual(getConsumerGuidance(`${symptom} Built 2016-09-06`, undefined, before).vehicleReferences, []);
  for (const vin of ["JM1NDAAA0H0121392", "JM1NDAAA0G0121391", "JM1NBAAA0H0121391"]) {
    assert.deepEqual(getConsumerGuidance(symptom, undefined, { ...miata, vin }).vehicleReferences, [], vin);
  }
});

test("checks separate inclusive CR-V VIN ranges and the exact scanner suffix", () => {
  const crv = { makeSlug: "honda", modelSlug: "cr-v", year: 2023 };
  const symptom = "U.S. market. Adaptive cruise cuts out. Driver Support System: B2A60-99.";
  assert.deepEqual(getConsumerGuidance(symptom, undefined, crv).vehicleReferences?.[0]?.missingDetails, ["VIN range"]);
  assert.deepEqual(getConsumerGuidance(symptom, undefined, { ...crv, vin: "invalid" }).vehicleReferences?.[0]?.missingDetails, ["VIN range"]);
  for (const vin of ["2HKRS3AA0P0000001", "2HKRS3AA0P0000754", "2HKRS3AA0P0300001", "5J6RS3AA0P0000008"]) {
    const guidance = getConsumerGuidance(symptom, undefined, { ...crv, vin });
    assert.deepEqual(guidance.vehicleReferences?.[0]?.missingDetails, [], vin);
    assert.match(guidance.vehicleReferences?.[0]?.label ?? "", /Honda bulletin 23-022/);
    assert.equal(guidance.showParts, undefined);
    assert.ok(!JSON.stringify(guidance).includes(vin));
  }
  for (const vin of ["2HKRS3AA0P0000755", "2HKRS3AA0P0300943", "5J6RS3AA0P0000007", "5J6RS9AA0P0000008", "2HKRS3AA0R0000001"]) {
    assert.deepEqual(getConsumerGuidance(symptom, undefined, { ...crv, vin }).vehicleReferences, [], vin);
  }
  for (const prompt of [symptom.replace("-99", "-96"), symptom.replace("-99", ""), symptom.replace("U.S.", "Canadian")]) {
    assert.deepEqual(getConsumerGuidance(prompt, undefined, { ...crv, vin: "2HKRS3AA0P0000001" }).vehicleReferences, [], prompt);
  }
});

test("uses the reporting module and exact scanner suffix before selecting Civic evidence", () => {
  const eps = "2024 Honda Civic. U.S. market. EPS: u3000:49.";
  const steering = getConsumerGuidance(eps);
  assert.equal(steering.title, "u3000:49 — Electric power steering");
  assert.equal(getConsumerGuidance(eps.replace(":49", ":49-2F")).title, "u3000:49-2F — Electric power steering");
  assert.match(steering.vehicleReferences?.[0]?.label ?? "", /24-006/);
  assert.match(steering.vehicleReferences?.[0]?.applicability ?? "", /12-volt battery under load/);
  const restraints = getConsumerGuidance("2021 Honda Civic. U.S. market. SRS reports U3000-49.");
  assert.match(restraints.title, /Airbag and restraint/);
  assert.match(restraints.vehicleReferences?.[0]?.href ?? "", /MC-10206988/);
  assert.equal(restraints.showParts, undefined);

  for (const text of [
    eps.replace("EPS:", "ABS:"), eps.replace("EPS:", "not from EPS:"), eps.replace("EPS:", ""),
    eps.replace(":49", ":50"), eps.replace(":49", ":4"), `${eps} SRS: U3000-49.`, `${eps} EPS: U3000-50.`,
    eps.replace("EPS:", "EPS: C1234, code"), eps.replace("EPS:", "").replace(":49", ":49 from EPS or SRS"),
  ]) {
    assert.deepEqual(getConsumerGuidance(text).vehicleReferences, [], text);
  }
  assert.match(getConsumerGuidance(eps.replace("EPS:", "")).question ?? "", /Which control module/);
  assert.match(getConsumerGuidance(eps.replace(":49", "")).question ?? "", /What suffix/);
  assert.match(getConsumerGuidance(eps.replace(":49", ":4")).title, /u3000:4 needs/);
  assert.match(getConsumerGuidance(eps.replace("EPS:", ""), "It came from the EPS").title, /Electric power steering/);
  assert.match(getConsumerGuidance(eps.replace("EPS:", ""), "EPS: U3000-49").title, /Electric power steering/);
  assert.equal(getConsumerGuidance(`${eps} I can't steer now.`).urgency, "IMMEDIATE");
});

test("finds scoped bulletins for long-tail symptoms before generic handling guidance", () => {
  const ascent = "2024 Subaru Ascent. U.S. market. It jerks while braking with the A/C on.";
  const guidance = getConsumerGuidance(ascent);
  assert.equal(guidance.title, "Check the vehicle-specific reference");
  assert.match(guidance.vehicleReferences?.[0]?.label ?? "", /16-151-24R/);
  assert.deepEqual(guidance.vehicleReferences?.[0]?.missingDetails, []);
  assert.match(guidance.nextChecks?.[0] ?? "", /whether the air conditioning was on/);
  assert.equal(getConsumerGuidance(ascent.replace("U.S. market.", "")).vehicleReferences?.[0]?.missingDetails[0], "original market");
  for (const report of [
    ascent.replace("2024", "2022"), ascent.replace("Subaru Ascent", "Subaru Forester"), ascent.replace("A/C on", "A/C off"),
    ascent.replace("A/C on", "A/C on. It also happens with the A/C off."),
    ascent.replace("U.S. market", "Canadian market"), ascent.replace("while braking", "while accelerating"),
    ascent.replace("It jerks while braking", "The brake pedal pulses and the car jerks while braking"),
  ]) assert.ok(!getConsumerGuidance(report).vehicleReferences?.some(({ label }) => label.includes("16-151-24R")), report);
  assert.equal(getConsumerGuidance(ascent, "My brake pedal went to the floor.").urgency, "IMMEDIATE");
  assert.ok(!getConsumerGuidance(ascent, undefined, { makeSlug: "mazda", modelSlug: "cx-90", year: 2024 }).vehicleReferences?.length);
});

test("applies the independent Mazda center-vent VIN cutoffs and asks for missing applicability", () => {
  const symptom = "U.S. market. My middle vents blow different temperatures. Left is warm; right is cold.";
  for (const [modelSlug, year, prefix, yearCode, last, buildCutoff] of [
    ["cx-90", 2024, "JM3KKDHC", "R", 161690, "2024-03-06"],
    ["cx-70", 2025, "JM3KJDHC", "S", 101620, "2024-03-02"],
  ] as const) {
    const selection = { makeSlug: "mazda", modelSlug, year };
    const matched = { ...selection, vin: `${prefix}0${yearCode}1${last}` };
    const after = { ...selection, vin: `${prefix}0${yearCode}1${last + 1}` };
    const accepted = getConsumerGuidance(symptom, undefined, matched);
    assert.match(accepted.vehicleReferences?.[0]?.label ?? "", /07-005\/24/);
    assert.deepEqual(accepted.vehicleReferences?.[0]?.missingDetails, []);
    assert.deepEqual(getConsumerGuidance(symptom, undefined, selection).vehicleReferences?.[0]?.missingDetails, ["build date", "VIN range"]);
    assert.ok(!getConsumerGuidance(symptom, undefined, after).vehicleReferences?.length);
    assert.ok(!getConsumerGuidance(`${symptom} Built ${buildCutoff}.`, undefined, matched).vehicleReferences?.length);
    assert.ok(!getConsumerGuidance(symptom.replace("middle", "rear"), undefined, matched).vehicleReferences?.length);
    assert.ok(!getConsumerGuidance("U.S. market. At the center vents, left was set to warm and right was set to cold.", undefined, matched).vehicleReferences?.length);
  }
});

test("uses the reviewed bulletin revision only in the indexed vehicle and symptom scope", () => {
  const pilot = getConsumerGuidance("2016 Honda Pilot, US market, reporting P0430");
  assert.deepEqual(pilot.vehicleReferences?.map(({ label, href, missingDetails }) => [label, href, missingDetails]), [["Honda bulletin 20-100 — 2016–17 Pilot P0430", "https://static.nhtsa.gov/odi/tsbs/2021/MC-10187006-0001.pdf", []]]);
  assert.match(pilot.vehicleReferences?.[0]?.applicability ?? "", /verify VIN eligibility/);
  assert.equal(pilot.showParts, undefined);
  assert.deepEqual(getConsumerGuidance("2018 Honda Pilot, US market, reporting P0430").vehicleReferences, []);
  assert.match(getConsumerGuidance("2017 Honda Ridgeline P0430").vehicleReferences?.[0]?.label ?? "", /20-100/);
  assert.match(getConsumerGuidance("2018 Honda Odyssey P0430").vehicleReferences?.[0]?.label ?? "", /20-100/);

  const prius = "2014 Toyota Prius P0302 under light acceleration. Market: US. Engine 2ZR-FXE.";
  assert.deepEqual(getConsumerGuidance(prius).vehicleReferences?.[0]?.missingDetails, ["EGR status during the misfire"]);
  const scoped = getConsumerGuidance(`${prius} EGR was active.`);
  assert.match(scoped.vehicleReferences?.[0]?.label ?? "", /T-SB-0116-15 Rev\. 1/);
  assert.deepEqual(scoped.vehicleReferences?.[0]?.missingDetails, []);
  assert.deepEqual(getConsumerGuidance(`${prius} EGR was closed.`).vehicleReferences, []);
  assert.deepEqual(getConsumerGuidance(prius.replace("2ZR-FXE", "2ZR-FE")).vehicleReferences, []);
});

test("applies the GM intake duct bulletin to the reported market and keeps the PCV bulletin distinct", () => {
  const colorado = "2019 Chevrolet Colorado LGZ P0171 and P0174.";
  assert.deepEqual(getConsumerGuidance(`${colorado} South Korean-market`).vehicleReferences?.map(({ label, missingDetails }) => [label, missingDetails]), [
    ["GM bulletin 22-NA-171 — Colorado intake duct", []],
  ]);
  assert.equal(getConsumerGuidance(`${colorado} Canadian market`).vehicleReferences?.length, 2);
  assert.deepEqual(getConsumerGuidance(`${colorado} Market: South Korea or Japan market`).vehicleReferences, []);
  assert.deepEqual(getConsumerGuidance(`${colorado} Market: North Korea`).vehicleReferences, []);
  assert.deepEqual(getConsumerGuidance("2022 Chevrolet Colorado. Korean market. LWN. Code P0171.").vehicleReferences, []);
  assert.equal(getConsumerGuidance("2022 Chevrolet Colorado. Korean market. LGZ. Code P0171.").showParts, undefined);
});

test("scopes Nissan and Subaru references to the indexed engines and production years", () => {
  const altima = "2017 Nissan Altima. U.S. market. VQ35DE. P0171.";
  assert.deepEqual(getConsumerGuidance(altima).vehicleReferences?.[0]?.missingDetails, []);
  assert.deepEqual(getConsumerGuidance(altima.replace("VQ35DE", "QR25DE")).vehicleReferences, []);
  assert.deepEqual(getConsumerGuidance(altima.replace("VQ35DE", "VQ35DD")).vehicleReferences, []);
  assert.deepEqual(getConsumerGuidance(altima.replace("VQ35DE", "2.5L")).vehicleReferences, []);
  const earlyAltima = { makeSlug: "nissan", modelSlug: "altima", year: 2018 };
  const code = "U.S. market. VQ35DE. P0174.";
  assert.deepEqual(getConsumerGuidance(code, undefined, earlyAltima).vehicleReferences?.[0]?.missingDetails, ["build date", "VIN range"]);
  assert.deepEqual(getConsumerGuidance(code, undefined, { ...earlyAltima, vin: "1N4BL3AP0J0294028" }).vehicleReferences?.[0]?.missingDetails, []);
  assert.deepEqual(getConsumerGuidance(code, undefined, { ...earlyAltima, vin: "1N4BL3AP0J0294029" }).vehicleReferences, []);

  const outback = "2022 Subaru Outback, U.S. market, 2.5L with P0141";
  assert.match(getConsumerGuidance(outback).vehicleReferences?.[0]?.href ?? "", /2025\/MC-11017437-0001/);
  assert.equal(getConsumerGuidance(outback).showParts, undefined);
  assert.deepEqual(getConsumerGuidance(outback.replace("2.5L", "2.4L")).vehicleReferences, []);
  assert.deepEqual(getConsumerGuidance(outback.replace("2022", "2019")).vehicleReferences, []);
  assert.deepEqual(getConsumerGuidance(outback.replace("2.5L", "")).vehicleReferences?.[0]?.missingDetails, ["engine size"]);
  assert.match(getConsumerGuidance("2023 Subaru Forester, U.S. market, with P0137").vehicleReferences?.[0]?.label ?? "", /09-115-24R/);
});

test("misfire follow-ups escalate flashing and withhold a parts suggestion from the code alone", () => {
  assert.match(getConsumerGuidance("P0302").question ?? "", /steady or flashing/);
  assert.equal(getConsumerGuidance("P0302", "It’s flashing").urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance("P0302 and the check engine light is not flashing").urgency, "UNDETERMINED");
  assert.equal(getConsumerGuidance("My check engine light is flashing").urgency, "IMMEDIATE");
  const part = getConsumerGuidance("P0302", "Should I buy a new coil?");
  assert.match(part.detail, /hold off on buying a part/);
  assert.equal(part.showParts, undefined);
});

test("understands owner wording, mechanic jargon, and bounded mechanical typos", () => {
  for (const prompt of [
    "2019 Subaru Outback. I hear a grinding sound when braking. The pedal feels normal.",
    "My breaks are grindng at low speed.",
    "There's a scraping noise when I hit the brakes.",
  ]) {
    const guidance = getConsumerGuidance(prompt);
    assert.match(guidance.nextChecks?.[0] ?? "", /pads, rotors, and hardware/, prompt);
    assert.equal(guidance.question, undefined);
  }
  for (const prompt of [
    "2016 Mazda MX-5 Miata manual. It grinds going into second when it's cold. The other gears feel normal.",
    "2016 Mazda Miata with a stick shift. The tranny is grindng into 2nd.",
  ]) {
    const guidance = getConsumerGuidance(prompt);
    assert.match(guidance.nextChecks?.[0] ?? "", /Avoid forcing the shift/);
    assert.match(guidance.vehicleReferences?.[0]?.applicability ?? "", /soft-top manual.*September 6, 2016/);
  }
  assert.deepEqual(getConsumerGuidance("2017 Mazda MX-5 RF grinds into second gear").vehicleReferences, []);
  assert.deepEqual(getConsumerGuidance("2020 Mazda MX-5 grinds into second gear").vehicleReferences, []);
  assert.match(getConsumerGuidance("2023 Tesla Model Y wont charge at home. The charge port light is red.").nextChecks?.[0] ?? "", /touchscreen/);
  assert.equal(getConsumerGuidance("My batt is flat overnight").question, undefined);
});

test("recognizes misspelled urgent symptoms and preserves negation and scan identifiers", () => {
  assert.equal(getConsumerGuidance("CEL is flahsing and I'm seeing P0302").urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance("CEL aint flashng and I'm seeing P0302").urgency, "UNDETERMINED");
  assert.equal(getConsumerGuidance("My brake pedal went to floor").urgency, "IMMEDIATE");
  const uncertain = getConsumerGuidance("My scan code says P03O2");
  assert.equal(uncertain.title, "Confirm the code on the scanner");
  assert.match(uncertain.question ?? "", /exact code and module/);
});

test("misfire follow-ups advance to a new code only when the report isolates a change", () => {
  const issue = "2017 Honda Civic 1.5L has P0302 and the check-engine light is steady";
  assert.equal(getConsumerGuidance(issue).pendingCheck, "MISFIRE_TEST_RESULTS");
  const moved = getConsumerGuidance(issue, "I swapped only the coil and the misfire moved. Now P0303.");
  assert.match(moved.title, /P0303.*cylinder 3/i);
  assert.match(moved.detail, /stronger suspect/);
  assert.equal(moved.showParts, undefined);
  assert.match(getConsumerGuidance(issue, "I swapped only the coil and the misfire moved. Now P0303. What should the shop check?").title, /P0303.*cylinder 3/i);
  const together = getConsumerGuidance(issue, "I swapped the coil and the spark plug. The misfire followed the coil and now shows P0303.");
  assert.match(together.nextChecks?.[0] ?? "", /both the coil and plug/);
  assert.match(getConsumerGuidance(issue, "I swapped the coil and the misfire did not move").nextChecks?.[0] ?? "", /fuel-delivery and compression/);
  assert.match(getConsumerGuidance(issue, "Compression was low on cylinder 2").detail, /cylinder sealing/);
  assert.equal(getConsumerGuidance(issue, "It started flashing now").urgency, "IMMEDIATE");
});

test("starts an owner's investigation from observations and uses volunteered codes", () => {
  for (const report of ["The check engine light came on", "My car runs rough", "My turbo hisses",
    "I hear a noise. No check engine light.", "My car shakes at idle and I don't have a scanner."]) {
    const reply = getConsumerGuidance(report);
    assert.doesNotMatch([reply.question, ...reply.nextChecks ?? []].join(" "), /\b(?:code|codes|scanner|scan tool)\b/i, report);
  }
  const rattle = getConsumerGuidance("The engine rattles for two seconds on cold starts. No check engine light.");
  assert.match(rattle.nextChecks!.join(" "), /inspect the engine cold/);
  assert.equal(rattle.question, undefined);
  const first = advanceDiagnosticInvestigation("My engine cranks but won't start. My scanner shows no codes.", {});
  const next = advanceDiagnosticInvestigation("It cranks at normal speed and I hear the pump.", {}, first);
  assert.equal(next.observations.length, 2);
  assert.equal(next.guidance.question, undefined);
  assert.match(next.guidance.nextChecks!.join(" "), /fuel delivery/);
  assert.match(getConsumerGuidance("P0302 with a rough idle").title, /P0302/);
  assert.equal(getConsumerGuidance("My brake pedal went to the floor. No codes.").urgency, "IMMEDIATE");
});
