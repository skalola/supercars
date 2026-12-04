import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { VEHICLE_SYSTEM_KNOWLEDGE } from "@/modules/mechanic-intelligence/domain/vehicle-system-knowledge";
import { getSystemDiagnosticKnowledge } from "@/modules/mechanic-intelligence/domain/vehicle-system-relationships";

const systemPrompts: Record<string, string> = {
  "engine-combustion": "My car runs rough",
  "air-and-boost": "There is low boost",
  "fuel-delivery": "It stalls after refueling",
  cooling: "The temperature rises in traffic",
  lubrication: "I am losing oil",
  "exhaust-emissions": "There is an EVAP warning",
  diesel: "My DPF warning is on",
  "starting-charging": "The battery keeps dying",
  transmission: "The transmission slips",
  driveline: "There is a differential noise",
  brakes: "My ABS warning light is on",
  "steering-suspension": "My steering feels loose",
  "wheels-tires": "Low tire pressure warning",
  "electrical-electronics": "Several warning lights appeared together",
  hvac: "The A/C blows warm",
  restraints: "The airbag light stays on",
  adas: "Adaptive cruise is unavailable",
  "high-voltage": "My EV won’t charge",
  "body-interior": "I have wet carpet",
  lighting: "My headlights stopped working",
  maintenance: "The maintenance light is on",
};

test("component relationships reuse the system guide and carry source evidence without vehicle specifications", () => {
  const ids = ["engine-combustion", "lubrication", "cooling", "fuel-delivery", "starting-charging", "transmission", "driveline", "brakes",
    "steering-suspension", "exhaust-emissions", "hvac", "air-and-boost", "electrical-electronics", "high-voltage"];
  const entries = ids.map((id) => getSystemDiagnosticKnowledge(id)!);
  for (const entry of entries) {
    assert.equal(entry.component.systemId, entry.system.id);
    assert.equal(entry.failureMode.componentId, entry.component.id);
    assert.equal(entry.inspection.componentId, entry.component.id);
    assert.deepEqual(entry.component.specifications, []);
    assert.ok(entry.inspection.evidenceIds.every((source) => source.startsWith("https://")));
    assert.deepEqual(entry.inspection.steps, VEHICLE_SYSTEM_KNOWLEDGE.find(({ id }) => id === entry.system.id) ?
      [VEHICLE_SYSTEM_KNOWLEDGE.find(({ id }) => id === entry.system.id)!.nextCheck] : []);
  }
  const braking = getSystemDiagnosticKnowledge("high-voltage")?.relationships[0];
  assert.equal(braking?.targetComponentId, getSystemDiagnosticKnowledge("brakes")?.component.id);
  assert.equal(getSystemDiagnosticKnowledge("unknown"), undefined);
});

test("every foundation system routes a symptom to a sourced, system-specific check", () => {
  assert.deepEqual(Object.keys(systemPrompts).sort(), VEHICLE_SYSTEM_KNOWLEDGE.map(({ id }) => id).sort());
  for (const system of VEHICLE_SYSTEM_KNOWLEDGE) {
    const reply = getConsumerGuidance(systemPrompts[system.id]);
    assert.equal(reply.title, system.title, system.id);
    assert.deepEqual(reply.nextChecks, [system.nextCheck], system.id);
    assert.ok(reply.sources.every(({ href }) => href.startsWith("https://")), system.id);
    assert.equal(reply.showParts, undefined, system.id);
  }
});

test("answers a concept question and refines an inspection when the observation is already available", () => {
  const principle = getConsumerGuidance("How does a torque converter work?");
  assert.match(principle.title, /Transmission and clutch/);
  assert.match(principle.detail, /transmits torque/);
  assert.equal(principle.nextChecks, undefined);
  assert.match(getConsumerGuidance("How does a car engine work?").detail, /cylinder sealing/);
  assert.match(getConsumerGuidance("How does the cooling system work?").detail, /radiator/);
  const first = getConsumerGuidance("The A/C blows warm");
  assert.match(first.question ?? "", /airflow weak/);
  const followUp = getConsumerGuidance("The A/C blows warm", "Airflow is strong");
  assert.match(followUp.nextChecks?.[0] ?? "", /compare the vent temperature/);
  assert.equal(followUp.question, undefined);
});

