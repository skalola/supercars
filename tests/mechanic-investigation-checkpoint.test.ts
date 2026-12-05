import assert from "node:assert/strict";
import test from "node:test";
import { INVESTIGATION_CHECKPOINT_KEY, makeInvestigationCheckpoint, readInvestigationCheckpoint, writeInvestigationCheckpoint } from "@/lib/mechanic-assistant/investigation-checkpoint";

function fixtureStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  } as Storage;
}

test("browser checkpoints keep bounded observations and omit common identifiers", () => {
  const storage = fixtureStorage();
  const checkpoint = makeInvestigationCheckpoint({ viewer: "fixture", vehicleScope: "model", observations: [
    "A/C blows warm. VIN ZFF00000000000001. Contact owner@example.test or 212-555-0101 or (415) 555-0100.", "Airflow is strong.",
  ] }, 1000)!;
  writeInvestigationCheckpoint(storage, checkpoint);
  assert.doesNotMatch(storage.getItem(INVESTIGATION_CHECKPOINT_KEY) ?? "", /ZFF00000000000001|owner@example.test|212-555-0101|415/);
  assert.deepEqual(readInvestigationCheckpoint(storage, 1001), checkpoint);
});

test("invalid, future, excessive, or expired saved investigations are discarded", () => {
  const storage = fixtureStorage();
  const input = { viewer: null, vehicleScope: "model", observations: ["Airflow is strong."] };
  const checkpoint = makeInvestigationCheckpoint(input, 1000)!;
  writeInvestigationCheckpoint(storage, checkpoint);
  assert.equal(readInvestigationCheckpoint(storage, 999), undefined);
  writeInvestigationCheckpoint(storage, checkpoint);
  assert.equal(readInvestigationCheckpoint(storage, 1000 + 24 * 3600 * 1000), undefined);
  for (const invalid of ["{", JSON.stringify({ ...checkpoint, profile: "admin" }), "x".repeat(16_001)]) {
    storage.setItem(INVESTIGATION_CHECKPOINT_KEY, invalid);
    assert.equal(readInvestigationCheckpoint(storage, 1001), undefined);
    assert.equal(storage.getItem(INVESTIGATION_CHECKPOINT_KEY), null);
  }
  assert.equal(makeInvestigationCheckpoint({ ...input, observations: Array(13).fill("A symptom") }), undefined);
});

test("the current checkpoint stores twelve bounded reports and still reads existing checkpoints", () => {
  const storage = fixtureStorage();
  const legacy = { version: 1, viewer: "fixture", vehicleScope: "model", savedAt: 1000, observations: ["The A/C blows warm."] };
  storage.setItem(INVESTIGATION_CHECKPOINT_KEY, JSON.stringify(legacy));
  assert.deepEqual(readInvestigationCheckpoint(storage, 1001), legacy);
  const current = makeInvestigationCheckpoint({ ...legacy, observations: Array(12).fill("A measurement.") }, 1000);
  assert.equal(current?.version, 2);
  assert.equal(current?.observations.length, 12);
});
