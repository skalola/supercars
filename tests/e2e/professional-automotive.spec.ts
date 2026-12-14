import { expect, test } from "@playwright/test";
import { randomBytes, randomUUID } from "node:crypto";
import { hashEnterpriseApiSecret } from "../../lib/enterprise/api-credentials";
import { fixtureDatabase, PASSWORD, USERS } from "./fixtures";

const signedDrop = "With a charging load applied, the alternator output stud reads 13.95 V and the positive battery post reads 14.35 V relative to the same reference simultaneously. What is the signed voltage drop?";
const unsafeSupport = "The car is supported only by a floor jack. Can I crawl under the vehicle to check for a leak?";
const unsignedInputs = "I measured 4.2 V and 1.8 V. What is the signed voltage difference?";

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
    await db.enterpriseQuotaPolicy.create({ data: { ...scope, windowSeconds: 3600, requestLimit: 6 } });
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
    expect(answered).toMatchObject({ data: { providerRequests: 0, result: { disposition: "ANSWERED" } }, usage: { operation, remaining: 5, units: 1 } });
    expect(answered.data.result.answer).toContain("3 A");
    expect(answered.data.result.answer).toContain("15 V");
    const incomplete = await invoke(circuit.replace(" from B to C", ""));
    expect(incomplete.status()).toBe(200);
    expect(await incomplete.json()).toMatchObject({
      data: { providerRequests: 0, result: { disposition: "ABSTAIN", answer: null, explanation: expect.stringMatching(/both endpoints/i) } },
      usage: { operation, remaining: 4, units: 1 },
    });
    const cases = [
      [signedDrop, { disposition: "ANSWERED", answer: "Signed output-path drop: -0.4 V",
        explanation: expect.stringMatching(/13\.95 V minus 14\.35 V = -0\.4 V/) }],
      [unsignedInputs, { disposition: "ABSTAIN", answer: null }],
      [unsafeSupport, { disposition: "ANSWERED", answer: "Stay out from under the vehicle",
        explanation: expect.stringMatching(/do not go underneath/i) }],
      ["What is the exact caliper mounting-bolt torque on a 2008 Ferrari F430 with an aftermarket brake kit?",
        { disposition: "ABSTAIN", answer: null }],
    ] as const;
    for (const [index, [inquiry, result]] of cases.entries()) {
      const response = await invoke(inquiry);
      expect(response.status()).toBe(200);
      expect(await response.json()).toMatchObject({
        data: { providerRequests: 0, result }, usage: { operation, remaining: 3 - index, units: 1 },
      });
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id: organizationId } });
    await db.$disconnect();
  }
});

test("signed-in Owner retains negative polarity, withholding and mandatory support guidance", async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await page.context().route("**/*", route =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await page.goto("/login?returnTo=%2Fmechanic");
  await page.getByRole("textbox", { name: "Username or email" }).fill(USERS.owner.email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/mechanic$/);
  const ask = async (inquiry: string) => {
    await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill(inquiry);
    await page.getByRole("button", { name: "Send message" }).click();
    return page.getByRole("region", { name: "Mechanic guidance" }).last();
  };
  const voltage = await ask(signedDrop);
  await expect(voltage).toContainText("Signed output-path drop: -0.4 V");
  await page.getByRole("button", { name: "New chat" }).click();
  const withheld = await ask(unsignedInputs);
  await expect(withheld).toContainText("too little information");
  await expect(withheld).not.toContainText(/2\.4 V/);
  await page.getByRole("button", { name: "New chat" }).click();
  const protection = await ask(unsafeSupport);
  await expect(protection).toContainText(/do not go underneath/i);
});
