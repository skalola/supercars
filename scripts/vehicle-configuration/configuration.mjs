import assert from "node:assert/strict";

const text = value => typeof value === "string" && value.trim().length > 0;

function assertUnique(records, label) {
  const ids = records.map(record => record.id);
  assert.ok(ids.every(text), `Missing ${label} identity`);
  assert.equal(new Set(ids).size, ids.length, `Duplicate ${label} identity`);
}

function source(type, record) {
  return { type, id: record.id, observedAt: record.updatedAt ?? null };
}

function installation(row) {
  assert.ok(!row.part || row.part.id === row.partId, "Catalog identity does not match the installation");
  return {
    id: `install:${row.id}`,
    slot: null,
    part: {
      catalogId: row.partId ?? null,
      partNumber: row.part?.partNumber ?? null,
      oemPartNumber: row.part?.oemPartNumber ?? null,
      name: row.part?.name ?? row.customName ?? null,
      brand: row.part?.brand?.name ?? row.customBrandName ?? null,
    },
    componentTypeId: row.componentTypeId ?? null,
    effectiveAt: row.installedDate ?? null,
    evidence: [source("VEHICLE_INSTALLED_PART", row)],
    status: "REPORTED",
  };
}

/** Build revision one from a trusted, owner-scoped export of the existing records. */
export function importConfiguration({ vehicle, profile, installedParts = [], modifications = [], serviceRecords = [] }) {
  assert.ok(text(vehicle?.id) && text(vehicle.modelId) && Number.isInteger(vehicle.year), "Missing vehicle identity");
  for (const [label, rows] of Object.entries({ installedParts, modifications, serviceRecords })) {
    assertUnique(rows, label);
    assert.ok(rows.every(row => row.vehicleId === vehicle.id), `Cross-vehicle ${label}`);
  }
  assert.ok(!profile || profile.vehicleId === vehicle.id, "Cross-vehicle profile");
  const modificationsById = new Map(modifications.map(row => [row.id, row]));
  const linked = new Set(installedParts.map(row => row.legacyModificationId).filter(Boolean));
  const installed = installedParts.filter(row => row.installStatus === "INSTALLED").map(row => {
    const part = installation(row);
    const legacy = modificationsById.get(row.legacyModificationId);
    if (legacy) part.evidence.push(source("VEHICLE_MODIFICATION", legacy));
    return part;
  });
  for (const row of modifications.filter(record => !linked.has(record.id))) {
    installed.push({
      id: `modification:${row.id}`,
      slot: null,
      part: { catalogId: null, partNumber: null, oemPartNumber: null, name: row.name, brand: row.brand ?? null },
      componentTypeId: null,
      effectiveAt: row.installedDate ?? null,
      evidence: [source("VEHICLE_MODIFICATION", row)],
      status: "REPORTED",
    });
  }
  const factory = {
    status: "RECORDED_BASELINE",
    modelId: vehicle.modelId,
    year: vehicle.year,
    trim: vehicle.trim ?? null,
    engine: vehicle.engine ?? null,
    transmission: vehicle.transmission ?? null,
    drivetrain: vehicle.drivetrain ?? null,
    evidence: [source("VEHICLE", vehicle)],
  };
  const serviceHistory = serviceRecords.map(row => ({
    id: row.id, serviceDate: row.serviceDate, mileage: row.mileage ?? null, evidence: source("SERVICE_RECORD", row),
  }));
  return {
    version: 1,
    vehicleId: vehicle.id,
    factory,
    revisions: [{
      number: 1, action: { kind: "IMPORT" }, installed, serviceHistory,
      operatingConditions: profile ? { mileage: profile.currentMileage ?? null, evidence: source("VEHICLE_PROFILE", profile) } : null,
    }],
  };
}

