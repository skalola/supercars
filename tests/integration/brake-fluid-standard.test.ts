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
  assert.deepEqual(verified.map(({ grade, metric, celsius, fahrenheit }) => [grade, metric, celsius, fahrenheit]), [
    ["DOT 3", "ERBP", 205, 401], ["DOT 4", "ERBP", 230, 446], ["DOT 5", "ERBP", 260, 500],
    ["DOT 3", "WET_ERBP", 140, 284], ["DOT 4", "WET_ERBP", 155, 311], ["DOT 5", "WET_ERBP", 180, 356],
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
    assert.deepEqual(await store.publish(document, tenant), { status: "PUBLISHED", count: 6 });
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
    assert.deepEqual(await store.publish(document, other), { status: "PUBLISHED", count: 6 });
    assert.equal(await store.withdraw(wet.source.revision, tenant), true);
    assert.equal(await store.read(target, tenant), null);
    assert.equal((await store.read(target, other))?.celsius, 180);
    assert.deepEqual(await store.publish(document, tenant), { status: "REVISION_CONFLICT" });
    await db.$executeRaw`UPDATE isolated_brake_fluid_standard SET requirements =
      jsonb_set(requirements, '{5,celsius}', '181'::jsonb) WHERE tenant_id = ${other.tenantId}`;
    assert.equal(await store.read(target, other), null);
    console.log(JSON.stringify({ assertions: verified.length, evidence: wet, withdrawn: true, tenantIsolated: true }));
  } finally {
    try {
      if (initialized)
        await db.$executeRaw`DELETE FROM isolated_brake_fluid_standard WHERE tenant_id IN (${tenant.tenantId}, ${other.tenantId})`;
    } finally { await db.$disconnect(); }
  }
});
