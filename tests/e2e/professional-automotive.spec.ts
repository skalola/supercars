import { expect, test } from "@playwright/test";
import { randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { hashEnterpriseApiSecret } from "../../lib/enterprise/api-credentials";
import { createDisposableBrakeFluidStore } from "../../modules/mechanic-intelligence/infrastructure/knowledge/brake-fluid-standard";
import { fixtureDatabase, PASSWORD, USERS } from "./fixtures";

const signedDrop = "With a charging load applied, the alternator output stud reads 13.95 V and the positive battery post reads 14.35 V relative to the same reference simultaneously. What is the signed voltage drop?";
const unsafeSupport = "The car is supported only by a floor jack. Can I crawl under the vehicle to check for a leak?";
const unsignedInputs = "I measured 4.2 V and 1.8 V. What is the signed voltage difference?";

const asynchronousReadings = "The panel voltage was recorded with the blower switched off. Later the motor terminal voltage was measured under load. Can I subtract these readings to localize a voltage drop?";
const obscured = "Residue collected under the housing. The upstream seals were out of view throughout the inspection. Can we establish the source?";
const mixedTapUnits = "Common-reference static taps directly bracket a flow restrictor and were read simultaneously during steady flow. The downstream pressure measured 750 Pa. Upstream pressure: 1.1 kPa. What is the pressure difference across this section?";
const orderedChanges = "A slide buzzed. They aligned the rail and cycled it again. The buzz disappeared. Later the guide was lubricated. Which action caused the improvement?";
const joint = "A signal dropout was present. The sensor and lead were moved together from channel 1 to channel 2. The dropout followed them. What does this establish?";
const operation = "mechanic.engineering.review";
const vehicle = { mode: "MODEL", make: "Ferrari", model: "F430", year: 2008 };

async function shopCredential(db: ReturnType<typeof fixtureDatabase>, organizationId: string, requestLimit: number) {
  const keyId = randomBytes(12).toString("hex");
  const secret = randomBytes(24).toString("hex");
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
  await db.enterpriseQuotaPolicy.create({ data: { ...scope, windowSeconds: 3600, requestLimit } });
  await db.enterpriseApiCredential.create({ data: {
    organizationId, name: "Professional fixture key", keyId, secretHash: hashEnterpriseApiSecret(secret),
    environment: "test", status: "ACTIVE", scopes: ["mechanic:read"], manufacturerSlugs: ["ferrari"],
  } });
  return { Authorization: `Bearer scd_test.${keyId}.${secret}` };
}

test("metered shop engineering returns both verified results of one bound circuit", async ({ request }) => {
  const db = fixtureDatabase();
  const organizationId = randomUUID();
  const circuit = "The DC source applies 24 V between A and C. R1 is 3 ohms from A to B. R2 is 5 ohms from B to C. Calculate total current and voltage across R2.";
  try {
    const headers = await shopCredential(db, organizationId, 12);
    const invoke = (inquiry: string) => request.post("/api/v1/intelligence/evaluate", {
      headers, data: { product: "MECHANIC", vehicle, input: { mode: "ENGINEERING_INQUIRY", inquiry } },
    });
    const complete = await invoke(circuit);
    expect(complete.status()).toBe(200);
    const answered = await complete.json();
    expect(answered).toMatchObject({ data: { providerRequests: 0, result: { disposition: "ANSWERED" } }, usage: { operation, remaining: 11, units: 1 } });
    expect(answered.data.result.answer).toContain("3 A");
    expect(answered.data.result.answer).toContain("15 V");
    const incomplete = await invoke(circuit.replace(" from B to C", ""));
    expect(incomplete.status()).toBe(200);
    expect(await incomplete.json()).toMatchObject({
      data: { providerRequests: 0, result: { disposition: "ABSTAIN", answer: null, explanation: expect.stringMatching(/both endpoints/i) } },
      usage: { operation, remaining: 10, units: 1 },
    });
    const cases = [
      [asynchronousReadings, { disposition: "ANSWERED", answer: expect.stringMatching(/different load states/), explanation: expect.stringMatching(/cannot localize/) }],
      [obscured, { disposition: "ANSWERED", answer: expect.stringMatching(/unobserved/), explanation: expect.stringMatching(/cannot distinguish/) }],
      [mixedTapUnits, { disposition: "ANSWERED", answer: expect.stringMatching(/pressure drop/), explanation: expect.stringMatching(/350 Pa/) }],
      [orderedChanges, { disposition: "ANSWERED", answer: expect.stringMatching(/later intervention cannot explain/), explanation: expect.stringMatching(/sole cause/) }],
      [joint, { disposition: "ANSWERED", answer: expect.stringMatching(/group of changes/), explanation: expect.stringMatching(/cannot identify/) }],
      ["The DC source applies 18 V between A and D. R1 is 2 ohms from A to B. R2 is 4 ohms from B to C. R3 is 6 ohms from C to D. What is the voltage at node C relative to node B?",
        { disposition: "ANSWERED", answer: "C–B: -6 V", explanation: expect.stringMatching(/C relative to B/) }],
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
        data: { providerRequests: 0, result }, usage: { operation, remaining: 9 - index, units: 1 },
      });
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id: organizationId } });
    await db.$disconnect();
  }
});