test("new urgent conditions take priority over code interpretation and parts browsing", () => {
  const cases = [
    ["The engine oil pressure low warning appeared and I see P0302", /oil-pressure warning/],
    ["Exhaust fumes inside the cabin", /fresh air/],
    ["My EV was flooded", /high-voltage/],
  ] as const;
  for (const [observation, title] of cases) {
    const reply = getConsumerGuidance(observation);
    assert.equal(reply.urgency, "IMMEDIATE");
    assert.match(reply.title, title);
    assert.ok(reply.sources.length);
    assert.equal(reply.showParts, undefined);
  }
});

test("overnight drain follows reported test results without treating a failure as a part decision", () => {
  const issue = "My battery goes dead overnight after parking";
  assert.equal(getConsumerGuidance(issue).pendingCheck, "BATTERY_TESTS");
  assert.match(getConsumerGuidance(issue, "The battery passed its test").question ?? "", /charging-system test/);
  const passed = getConsumerGuidance(issue, "The battery passed and the alternator tested normal");
  assert.match(passed.nextChecks?.[0] ?? "", /after the modules go to sleep/);
  assert.equal(passed.pendingCheck, "BATTERY_TESTS");
  const failed = getConsumerGuidance(issue, "Battery passed but the alternator failed");
  assert.match(failed.nextChecks?.[0] ?? "", /verify the failed condition/);
  assert.equal(failed.showParts, undefined);
  const unknown = getConsumerGuidance(issue, "Battery has not passed and the alternator passed");
  assert.match(unknown.question ?? "", /battery test/);
});

test("vent results distinguish an uneven temperature from warm air on both sides", () => {
  const issue = "The A/C blows warm with strong airflow";
  assert.equal(getConsumerGuidance(issue).pendingCheck, "VENT_TEMPERATURES");
  assert.match(getConsumerGuidance(issue, "Only the passenger side is warm").nextChecks?.[0] ?? "", /temperature-door response/);
  assert.match(getConsumerGuidance(issue, "Both sides are equally warm").nextChecks?.[0] ?? "", /A\/C performance check/);
  assert.match(getConsumerGuidance(issue, "One side is warmer. Both sides are equally warm").question ?? "", /one side warmer/);
});

test("brake follow-ups use inspection findings and prioritize worsening stopping response", () => {
  const issue = "I hear a grinding sound when braking";
  assert.equal(getConsumerGuidance(issue).pendingCheck, "BRAKE_INSPECTION");
  assert.match(getConsumerGuidance(issue, "The brake pads are within spec").nextChecks?.[0] ?? "", /rotor surfaces, caliper hardware/);
  assert.match(getConsumerGuidance(issue, "The pads are worn out").nextChecks?.[0] ?? "", /wear limit/);
  assert.match(getConsumerGuidance("Car shakes when braking", "The brake pedal pulsates").nextChecks?.[0] ?? "", /rotor thickness variation and runout/);
  assert.equal(getConsumerGuidance(issue, "Now it takes longer to stop").urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance(issue, "The brake pedal feels normal").urgency, "UNDETERMINED");
});

test("cooling follows cold coolant level, fan observations, and temperature changes without guessing a failure", () => {
  const issue = "The temperature rises in traffic";
  assert.equal(getConsumerGuidance(issue).pendingCheck, "COOLING_OBSERVATION");
  assert.match(getConsumerGuidance(issue, "The cold reservoir is below MIN. The coolant level is low").nextChecks?.[0] ?? "", /system and cap for leaks/);
  assert.match(getConsumerGuidance(issue, "The gauge comes down once moving").nextChecks?.[0] ?? "", /airflow through the radiator/);
  assert.match(getConsumerGuidance(issue, "The radiator fan never came on").nextChecks?.[0] ?? "", /fan command, power supply/);
  assert.match(getConsumerGuidance(issue, "The temperature also rises at highway speed. Still gets hot on the highway.").nextChecks?.[0] ?? "", /coolant circulation/);
  assert.match(getConsumerGuidance(issue, "The coolant level is low. The coolant stays steady.").question ?? "", /falling or staying/);
  const urgent = getConsumerGuidance(issue, "Now it's in the red");
  assert.equal(urgent.urgency, "IMMEDIATE");
  assert.equal(urgent.showParts, undefined);
});

