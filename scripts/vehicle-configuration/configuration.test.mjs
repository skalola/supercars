import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { configurationAtRevision, currentConfiguration, importConfiguration, reviseConfiguration } from "./configuration.mjs";

const records = {
  vehicle: { id: "car", modelId: "coupe", year: 2018, engine: "factory-engine" },
  installedParts: [
    {
      id: "original", vehicleId: "car", partId: "old", legacyModificationId: "legacy",
      installStatus: "INSTALLED", part: { id: "old", name: "Recorded engine", partNumber: "OLD" },
    },
    { id: "removed", vehicleId: "car", legacyModificationId: "removed-note", installStatus: "REMOVED" },
  ],
  modifications: [
    { id: "legacy", vehicleId: "car", name: "Duplicate linked note" },
    { id: "removed-note", vehicleId: "car", name: "Removed part note" },
    { id: "unlinked", vehicleId: "car", name: "Owner-described suspension" },
  ],
  serviceRecords: [
    { id: "service", vehicleId: "car", serviceDate: "2026-10-10", mileage: 15000 },
  ],
};
const replacement = {
  kind: "REPLACE", evidenceId: "shop-review", targetId: "install:original",
  id: "installed:new", slot: "powertrain.engine", effectiveAt: "2026-11-01",
  part: { brand: "Installation supplier", partNumber: "SWAP-1" },
};
function revise(journal, change, expectedRevision = journal.revisions.at(-1).number) {
  return reviseConfiguration(journal, { expectedRevision, change });
}

test("imports separate factory, installed and service evidence without reading a legacy note twice", () => {
  const view = currentConfiguration(importConfiguration(records));
  assert.equal(view.factory.engine, "factory-engine");
  assert.deepEqual(view.installed.map(row => row.id), ["install:original", "modification:unlinked"]);
  assert.equal(view.installed[0].status, "REPORTED");
  assert.equal(view.installed[0].slot, null);
  assert.equal(view.installed[0].evidence.length, 2);
  assert.equal(view.serviceHistory[0].mileage, 15000);
  assert.equal(view.operatingConditions, null);
});

test("replacement requires an explicit target and preserves factory state and prior installation", () => {
  const original = importConfiguration(records);
  const next = revise(original, replacement);
  const view = currentConfiguration(next);
  assert.equal(view.factory.engine, "factory-engine");
  assert.deepEqual(view.installed.map(row => row.id), ["modification:unlinked", "installed:new"]);
  assert.equal(view.installed[1].part.partNumber, "SWAP-1");
  assert.equal(view.installed[1].status, "REVIEWED");
  assert.equal(currentConfiguration(original).installed[0].id, "install:original");
  assert.throws(() => revise(original, { ...replacement, targetId: "wrong" }), /explicit/);
});

test("competing reports for the same slot are disputed and cannot be replaced implicitly", () => {
  const a = revise(importConfiguration(records), replacement);
  const b = revise(a, {
    ...replacement, kind: "RECORD_INSTALLATION", targetId: undefined, id: "alternate",
    part: { brand: "Other brand", partNumber: "CONFLICT" },
  });
  assert.deepEqual(currentConfiguration(b).installed.filter(row => row.slot).map(row => row.status), ["DISPUTED", "DISPUTED"]);
  assert.throws(() => revise(b, { ...replacement, targetId: "installed:new", id: "third" }), /disputed/);
});

test("rollback appends a new revision and does not erase a later evidence dispute", () => {
  const a = importConfiguration(records);
  const b = revise(a, replacement);
  const c = revise(b, { kind: "DISPUTE", targetId: "installed:new", evidenceId: "review-correction" });
  const d = revise(c, { kind: "ROLLBACK", revision: 1, evidenceId: "rollback-review" });
  assert.deepEqual(currentConfiguration(d).installed, currentConfiguration(a).installed);
  assert.equal(d.revisions.length, 4);
  assert.equal(d.revisions[3].action.restoredFrom, 1);
  const e = revise(d, { kind: "ROLLBACK", revision: 2, evidenceId: "second-rollback-review" });
  const returned = currentConfiguration(e).installed.find(row => row.id === "installed:new");
  assert.equal(returned.status, "DISPUTED");
  assert.equal(returned.evidence.at(-1).id, "review-correction");
  assert.throws(() => revise(d, { kind: "ROLLBACK", revision: 1, evidenceId: "stale-review" }, 3), /changed/);
});

test("rejects cross-vehicle source records and catalog identity mismatches", () => {
  assert.throws(() => importConfiguration({ ...records, serviceRecords: [{ id: "other-service", vehicleId: "other" }] }), /Cross-vehicle/);
  assert.throws(() => importConfiguration({
    ...records, installedParts: [{ ...records.installedParts[0], part: { id: "other-part" } }],
  }), /does not match/);
});

test("offline command persists revisions and refuses to overwrite an earlier journal", t => {
  const directory = mkdtempSync(join(tmpdir(), "vehicle-configuration-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = name => join(directory, name);
  const script = fileURLToPath(new URL("./run.mjs", import.meta.url));
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });

  writeFileSync(path("records.json"), JSON.stringify(records));
  assert.equal(run("import", path("records.json"), path("v1.json")).status, 0);
  const original = readFileSync(path("v1.json"), "utf8");
  writeFileSync(path("change.json"), JSON.stringify({ expectedRevision: 1, change: replacement }));
  assert.equal(run("revise", path("v1.json"), path("v2.json"), path("change.json")).status, 0);
  assert.notEqual(run("revise", path("v1.json"), path("v1.json"), path("change.json")).status, 0);
  assert.equal(readFileSync(path("v1.json"), "utf8"), original);
  const result = run("show", path("v2.json"));
  assert.equal(result.status, 0);
  assert.equal(JSON.parse(result.stdout).revision, 2);
});

test("profile mileage, modification and removal retain distinct historical views", () => {
  const imported = importConfiguration({ ...records, profile: { id: "profile", vehicleId: "car", currentMileage: 16820 } });
  const replaced = revise(imported, replacement);
  const modified = revise(replaced, {
    kind: "MODIFY", id: "installed:adjusted", targetId: "installed:new", slot: "powertrain.engine",
    description: "Reviewed configuration adjustment", effectiveAt: "2026-11-02", evidenceId: "adjustment",
    unresolvedAttributes: ["connector revision"],
  });
  const removed = revise(modified, { kind: "REMOVE", targetId: "installed:adjusted", effectiveAt: "2026-11-03", evidenceId: "removal" });
  assert.equal(configurationAtRevision(removed, 1).operatingConditions.mileage, 16820);
  const originalPart = configurationAtRevision(removed, 2).installed.find(part => part.slot === "powertrain.engine");
  assert.equal(originalPart.id, "installed:new");
  const adjusted = configurationAtRevision(removed, 3).installed.find(part => part.slot === "powertrain.engine");
  assert.deepEqual(adjusted.unresolvedAttributes, ["connector revision"]);
  assert.equal(adjusted.part.partNumber, "SWAP-1");
  assert.equal(currentConfiguration(removed).installed.some(part => part.slot === "powertrain.engine"), false);
  assert.equal(removed.revisions.at(-1).action.effectiveAt, "2026-11-03");
  assert.throws(() => configurationAtRevision(removed, 20), /does not exist/);
  assert.throws(() => revise(modified, { kind: "REMOVE", targetId: adjusted.id, effectiveAt: "2026-02-30", evidenceId: "bad-date" }), /effective date/);
});
