import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PrismaClient } from "@prisma/client";
import { createDisposableBrakeFluidStore, verifyBrakeFluidStandard } from "../../modules/mechanic-intelligence/infrastructure/knowledge/brake-fluid-standard";
import { getE2eEnvironment } from "../e2e/environment";

test("verifies and reads the exact six federal grade requirements with tenant-bound withdrawal", async () => {
  const path = process.env.E2E_BRAKE_FLUID_GOVINFO_XML;
  assert.ok(path, "Supply the exact GovInfo XML edition via E2E_BRAKE_FLUID_GOVINFO_XML");
  const { databaseUrl } = getE2eEnvironment();
  const db = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  const document = readFileSync(path);
  const verified = verifyBrakeFluidStandard(document);
  const boiling = verified.filter(row => "celsius" in row);
  const viscosity = verified.filter(row => "bound" in row);
  assert.deepEqual(boiling.map(({ grade, metric, celsius, fahrenheit }) => [grade, metric, celsius, fahrenheit]), [
    ["DOT 3", "ERBP", 205, 401], ["DOT 4", "ERBP", 230, 446], ["DOT 5", "ERBP", 260, 500],
    ["DOT 3", "WET_ERBP", 140, 284], ["DOT 4", "WET_ERBP", 155, 311], ["DOT 5", "WET_ERBP", 180, 356],
  ]);
  assert.deepEqual(viscosity.map(row => [row.grade, row.bound, row.value, row.unit, row.temperatureCelsius, row.temperatureFahrenheit, row.clause, row.testMethod]), [
    ["DOT 3", "MINIMUM", 1.5, "mm²/s", 100, 212, "S5.1.3", "S6.3"],
    ["DOT 3", "MAXIMUM", 1500, "mm²/s", -40, -40, "S5.1.3(a)", "S6.3"],
    ["DOT 4", "MINIMUM", 1.5, "mm²/s", 100, 212, "S5.1.3", "S6.3"],
    ["DOT 4", "MAXIMUM", 1800, "mm²/s", -40, -40, "S5.1.3(b)", "S6.3"],
    ["DOT 5", "MINIMUM", 1.5, "mm²/s", 100, 212, "S5.1.3", "S6.3"],
    ["DOT 5", "MAXIMUM", 900, "mm²/s", -40, -40, "S5.1.3(c)", "S6.3"],
  ]);
  const tenant = { use: "TENANT_AUTHORIZED", tenantId: randomUUID() } as const;
  const other = { use: "TENANT_AUTHORIZED", tenantId: randomUUID() } as const;
  const store = createDisposableBrakeFluidStore(db);
  const target = { grade: "DOT 5", metric: "WET_ERBP" } as const;
  let initialized = false;
  try {
    await store.initialize();
    initialized = true;
    assert.equal(await store.read(target, tenant), null);
    const corrupted = Buffer.from(document.toString().replace("205 °C.", "206 °C."));
    assert.deepEqual(await store.publish(corrupted, tenant), { status: "QUARANTINED" });
    assert.equal(await store.read(target, tenant), null);
    assert.deepEqual(await store.publish(document, tenant), { status: "PUBLISHED", count: 12 });
    assert.deepEqual(await store.publish(document, tenant), { status: "ALREADY_PUBLISHED" });
    for (const requirement of verified) {
      const result = await store.read(requirement, tenant);
      assert.deepEqual(result && { ...result, source: undefined }, { ...requirement, source: undefined });
      assert.equal(result?.source.revision, "2025-10-01");
      assert.equal(result?.source.citation, "49 CFR § 571.116");
      assert.equal(result?.source.rights, "US-GOV-PUBLIC-DOMAIN");
    }
    const wet = await store.read(target, tenant);
    assert.equal(wet?.clause, "S5.1.2(c)");
    assert.equal(wet.testMethod, "S6.2");
    assert.match(wet.evidenceSha256, /^[a-f0-9]{64}$/);
    assert.equal(await store.read({ ...target, grade: "DOT 5.1" as never }, tenant), null);
    assert.equal(await store.read(target, { ...tenant, use: "PUBLIC_ASSISTANT" as never }), null);
    assert.equal(await store.read(target, other), null);
    assert.equal(await store.withdraw(wet.source.revision, other), false);
    await db.$executeRaw`
      INSERT INTO isolated_brake_fluid_standard (tenant_id, revision, document_sha256, requirements)
      VALUES (${other.tenantId}, ${wet.source.revision}, ${wet.source.documentSha256}, ${JSON.stringify(boiling)}::jsonb)
    `;
    const cold = { grade: "DOT 4", metric: "KINEMATIC_VISCOSITY_MAX" } as const;
    assert.equal(await store.read(cold, other), null);
    assert.equal((await store.read(target, other))?.celsius, 180);
    assert.deepEqual(await store.publish(document, other), { status: "PUBLISHED", count: 12 });
    assert.equal((await store.read(cold, other))?.value, 1800);
    assert.equal(await store.withdraw(wet.source.revision, tenant), true);
    assert.equal(await store.read(target, tenant), null);
    assert.equal(await store.read(cold, tenant), null);
    assert.equal((await store.read(target, other))?.celsius, 180);
    assert.deepEqual(await store.publish(document, tenant), { status: "REVISION_CONFLICT" });
    await db.$executeRaw`UPDATE isolated_brake_fluid_standard SET requirements =
      jsonb_set(requirements, '{7,value}', '1501'::jsonb) WHERE tenant_id = ${other.tenantId}`;
    assert.equal(await store.read(target, other), null);
    assert.equal(await store.read(cold, other), null);
    console.log(JSON.stringify({ assertions: verified.length, evidence: wet, withdrawn: true, tenantIsolated: true }));
  } finally {
    try {
      if (initialized)
        await db.$executeRaw`DELETE FROM isolated_brake_fluid_standard WHERE tenant_id IN (${tenant.tenantId}, ${other.tenantId})`;
    } finally { await db.$disconnect(); }
  }
});
