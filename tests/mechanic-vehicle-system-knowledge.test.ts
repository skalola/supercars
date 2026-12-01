import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { VEHICLE_SYSTEM_KNOWLEDGE } from "@/modules/mechanic-intelligence/domain/vehicle-system-knowledge";

const systemPrompts: Record<string, string> = {
  "engine-combustion": "My car runs rough",
  "air-and-boost": "There is low boost",
  "fuel-delivery": "It stalls after refueling",
  cooling: "The temperature rises in traffic",
  lubrication: "I am losing oil",
  "exhaust-emissions": "The exhaust rattles",
  diesel: "My DPF warning is on",
  "starting-charging": "The battery keeps dying",
  transmission: "The transmission slips",
  driveline: "Clicking when I turn",
  brakes: "My ABS warning light is on",
  "steering-suspension": "Clunking over bumps",
  "wheels-tires": "My tire keeps losing air",
  "electrical-electronics": "The fuse keeps blowing",
  hvac: "The A/C blows warm",
  restraints: "The airbag light stays on",
  adas: "Adaptive cruise is unavailable",
  "high-voltage": "My EV won’t charge",
  "body-interior": "I have wet carpet",
  lighting: "My headlights stopped working",
  maintenance: "The maintenance light is on",
};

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