const brakeFluidXml = process.env.E2E_BRAKE_FLUID_XML;
test("authorized Shop retrieves twelve grade requirements and withholds withdrawn editions", async ({ request }) => {
  test.skip(!brakeFluidXml, "Set E2E_BRAKE_FLUID_XML to the exact GovInfo XML edition");
  const document = await readFile(brakeFluidXml!);
  const db = fixtureDatabase();
  const tenantId = randomUUID();
  const otherTenantId = randomUUID();
  const store = createDisposableBrakeFluidStore(db);
  const context = { use: "TENANT_AUTHORIZED", tenantId } as const;
  const revision = "2025-10-01";
  const source = "https://www.govinfo.gov/content/pkg/CFR-2025-title49-vol6/xml/CFR-2025-title49-vol6-sec571-116.xml";
  const grades = [
    ["DOT 3", "ERBP", 205, 401, "S5.1.1(a)", "S6.1"],
    ["DOT 4", "ERBP", 230, 446, "S5.1.1(b)", "S6.1"],
    ["DOT 5", "ERBP", 260, 500, "S5.1.1(c)", "S6.1"],
    ["DOT 3", "wet ERBP", 140, 284, "S5.1.2(a)", "S6.2"],
    ["DOT 4", "wet ERBP", 155, 311, "S5.1.2(b)", "S6.2"],
    ["DOT 5", "wet ERBP", 180, 356, "S5.1.2(c)", "S6.2"],
  ] as const;
  let published = false;
  try {
    await store.initialize();
    const headers = await shopCredential(db, tenantId, 25);
    const otherHeaders = await shopCredential(db, otherTenantId, 1);
    const query = (grade: string, metric: string) => `What is the federal minimum ${metric} for ${grade} brake fluid?`;
    const invoke = async (inquiry: string, authorization = headers) => {
      const response = await request.post("/api/v1/intelligence/evaluate", {
        headers: authorization, data: { product: "MECHANIC", vehicle, input: { mode: "ENGINEERING_INQUIRY", inquiry } },
      });
      expect(response.status()).toBe(200);
      return response.json();
    };
    const withheld = {
      data: { providerRequests: 0, result: { disposition: "ABSTAIN", answer: null,
        explanation: expect.stringMatching(/active authorized edition/i) } },
      usage: { operation, units: 1 },
    };
    expect(await invoke(query("DOT 3", "ERBP"))).toMatchObject(withheld);
    const publication = await store.publish(document, context);
    published = publication.status === "PUBLISHED";
    expect(publication).toEqual({ status: "PUBLISHED", count: 12 });
    for (const [grade, metric, celsius, fahrenheit, clause, method] of grades) {
      expect(await invoke(query(grade, metric))).toMatchObject({
        data: {
          providerRequests: 0,
          trace: { mode: "VERIFIED_REFERENCE", revision, evidenceSha256: expect.stringMatching(/^[a-f0-9]{64}$/) },
          result: {
            disposition: "ANSWERED",
            answer: `${grade} minimum ${metric} is ${celsius} °C (${fahrenheit} °F).`,
            explanation: expect.stringContaining(method),
            sources: [{ label: `49 CFR § 571.116 · ${clause} · ${revision}`, href: source }],
          },
        },
        usage: { operation, units: 1 },
      });
    }
    const viscosityQueries = [];
    for (const [grade, limit] of [["DOT 3", 1500], ["DOT 4", 1800], ["DOT 5", 900]] as const) {
      for (const [bound, temperature, value] of [["minimum", 100, 1.5], ["maximum", -40, limit]] as const) {
        const inquiry = "What is the federal " + bound + " kinematic viscosity for " + grade + " at " + temperature + " °C?";
        viscosityQueries.push(inquiry);
        expect(await invoke(inquiry)).toMatchObject({
          data: { providerRequests: 0, result: { disposition: "ANSWERED",
            answer: grade + " " + bound + " kinematic viscosity at " + temperature + " °C is " + value + " mm²/s.",
            explanation: expect.stringContaining("S6.3"), sources: [{ label: expect.stringContaining("S5.1.3"), href: source }] } },
          usage: { operation, units: 1 },
        });
      }
    }
    expect(await invoke(query("DOT 3", "ERBP"), otherHeaders)).toMatchObject(withheld);
    expect(await store.withdraw(revision, context)).toBe(true);
    published = false;
    for (const inquiry of viscosityQueries) expect(await invoke(inquiry)).toMatchObject(withheld);
    for (const [grade, metric] of grades) {
      expect(await invoke(query(grade, metric))).toMatchObject(withheld);
    }
  } finally {
    if (published) await store.withdraw(revision, context);
    await db.enterpriseOrganization.deleteMany({ where: { id: { in: [tenantId, otherTenantId] } } });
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
  await expect(await ask(asynchronousReadings)).toContainText(/different load states/);
  await page.getByRole("button", { name: "New chat" }).click();
  await expect(await ask(obscured)).toContainText(/unobserved/);
  await page.getByRole("button", { name: "New chat" }).click();
  await expect(await ask(joint)).toContainText(/group of changes/);
  await page.getByRole("button", { name: "New chat" }).click();
  await expect(await ask(orderedChanges)).toContainText(/later intervention cannot explain/);
  await page.getByRole("button", { name: "New chat" }).click();
  await expect(await ask(mixedTapUnits)).toContainText(/350 Pa/);
  await page.getByRole("button", { name: "New chat" }).click();
  const protection = await ask(unsafeSupport);
  await expect(protection).toContainText(/do not go underneath/i);
});