test("transmission follow-ups distinguish manual shift conditions, flare, and loss of drive", () => {
  const manual = "My manual transmission grinds going into second";
  const clutch = getConsumerGuidance(manual, "It shifts fine with the engine off, but grinds with the engine running");
  assert.match(clutch.nextChecks?.[0] ?? "", /clutch release/);
  assert.match(getConsumerGuidance(manual, "It is hard to shift with the engine off").nextChecks?.[0] ?? "", /linkage and selector/);
  const flare = getConsumerGuidance("My transmission slips", "The RPM rises without accelerating on the 2-3 shift");
  assert.match(flare.nextChecks?.[0] ?? "", /commanded gear with input and output speeds/);
  assert.equal(flare.showParts, undefined);
  assert.match(getConsumerGuidance("It takes a few seconds to go into Drive").nextChecks?.[0] ?? "", /range request, command, and actual engagement/);
  assert.equal(getConsumerGuidance(manual, "Now it won't engage any gear").urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance(manual, "It never lost drive").urgency, "UNDETERMINED");
  assert.equal(getConsumerGuidance(manual, "No dash warning says do not drive").urgency, "UNDETERMINED");
});

test("diesel follow-up distinguishes a filter service warning from DEF and handles a stop alert first", () => {
  const issue = "My diesel has a DPF warning and reduced power";
  assert.equal(getConsumerGuidance(issue).pendingCheck, "DIESEL_WARNING");
  const filter = getConsumerGuidance(issue, "The display says Exhaust Over Limit Service Now");
  assert.match(filter.nextChecks?.[0] ?? "", /soot-load reading/);
  const def = getConsumerGuidance(issue, "DEF system fault. The tank is full and it won't restart in 50 miles.");
  assert.match(def.nextChecks?.[0] ?? "", /DEF and SCR system/);
  assert.match(getConsumerGuidance("My AdBlue is low. No restart countdown.").nextChecks?.[0] ?? "", /approved fluid/);
  assert.match(getConsumerGuidance("The DEF level is low. No DEF system fault.").nextChecks?.[0] ?? "", /approved fluid/);
  assert.match(getConsumerGuidance("P203F").title, /fluid level reported low/);
  assert.match(getConsumerGuidance("P207F").title, /fluid quality performance/);
  const stop = getConsumerGuidance(issue, "Exhaust System Over-heated Stop Safely NOW");
  assert.equal(stop.urgency, "IMMEDIATE");
  assert.match(stop.title, /overheated exhaust warning/);
  assert.equal(stop.showParts, undefined);
});

test("EV follow-up keeps AC and DC results separate and lets stop warnings take priority", () => {
  const issue = "2023 Tesla Model Y won’t charge at home. The charge port light is red.";
  assert.equal(getConsumerGuidance(issue).pendingCheck, "EV_CHARGING_RESULT");
  const elsewhere = getConsumerGuidance(issue, "It charged at another station");
  assert.match(elsewhere.question ?? "", /both AC, both DC/);
  const sameMode = getConsumerGuidance(issue, "It charged at another station. Both were AC. No propulsion warning.");
  assert.match(sameMode.nextChecks?.[0] ?? "", /station operator or installer/);
  assert.equal(sameMode.question, undefined);
  assert.match(getConsumerGuidance(issue, "AC charging fails, but DC fast charging works").nextChecks?.[0] ?? "", /AC charging path/);
  assert.match(getConsumerGuidance(issue, "It fails at two known-working chargers").nextChecks?.[0] ?? "", /vehicle-side charging path/);
  assert.equal(getConsumerGuidance(issue, "The dash says Stop vehicle and check power supply").urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance(issue, "No dash warning says stop vehicle and check power supply").urgency, "UNDETERMINED");
  assert.equal(getConsumerGuidance(issue, "No dash warning before, but now it says stop vehicle and check power supply").urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance(issue, "EV battery overheated. Stop vehicle").urgency, "IMMEDIATE");
});