/** Add an explicitly reviewed change as a new revision. The caller owns evidence authorization. */
export function reviseConfiguration(journal, { expectedRevision, change }) {
  assert.equal(journal.version, 1, "Unsupported configuration journal");
  const head = journal.revisions.at(-1);
  assert.equal(head?.number, expectedRevision, "Configuration revision changed");
  assert.ok(head && text(change?.evidenceId), "A review evidence reference is required");
  let installed = head.installed;
  let restoredFrom;
  if (change.kind === "ROLLBACK") {
    restoredFrom = journal.revisions.find(revision => revision.number === change.revision);
    assert.ok(restoredFrom && restoredFrom.number < head.number, "Rollback requires an earlier revision");
    installed = restoredFrom.installed;
  } else if (change.kind === "REMOVE") {
    assert.ok(installed.some(part => part.id === change.targetId), "Removed installation is not current");
    assert.ok(isEffectiveDate(change.effectiveAt), "Removal requires an effective date");
    installed = installed.filter(part => part.id !== change.targetId);
  } else if (change.kind === "DISPUTE") {
    assert.ok(installed.some(part => part.id === change.targetId), "Disputed installation is not current");
    installed = installed.map(part => part.id === change.targetId
      ? { ...part, status: "DISPUTED", evidence: [...part.evidence, { type: "DISPUTE_REVIEW", id: change.evidenceId }] }
      : part);
  } else {
    assert.ok(["REPLACE", "MODIFY", "RECORD_INSTALLATION"].includes(change.kind), "Unknown configuration change");
    const updatesInstallation = change.kind === "REPLACE" || change.kind === "MODIFY";
    const prior = updatesInstallation ? installed.find(part => part.id === change.targetId) : undefined;
    if (updatesInstallation) {
      assert.ok(prior, "Replacement needs an explicit current installation");
      assert.ok(currentConfiguration(journal).installed.find(part => part.id === prior.id).status !== "DISPUTED",
        "Resolve disputed evidence before replacement");
      assert.ok(!prior.slot || prior.slot === change.slot, "Replacement must use the same slot");
      assert.ok(!installed.some(part => part.id !== prior.id && part.slot === change.slot), "Replacement slot is disputed or occupied");
    }
    assert.ok(text(change.id) && text(change.slot) && isEffectiveDate(change.effectiveAt), "Missing reviewed installation identity, slot or effective date");
    assert.ok(!journal.revisions.some(revision => revision.installed.some(part => part.id === change.id)), "Installation identity has already been used");
    const { catalogId = null, partNumber = null, oemPartNumber = null, name = null, brand = null } = change.part ?? prior?.part ?? {};
    if (change.kind === "MODIFY") assert.ok(text(change.description), "Modification requires a description");
    assert.ok(text(catalogId) || (text(brand) && (text(partNumber) || text(oemPartNumber))), "Missing resolved part identity");
    installed = [
      ...installed.filter(part => part !== prior),
      {
        id: change.id, slot: change.slot, part: { catalogId, partNumber, oemPartNumber, name, brand },
        componentTypeId: change.componentTypeId ?? (prior?.componentTypeId ?? null) ?? null,
        effectiveAt: change.effectiveAt,
        status: "REVIEWED",
        unresolvedAttributes: unresolvedAttributes(change.unresolvedAttributes),
        ...(change.kind === "MODIFY" && { modification: change.description }),
        evidence: [{ type: "INSTALLATION_REVIEW", id: change.evidenceId }],
      },
    ];
  }
  const action = {
    kind: change.kind,
    evidenceId: change.evidenceId,
    ...(["REPLACE", "MODIFY", "REMOVE", "DISPUTE"].includes(change.kind) && { targetId: change.targetId }),
    ...(["REPLACE", "MODIFY", "RECORD_INSTALLATION"].includes(change.kind) && { installationId: change.id }),
    ...(change.effectiveAt && { effectiveAt: change.effectiveAt }),
    ...(restoredFrom && { restoredFrom: restoredFrom.number }),
  };
  return {
    ...journal,
    revisions: [...journal.revisions, {
      number: head.number + 1, action, installed,
      serviceHistory: head.serviceHistory,
      operatingConditions: restoredFrom ? restoredFrom.operatingConditions : head.operatingConditions,
    }],
  };
}

/** Installed state never inherits factory fields or resolves conflicts by recency. */
export function configurationAtRevision(journal, number) {
  const head = journal.revisions.find(revision => revision.number === number);
  assert.ok(head, "Configuration revision does not exist");
  const disputes = new Map();
  for (const { number: revision, action } of journal.revisions) {
    if (revision > number) break;
    if (action.kind === "DISPUTE") {
      const evidence = disputes.get(action.targetId) ?? [];
      evidence.push({ type: "DISPUTE_REVIEW", id: action.evidenceId });
      disputes.set(action.targetId, evidence);
    }
  }
  const slotCounts = new Map();
  for (const part of head.installed) {
    if (part.slot) slotCounts.set(part.slot, (slotCounts.get(part.slot) ?? 0) + 1);
  }
  return {
    vehicleId: journal.vehicleId,
    revision: head.number,
    factory: journal.factory,
    installed: head.installed.map(part => {
      const reviews = disputes.get(part.id) ?? [];
      const missingReviews = reviews.filter(review =>
        !part.evidence.some(entry => entry.type === review.type && entry.id === review.id));
      return {
        ...part,
        evidence: [...part.evidence, ...missingReviews],
        status: reviews.length || slotCounts.get(part.slot) > 1 ? "DISPUTED" : part.status,
      };
    }),
    serviceHistory: head.serviceHistory,
    operatingConditions: head.operatingConditions,
  };
}

export function currentConfiguration(journal) {
  return configurationAtRevision(journal, journal.revisions.at(-1)?.number);
}

function isEffectiveDate(value) {
  if (!text(value) || !/^\d{4}-\d{2}-\d{2}(?:T.*Z)?$/.test(value)) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value.slice(0, 10);
}

function unresolvedAttributes(values = []) {
  assert.ok(Array.isArray(values) && values.every(text), "Unresolved attributes must be named");
  return [...new Set(values)];
}
