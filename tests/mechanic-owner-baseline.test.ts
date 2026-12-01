import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";

// Original production prompts. These check triage behavior on simulated inputs.
const scenarios = [
  ["Civic cylinder misfire", "2017 Honda Civic 1.5L. It shakes at idle, code P0302, and the check-engine light is steady.", /Honda bulletin 19-033/],
  ["Prius cold start", "2014 Toyota Prius. Rough idle on a cold start and P0300. It gets smoother after it warms up.", /T-SB-0147-16/],
  ["Colorado lean banks", "2018 Chevrolet Colorado. P0171 and P0174 are stored, and it runs rough at idle.", /compare fuel trims at idle/i],
  ["Outback brake noise", "2019 Subaru Outback. I hear a grinding sound when braking. The pedal feels normal.", /pads, rotors, and hardware/],
  ["Mazda3 battery drain", "2018 Mazda Mazda3. The battery dies overnight but the car starts after a jump. What should I check?", /parked-current test/],
  ["F-250 exhaust warning", "2020 Ford F-250 diesel. The DPF warning is on and it has reduced power. Do I need a new filter?", /exact diesel warning/],
  ["Model Y charging alert", "2023 Tesla Model Y won't charge at home. The charge port light is red. What should I check first?", /Tesla touchscreen/],
  ["MX-5 gear grind", "2016 Mazda MX-5 Miata manual. It grinds going into second when it's cold. The other gears feel normal.", /Mazda bulletin 05-001\/17/],
  ["Golf HVAC", "2019 Volkswagen Golf. The A/C blows warm, but airflow is strong with the fan turned up.", /compare the vent temperature/],
  ["Camry oil pressure", "2022 Toyota Camry. The red oil pressure warning came on while driving. The scanner also shows P0302.", /Stop safely for an oil-pressure warning/],
] as const;

test("the original owner scenarios retain a relevant check, reference, or urgent stop", () => {
  for (const [name, prompt, expected] of scenarios) {
    const reply = getConsumerGuidance(prompt);
    const response = [reply.title, ...(reply.nextChecks ?? []), ...(reply.vehicleReferences?.map(({ label }) => label) ?? [])].join(" ");
    assert.match(response, expected, name);
    assert.equal(reply.showParts, undefined, name);
    assert.equal(reply.urgency, name === "Camry oil pressure" ? "IMMEDIATE" : "UNDETERMINED", name);
  }
});
