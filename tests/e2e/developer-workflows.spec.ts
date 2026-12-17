import { expect, test } from "@playwright/test";
import captureFixture from "../../examples/mechanic-training/actuator-capture-v1.json";
import { randomBytes, randomUUID } from "node:crypto";
import { hashEnterpriseApiSecret } from "../../lib/enterprise/api-credentials";
import { fixtureDatabase, PASSWORD, USERS } from "./fixtures";

test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route("**/*", (route) => new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort());
});

test("the developer workflows fit mobile and show both service outcomes without a credential", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/developers/workflows");
  await expect(page.getByRole("heading", { name: "Parts Maker sandbox" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Catalog setup" })).toHaveAttribute("href", "/developers/data");
  await page.getByRole("link", { name: "Service Shop", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Synthetic inspection due" })).toBeVisible();
  await page.getByRole("link", { name: /Acura NSX.*Missing service history/ }).click();
  await expect(page.getByRole("heading", { name: "Service history needed" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Best", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
});

test("the Service Shop repair preview withholds products until the sample repair is documented", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/developers/workflows?workflow=service-shop");
  await page.getByRole("link", { name: "Repair fitment", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Diagnostic finding needed" })).toBeVisible();
  const parts = page.getByRole("list", { name: "Sample part fitment" });
  await expect(parts).toHaveCount(0);
  await page.getByRole("link", { name: "Repair documented" }).click();
  await expect(page.getByRole("heading", { name: "Catalyst replacement documented" })).toBeVisible();
  await expect(parts.getByRole("listitem")).toHaveText([
    /DEMO-CAT-A.*Compatible/i, /DEMO-CAT-B.*Conditional fitment.*Confirm vehicle trim/i,
    /DEMO-CAT-C.*Fitment unverified/i, /DEMO-CAT-D.*Incompatible/i,
  ]);
  const trim = page.getByRole("navigation", { name: "Sample vehicle trim" });
  await trim.getByRole("link", { name: "Touring", exact: true }).click();
  await expect(parts.getByRole("listitem").nth(1)).toContainText("Compatible");
  await trim.getByRole("link", { name: "Base", exact: true }).click();
  await expect(parts.getByRole("listitem").nth(1)).toContainText("Incompatible");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
  await page.getByRole("link", { name: "Code only" }).click();
  await expect(parts).toHaveCount(0);
  await page.getByRole("link", { name: "Service history", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Synthetic inspection due" })).toBeVisible();
});

test("the Service Shop diagnostic preview advances only on a qualified result", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/developers/workflows?workflow=service-shop");
  await page.getByRole("link", { name: "Diagnostic checks", exact: true }).click();
  const diagnostic = page.getByRole("region", { name: "Diagnostic check sandbox" });
  await expect(diagnostic).toContainText("Compare supply and ground voltage drops");
  await diagnostic.getByRole("link", { name: "Partial result" }).click();
  await expect(diagnostic).toContainText("The ground-side reading is missing");
  await expect(diagnostic).toContainText("Compare supply and ground voltage drops");
  await diagnostic.getByRole("link", { name: "Qualified result" }).click();
  await expect(diagnostic).toContainText("Compare the loaded battery terminal voltage");
  await expect(diagnostic.getByRole("list", { name: "Check references" }).getByRole("link")).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
  await diagnostic.getByRole("link", { name: "Symptom only" }).click();
  await expect(diagnostic).toContainText("Compare supply and ground voltage drops");
});

test("mechanic provider evaluation enforces admin, workspace, and idempotency boundaries", async ({ page, baseURL }) => {
  const db = fixtureDatabase();
  const organizationId = randomUUID();
  const origin = new URL(baseURL!).origin;
  const endpoint = "/api/account/mechanic-provider-evaluation";
  const data = { organizationId, message: "2018 Chevrolet Colorado. P0171 and P0174. It runs rough at idle." };
  const headers = { origin, "Idempotency-Key": "mechanic-evaluation-test" };
  const login = async (username: string) => {
    await page.goto("/login");
    await page.getByRole("textbox", { name: "Username or email" }).fill(username);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).not.toHaveURL(/\/login(?:\?|$)/);
  };
  try {
    await db.enterpriseOrganization.create({ data: { id: organizationId, slug: organizationId, name: "Mechanic evaluation fixture", partnerType: "SERVICE_SHOP",
      memberships: { create: [{ userId: USERS.revokedAdmin.id, role: "DEVELOPER" }, { userId: USERS.member.id, role: "DEVELOPER" }] },
    } });
    expect((await page.request.post(endpoint, { headers, data })).status()).toBe(401);
    await login(USERS.member.username);
    expect((await page.request.post(endpoint, { headers, data })).status()).toBe(403);
    await page.context().clearCookies();
    await login(USERS.revokedAdmin.username);
    expect((await page.request.post(endpoint, { headers: { ...headers, origin: "https://other.example" }, data })).status()).toBe(403);
    expect((await page.request.post(endpoint, { headers, data: { ...data, organizationId: randomUUID() } })).status()).toBe(403);
    expect((await page.request.post(endpoint, { headers, data: { ...data, profile: "consumer" } })).status()).toBe(400);
    const capture = { ...captureFixture, organizationId };
    const review = await page.request.post(endpoint, { headers, data: capture });
    expect(review.status()).toBe(200);
    expect(await review.json()).toMatchObject({ providerRequests: 0, result: { decision: "RECONCILE_FEEDBACK", selectedSamples: 3 } });
    expect((await page.request.post(endpoint, { headers, data: { ...capture, organizationId: randomUUID() } })).status()).toBe(403);
    expect((await page.request.post(endpoint, { headers, data: { ...capture, capture: { ...capture.capture, version: 99 } } })).status()).toBe(400);
    for (const audience of ["CONSUMER", "SERVICE_SHOP"]) {
      const adaptive = { organizationId, mode: "ADAPTIVE", executeProvider: true,
        investigation: { audience, messages: ["Flames coming from under the hood"], identity: {}, candidates: [] } };
      const assessment = await page.request.post(endpoint, { headers, data: adaptive });
      expect(assessment.status()).toBe(200);
      expect(await assessment.json()).toMatchObject({ assessment: { mode: "EXISTING_GUIDANCE", metrics: { providerCalls: 0, retrievalReads: 0 } } });
      const unfamiliar = await page.request.post(endpoint, { headers, data: { ...adaptive, executeProvider: false,
        investigation: { ...adaptive.investigation, messages: ["My car makes a hollow hoot at low speed.", "It happens after lifting off the throttle."] } } });
      expect(await unfamiliar.json()).toMatchObject({ assessment: { mode: "BOUNDED_PROVIDER", providerEligible: true } });
      const otherTenant = await page.request.post(endpoint, { headers, data: { ...adaptive, organizationId: randomUUID() } });
      expect(otherTenant.status()).toBe(403);
    }
    const oneNote = await page.request.post(endpoint, { headers, data: { organizationId, mode: "ACTUATOR_NOTE", note: "Both readouts say closed." } });
    expect(await oneNote.json()).toMatchObject({ providerRequests: 0, result: { suggestedRole: "UNKNOWN", followUp: expect.stringContaining("originate") } });
    expect(await db.enterpriseRecoveryAgentRun.count({ where: { organizationId } })).toBe(0);
    const urgent = await page.request.post(endpoint, { headers, data: { ...data, message: "Flames coming from under the hood" } });
    expect((await urgent.json()).result.decision).toBe("DETERMINISTIC");
    const first = await page.request.post(endpoint, { headers, data });
    expect(first.status()).toBe(200);
    expect(await first.json()).toMatchObject({ providerRequests: 0, replayed: false, result: { decision: "FALLBACK", issue: "PROVIDER_NOT_CONFIGURED" } });
    expect(await (await page.request.post(endpoint, { headers, data })).json()).toMatchObject({ providerRequests: 0, replayed: true });
    expect(await db.enterpriseRecoveryAgentRun.count({ where: { organizationId } })).toBe(1);
    const reasoningHeaders = { ...headers, "Idempotency-Key": "mechanic-reasoning-test" };
    const reasoning = { ...data, mode: "REASONING", message: "My car makes a hollow hoot at low speed.", observations: ["It happens after lifting off the throttle."] };
    const missingProvider = await page.request.post(endpoint, { headers: reasoningHeaders, data: reasoning });
    expect(missingProvider.status()).toBe(200);
    expect(await missingProvider.json()).toMatchObject({ providerRequests: 0, replayed: false, result: { decision: "FALLBACK", issue: "PROVIDER_NOT_CONFIGURED" } });
    expect(await (await page.request.post(endpoint, { headers: reasoningHeaders, data: reasoning })).json()).toMatchObject({ providerRequests: 0, replayed: true });
    const changed = await page.request.post(endpoint, { headers: reasoningHeaders, data: { ...reasoning, observations: ["It happens on startup."] } });
    expect(changed.status()).toBe(409);
    expect((await page.request.post(endpoint, { headers, data: { ...reasoning, observations: Array(3).fill("too many") } })).status()).toBe(400);
    expect((await page.request.post(endpoint, { headers, data: { ...data, evidenceArm: "BASELINE" } })).status()).toBe(400);
    const candidate = await page.request.post(endpoint, { headers: reasoningHeaders, data: { ...reasoning, evidenceArm: "CANDIDATE" } });
    expect(candidate.status()).toBe(422);
    expect(await candidate.json()).toEqual({ error: "ENGINEERING_EVIDENCE_UNAVAILABLE" });
    const urgentCandidate = await page.request.post(endpoint, { headers: reasoningHeaders,
      data: { organizationId, mode: "REASONING", evidenceArm: "CANDIDATE", message: "My brakes barely work." } });
    expect(await urgentCandidate.json()).toMatchObject({ providerRequests: 0, result: { decision: "DETERMINISTIC" } });
    expect((await page.request.post(endpoint, { headers: reasoningHeaders, data: { ...reasoning, evidenceArm: "BASELINE" } })).status()).toBe(409);
    const baselineHeaders = { ...headers, "Idempotency-Key": "mechanic-reasoning-baseline" };
    const baselineData = { ...reasoning, evidenceArm: "BASELINE" };
    const baseline = await page.request.post(endpoint, { headers: baselineHeaders, data: baselineData });
    expect(baseline.status()).toBe(200);
    const baselineResult = await baseline.json();
    expect(baselineResult).toMatchObject({ providerRequests: 0, replayed: false, result: {
      issue: "PROVIDER_NOT_CONFIGURED",
      comparison: { arm: "BASELINE", evidenceIds: [], inquirySha256: expect.stringMatching(/^[a-f0-9]{64}$/) },
    } });
    expect(await (await page.request.post(endpoint, { headers: baselineHeaders, data: baselineData })).json())
      .toMatchObject({ replayed: true, result: baselineResult.result });
    const inputs = await db.enterpriseRecoveryAgentRun.findMany({ where: { organizationId }, select: { input: true } });
    expect(inputs).toHaveLength(3);
    expect(inputs.map(({ input }) => input)).toContainEqual({ version: "mechanic-reasoning-v1", records: [] });
  } finally {
    await db.enterpriseRecoveryAgentRun.deleteMany({ where: { organizationId } });
    await db.enterpriseOrganization.deleteMany({ where: { id: organizationId } });
    await db.$disconnect();
  }
});

test("all five client types can run their guided API quickstart with scoped sandbox keys", async ({ page, request, baseURL }) => {
  const db = fixtureDatabase();
  const endpoint = "/api/account/service-shop-sandbox-key";
  const origin = new URL(baseURL!).origin;
  const tag = randomUUID();
  const shop = { id: `e2e-shop-${tag}`, username: `e2e_shop_${tag.slice(0, 8)}`, email: `shop-${tag}@example.test` };
  try {
    const fixture = await db.user.findUniqueOrThrow({ where: { id: USERS.member.id }, select: { passwordHash: true } });
    await db.user.create({ data: { ...shop, name: "E2E Service Shop", passwordHash: fixture.passwordHash } });
    await db.model.upsert({
      where: { makeId_slug: { makeId: "e2e-ferrari", slug: "f430" } },
      create: { id: "e2e-service-f430", makeId: "e2e-ferrari", name: "F430", slug: "f430" }, update: {},
    });
    expect((await page.request.post(endpoint, { data: "issue", headers: { origin } })).status()).toBe(401);
    await page.goto("/login?returnTo=%2Fdevelopers%2Fconsole%3Fworkflow%3Dservice-shop");
    await page.getByRole("textbox", { name: "Username or email" }).fill(shop.username);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).not.toHaveURL(/\/login(?:\?|$)/);
    await page.goto("/developers/setup?plan=better");
    await page.getByLabel("What type of client are you setting up?").selectOption("service-platforms");
    await page.getByRole("button", { name: "Set up my workspace" }).click();
    const panel = page.getByRole("region", { name: "Test your API connection" });
    await expect(panel.getByRole("heading", { name: "Service Shop test key" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "Run sample request" })).toHaveCount(0);
    expect((await page.request.post(endpoint, { data: "issue", headers: { origin: "https://other.example" } })).status()).toBe(403);
    await panel.getByRole("button", { name: "Create test key" }).click();
    await expect(panel.getByLabel("Test key", { exact: true })).toBeVisible();
    const key = await panel.getByLabel("Test key", { exact: true }).inputValue();
    expect(key.startsWith("scd_test.")).toBe(true);
    expect((await page.request.post(endpoint, { data: "issue", headers: { origin } })).status()).toBe(409);
    await panel.getByRole("button", { name: "Run sample request" }).click();
    await expect(panel.getByRole("status").filter({ hasText: "Test passed" })).toContainText("MAINTENANCE_DUE");
    await panel.getByText("Run from your server", { exact: true }).click();
    const snippet = panel.getByLabel("cURL sample request");
    await expect(snippet).toContainText("SCD_TEST_KEY");
    await expect(snippet).not.toContainText(key);
    await page.setViewportSize({ width: 320, height: 740 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);

    await expect(snippet).toContainText("X-Request-ID");
    const checkReceipt = async (id: string, text: string) => {
      await panel.getByLabel("Server request ID").fill(id);
      await panel.getByRole("button", { name: "Verify server connection" }).click();
      await expect(panel.getByRole("status").filter({ hasText: text })).toBeVisible();
    };
    const requestId = `scd-connect-${randomUUID()}`;
    const evaluate = (product: string, year = 2008, id?: string) => request.post("/api/v1/intelligence/evaluate", {
      headers: { Authorization: `Bearer ${key}`, ...(id ? { "X-Request-ID": id } : {}) },
      data: { product, vehicle: { mode: "MODEL", make: "Ferrari", model: "F430", year }, mileage: 32000,
        serviceRecords: [{ mileage: 20000, description: "[Synthetic scheduled inspection]" }] },
    });
    await checkReceipt(requestId, "No successful request found");
    const valid = await evaluate("SERVICE", 2008, requestId);
    expect(valid.status()).toBe(200);
    expect((await valid.json()).data.codes).toEqual(["MAINTENANCE_DUE"]);
    await checkReceipt(requestId, "Connection verified");
    const wrongScope = await evaluate("MECHANIC");
    expect(wrongScope.status()).toBe(403);
    expect((await wrongScope.json()).error.code).toBe("INSUFFICIENT_SCOPE");
    expect((await evaluate("SERVICE", 2025)).status()).toBe(403);
    for (let i = 0; i < 2; i++) expect((await evaluate("SERVICE")).status()).toBe(200);
    expect((await evaluate("SERVICE")).status()).toBe(429);

    await page.reload();
    await expect(panel.getByLabel("Test key", { exact: true })).toHaveCount(0);
    const savedKey = panel.getByLabel("Existing test key");
    await savedKey.fill("scd_live.not-a-test-key");
    await expect(panel.getByRole("button", { name: "Run sample request" })).toBeDisabled();
    await savedKey.fill(key);
    await panel.getByRole("button", { name: "Run sample request" }).click();
    await expect(panel.getByRole("status")).toContainText("HTTP 429");
    await panel.getByRole("button", { name: "Revoke test key" }).click();
    await expect(panel.getByRole("button", { name: "Create test key" })).toBeVisible();
    expect((await evaluate("SERVICE")).status()).toBe(401);
    await panel.getByText("Run from your server", { exact: true }).click();
    await checkReceipt(requestId, "No successful request found");

    for (const [label, expected, endpoint] of [
      ["Vehicle manufacturers", "RESOLVED", "/api/v1/vehicles/resolve"],
      ["Dealers", "RESOLVED", "/api/v1/vehicles/resolve"],
      ["Parts suppliers", "VERIFIED_COMPATIBLE", "/api/v1/fitment/evaluate"],
      ["Parts retailers", "NEEDS_CLARIFICATION", "/api/v1/parts/enquiries"],
    ] as const) {
      await page.getByRole("navigation", { name: "Setup guides" }).getByRole("link", { name: label, exact: true }).click();
      await page.getByRole("button", { name: "Set up my workspace" }).click();
      await panel.getByRole("button", { name: "Create test key" }).click();
      const shownKey = panel.getByLabel("Test key", { exact: true });
      await expect(shownKey).toBeVisible();
      const credential = await shownKey.inputValue();
      const actualCall = page.waitForResponse(response =>
        new URL(response.url()).pathname === endpoint && response.request().method() === "POST");
      await panel.getByRole("button", { name: "Run sample request" }).click();
      const sampleResponse = await actualCall;
      expect(sampleResponse.ok()).toBe(true);
      await panel.getByText("Run from your server", { exact: true }).click();
      await checkReceipt(requestId, "No successful request found");
      const serverId = `scd-connect-${randomUUID()}`;
      const serverResponse = await request.post(endpoint, {
        headers: { Authorization: `Bearer ${credential}`, "X-Request-ID": serverId, "Idempotency-Key": randomUUID() },
        data: sampleResponse.request().postDataJSON(),
      });
      expect(serverResponse.ok()).toBe(true);
      expect((await serverResponse.json()).requestId).toBe(serverId);
      await checkReceipt(serverId, "Connection verified");
      await expect(panel.getByRole("status").filter({ hasText: "Test passed" })).toContainText(expected);
      expect((await page.request.post("/api/v1/intelligence/evaluate", {
        headers: { Authorization: `Bearer ${credential}` },
        data: { product: "SERVICE", vehicle: { mode: "MODEL", make: "Ferrari", model: "F430", year: 2008 }, mileage: 32000 },
      })).status()).toBe(403);
      if (label === "Parts retailers") {
        await page.reload();
        await panel.getByLabel("Existing test key").fill(credential);
        await panel.getByRole("button", { name: "Run sample request" }).click();
        await expect(panel.getByRole("status").filter({ hasText: "Test passed" })).toContainText(expected);
      }
      await panel.getByRole("button", { name: "Revoke test key" }).click();
      await expect(panel.getByRole("button", { name: "Create test key" })).toBeVisible();
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { memberships: { some: { userId: shop.id } } } });
    await db.user.deleteMany({ where: { id: shop.id } });
    await db.$disconnect();
  }
});

test("a scoped sandbox partner can submit a structured capture with its own credential", async ({ request }) => {
  const db = fixtureDatabase();
  const organizationId = randomUUID();
  const operation = "mechanic.capture.review";
  const keyId = randomBytes(12).toString("hex");
  const secret = randomBytes(24).toString("hex");
  const vehicle = { mode: "MODEL", make: "Ferrari", model: "F430", year: 2008 };
  const data = { product: "MECHANIC", vehicle, input: captureFixture };
  const endpoint = "/api/v1/intelligence/evaluate";
  const headers = { Authorization: `Bearer scd_test.${keyId}.${secret}` };
  try {
    await db.model.upsert({ where: { makeId_slug: { makeId: "e2e-ferrari", slug: "f430" } },
      create: { id: "e2e-service-f430", makeId: "e2e-ferrari", name: "F430", slug: "f430" }, update: {} });
    await db.enterpriseOrganization.create({ data: { id: organizationId, slug: organizationId, name: "Bench test", partnerType: "SERVICE_SHOP" } });
    await db.enterpriseApiCredential.create({ data: { organizationId, name: "Bench reader", keyId,
      secretHash: hashEnterpriseApiSecret(secret), scopes: ["mechanic:read"], manufacturerSlugs: ["ferrari"], environment: "test", status: "ACTIVE" } });
    expect((await request.post(endpoint, { data })).status()).toBe(401);
    expect((await request.post(endpoint, { data, headers })).status()).toBe(403);
    await db.enterpriseEntitlement.create({ data: { organizationId, environment: "test", operation, startsAt: new Date(0) } });
    await db.enterpriseQuotaPolicy.create({ data: { organizationId, environment: "test", operation, windowSeconds: 3600, requestLimit: 1 } });
    const response = await request.post(endpoint, { data, headers });
    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({ data: { providerRequests: 0, result: { decision: "RECONCILE_FEEDBACK" } },
      usage: { operation, units: 1, remaining: 0 } });
    expect((await request.post(endpoint, { data, headers })).status()).toBe(429);
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id: organizationId } });
    await db.$disconnect();
  }
});

for (const width of [320, 1280]) {
  test(`reseller fitment preview works at ${width}px`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height: 800 });
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(baseURL!).origin });
    await page.goto("/developers/api");
    await page.getByRole("link", { name: "Test a fitment inquiry" }).click();
    const preview = page.getByRole("region", { name: "Test a fitment inquiry" });
    await expect(preview).toContainText("dataset supports fitment");
    await preview.getByRole("button", { name: "Missing detail" }).click();
    await expect(preview).toContainText("Confirm the documented vehicle detail");
    await preview.getByRole("button", { name: "Excluded fit" }).click();
    await expect(preview.getByRole("button", { name: "Excluded fit" })).toHaveAttribute("aria-pressed", "true");
    await preview.getByText("API response fields").click();
    await expect(preview.locator("pre").first()).toContainText("synthetic-explicit-488-pad-exclusion");
    await preview.getByText("Server request", { exact: true }).click();
    await preview.getByRole("button", { name: "Copy request" }).click();
    await expect(preview.getByRole("status")).toHaveText("Copied");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("2018 Ferrari 488 GTB");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
  });
}
