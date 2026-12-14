import { expect, test } from "@playwright/test";
import { randomBytes, randomUUID } from "node:crypto";
import { hashEnterpriseApiSecret } from "../../lib/enterprise/api-credentials";
import { fixtureDatabase } from "./fixtures";

test("metered shop engineering returns both verified results of one bound circuit", async ({ request }) => {
  const db = fixtureDatabase();
  const organizationId = randomUUID();
  const keyId = randomBytes(12).toString("hex");
  const secret = randomBytes(24).toString("hex");
  const operation = "mechanic.engineering.review";
  const vehicle = { mode: "MODEL", make: "Ferrari", model: "F430", year: 2008 };
  const headers = { Authorization: `Bearer scd_test.${keyId}.${secret}` };
  const circuit = "The DC source applies 24 V between A and C. R1 is 3 ohms from A to B. R2 is 5 ohms from B to C. Calculate total current and voltage across R2.";
  try {
    await db.model.upsert({
      where: { makeId_slug: { makeId: "e2e-ferrari", slug: "f430" } },
      create: { id: "e2e-service-f430", makeId: "e2e-ferrari", name: "F430", slug: "f430" },
      update: {},
    });
    await db.enterpriseOrganization.create({
      data: { id: organizationId, slug: organizationId, name: "Professional qualification fixture", partnerType: "SERVICE_SHOP" },
    });
    const scope = { organizationId, operation, environment: "test" };
    await db.enterpriseEntitlement.create({ data: { ...scope, startsAt: new Date(0) } });
    await db.enterpriseQuotaPolicy.create({ data: { ...scope, windowSeconds: 3600, requestLimit: 2 } });
    await db.enterpriseApiCredential.create({ data: {
      organizationId, name: "Professional fixture key", keyId, secretHash: hashEnterpriseApiSecret(secret),
      environment: "test", status: "ACTIVE", scopes: ["mechanic:read"], manufacturerSlugs: ["ferrari"],
    } });
    const invoke = (inquiry: string) => request.post("/api/v1/intelligence/evaluate", {
      headers, data: { product: "MECHANIC", vehicle, input: { mode: "ENGINEERING_INQUIRY", inquiry } },
    });
    const complete = await invoke(circuit);
    expect(complete.status()).toBe(200);
    const answered = await complete.json();
    expect(answered).toMatchObject({ data: { providerRequests: 0, result: { disposition: "ANSWERED" } }, usage: { operation, remaining: 1, units: 1 } });
    expect(answered.data.result.answer).toContain("3 A");
    expect(answered.data.result.answer).toContain("15 V");
    const incomplete = await invoke(circuit.replace(" from B to C", ""));
    expect(incomplete.status()).toBe(200);
    expect(await incomplete.json()).toMatchObject({
      data: { providerRequests: 0, result: { disposition: "ABSTAIN", answer: null, explanation: expect.stringMatching(/both endpoints/i) } },
      usage: { operation, remaining: 0, units: 1 },
    });
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id: organizationId } });
    await db.$disconnect();
  }
});
