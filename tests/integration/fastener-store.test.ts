import { createHash, randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { PrismaClient } from "@prisma/client";
import { createDisposableFastenerStore } from "../../modules/mechanic-intelligence/infrastructure/knowledge/fastener-store";
import type { FastenerQuestion, SpecificationGrant } from "../../modules/mechanic-intelligence/domain/verified-fastener-specification";
import { importConfiguration, reviseConfiguration } from "../../scripts/vehicle-configuration/configuration.mjs";
import { getE2eEnvironment } from "../e2e/environment";

const sourceId = "synthetic-fastener-fixture";
const application = {
  makeId: "synthetic-make", modelId: "synthetic-model", years: { first: 2024, last: 2025 },
  componentId: "fixture-bracket", componentPosition: "left", fastenerId: "fixture-screw",
  installedPartId: "fixture-part", configuration: "FACTORY", fastenerCondition: "NEW",
} as const;
const question: FastenerQuestion = {
  vehicle: { revision: 1, makeId: application.makeId, modelId: application.modelId, year: 2025 },
  installed: {
    verified: true, vehicleRevision: 1, componentId: application.componentId,
    componentPosition: application.componentPosition, fastenerId: application.fastenerId,
    installedPartId: application.installedPartId, configuration: application.configuration,
    fastenerCondition: application.fastenerCondition,
  },
};
const fixture = (grants: SpecificationGrant[], revision = "r1", torque = 17) => {
  const claim = {
    id: "synthetic-row", applicability: application, tightening: {
      lubrication: "DRY", singleUse: true, sequence: ["left", "right"],
      stages: [{ kind: "TORQUE", value: torque, unit: "N·m" }],
    },
  };
  const document = Buffer.from([
    JSON.stringify({ format: "synthetic-fastener-jsonl/1", id: sourceId, revision }), JSON.stringify(claim),
  ].join("\n"));
  const registration = {
    source: { id: sourceId, revision, state: "PUBLISHED" as const, grants },
    documentSha256: createHash("sha256").update(document).digest("hex"), locator: "fixture://store",
  };
  return [registration, document, [{ id: claim.id, line: 2, claim, grants }]] as const;
};

test("stores verified synthetic revisions and isolates tenant and private customer reads in PostgreSQL", async () => {
  const { databaseUrl } = getE2eEnvironment();
  const writerDb = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  const readerDb = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  const writer = createDisposableFastenerStore(writerDb);
  const reader = createDisposableFastenerStore(readerDb);
  const tenantId = randomUUID();
  const otherId = randomUUID();
  const grant = { use: "PRIVATE_CUSTOMER", tenantId, customerId: "fixture-customer" } as const;
  const other = { use: "TENANT_AUTHORIZED", tenantId: otherId } as const;
  let initialized = false;
  try {
    await Promise.all([writer.initialize(), reader.initialize()]);
    initialized = true;
    const first = fixture([grant]);
    const concurrent = await Promise.all([writer.publish(tenantId, ...first), reader.publish(tenantId, ...first)]);
    assert.deepEqual(concurrent.map(receipt => receipt.status).sort(), ["ALREADY_PUBLISHED", "PUBLISHED"]);
    const vehicle = { id: randomUUID(), modelId: application.modelId, year: 2025 };
    const target = { componentId: application.componentId, slot: application.componentPosition, fastenerId: application.fastenerId };
    const journal = reviseConfiguration(importConfiguration({ vehicle, profile: undefined }), {
      expectedRevision: 1, change: {
        kind: "RECORD_INSTALLATION", id: "installed", slot: target.slot, componentTypeId: target.componentId,
        part: { catalogId: application.installedPartId }, evidenceId: "invoice", effectiveAt: "2025-07-01",
      },
    });
    const configuration = {
      journal, expectedRevision: 2, target,
      identity: { ...vehicle, vehicleId: vehicle.id, makeId: application.makeId, reviewed: true, evidenceId: "identity" },
      reviews: [{ ...target, vehicleRevision: 2, vehicleId: vehicle.id, installationId: "installed",
        installedPartId: application.installedPartId, configuration: application.configuration,
        fastenerCondition: application.fastenerCondition, reviewed: true, evidenceId: "inspection", installationEvidenceId: "invoice" }],
    };
    const configured = await reader.readConfigured(configuration, grant);
    assert.equal(configured.status, "VERIFIED");
    assert.deepEqual(configured.evidenceIds, ["identity", "invoice", "inspection"]);
    assert.equal((await reader.readConfigured({ ...configuration, expectedRevision: 1 }, grant)).status, "WITHHELD");
    assert.equal((await reader.readConfigured(configuration, other)).status, "NO_VERIFIED_SPECIFICATION");
    const stored = await reader.read(question, grant);
    assert.equal(stored.status, "VERIFIED");
    assert.equal(stored.evidence[0].revision, "r1");
    const firstRowBytes = first[1].toString().split("\n")[1];
    assert.equal(stored.evidence[0].evidenceSha256, createHash("sha256").update(firstRowBytes).digest("hex"));
    assert.equal((await reader.read(question, { ...grant, customerId: "other" })).status, "NO_VERIFIED_SPECIFICATION");
    assert.equal((await reader.read(question, { use: "TENANT_AUTHORIZED", tenantId })).status, "NO_VERIFIED_SPECIFICATION");
    assert.equal((await reader.read(question, other)).status, "NO_VERIFIED_SPECIFICATION");
    await assert.rejects(writer.publish(otherId, ...first), /current tenant/);
    assert.equal(await writer.withdraw(otherId, sourceId, "r1"), false);

    assert.deepEqual(await writer.publish(otherId, ...fixture([other], "r1", 21)), { status: "PUBLISHED", count: 1 });
    assert.deepEqual(await writer.publish(tenantId, ...first), { status: "ALREADY_PUBLISHED" });
    assert.deepEqual(await writer.publish(tenantId, ...fixture([grant], "r1", 18)), { status: "REVISION_CONFLICT" });
    assert.deepEqual(await writer.publish(tenantId, ...fixture([grant], "r2", 19)), { status: "REVISION_CONFLICT" });

    assert.equal(await writer.withdraw(tenantId, sourceId, "r1"), true);
    assert.equal((await reader.readConfigured(configuration, grant)).status, "NO_VERIFIED_SPECIFICATION");
    assert.equal(await writer.withdraw(tenantId, sourceId, "r1"), false);
    assert.equal((await reader.read(question, grant)).status, "NO_VERIFIED_SPECIFICATION");
    assert.equal((await reader.read(question, other)).status, "VERIFIED");
    assert.deepEqual(await writer.publish(tenantId, ...first), { status: "REVISION_CONFLICT" });

    const newer = fixture([grant], "r2", 19);
    const invalid = await writer.publish(tenantId, newer[0], Buffer.concat([newer[1], Buffer.from(" ")]), newer[2]);
    assert.equal(invalid.status, "QUARANTINED");
    assert.equal((await reader.read(question, grant)).status, "NO_VERIFIED_SPECIFICATION");

    assert.deepEqual(await writer.publish(tenantId, ...newer), { status: "PUBLISHED", count: 1 });
    const restored = await reader.read(question, grant);
    assert.equal(restored.status, "VERIFIED");
    assert.equal(restored.evidence[0].revision, "r2");
    assert.equal(restored.tightening.stages[0].value, 19);
    console.log(JSON.stringify({ database: "isolated loopback", initial: "r1", withdrawn: true,
      replacement: restored.evidence[0], tenantIsolation: true, privateCustomerIsolation: true }));
  } finally {
    try {
      if (initialized)
        await writerDb.$executeRaw`DELETE FROM isolated_fastener_revision WHERE tenant_id IN (${tenantId}, ${otherId})`;
    } finally {
      await Promise.all([writerDb.$disconnect(), readerDb.$disconnect()]);
    }
  }
});

test("refuses to initialize or read a database without the disposable database name", async () => {
  const { databaseUrl } = getE2eEnvironment();
  const maintenanceUrl = new URL(databaseUrl);
  maintenanceUrl.pathname = "/postgres";
  const db = new PrismaClient({ datasources: { db: { url: maintenanceUrl.toString() } } });
  try {
    const store = createDisposableFastenerStore(db);
    await assert.rejects(store.initialize(), /disposable loopback PostgreSQL/);
    await assert.rejects(store.read(question, { use: "TENANT_AUTHORIZED", tenantId: "fixture" }), /disposable loopback PostgreSQL/);
  } finally {
    await db.$disconnect();
  }
});
