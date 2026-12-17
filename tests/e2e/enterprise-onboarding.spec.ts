import { createHash, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { fixtureDatabase, PASSWORD } from "./fixtures";

const journeys = [
  { audience: "Automakers", profile: "vehicle-manufacturers", label: "Vehicle manufacturers", partnerType: "VEHICLE_MANUFACTURER",
    plan: "Good", planId: "good", scope: "vehicle:resolve", endpoint: "/api/v1/vehicles/resolve", result: "RESOLVED" },
  { audience: "Dealers", profile: "dealers", label: "Dealers", partnerType: "DEALER",
    plan: "Better", planId: "better", scope: "vehicle:resolve", endpoint: "/api/v1/vehicles/resolve", result: "RESOLVED" },
  { audience: "Parts manufacturers", profile: "parts-manufacturers", label: "Parts suppliers", partnerType: "PARTS_MANUFACTURER",
    plan: "Best", planId: "best", scope: "fitment:evaluate", endpoint: "/api/v1/fitment/evaluate", result: "VERIFIED_COMPATIBLE" },
  { audience: "Parts retailers", profile: "parts-retailers", label: "Parts retailers", partnerType: "PARTS_RESELLER",
    plan: "Good", planId: "good", scope: "parts:enquiry:execute", endpoint: "/api/v1/parts/enquiries", result: "NEEDS_CLARIFICATION" },
  { audience: "Service shops", profile: "service-platforms", label: "Repair shops", partnerType: "SERVICE_SHOP",
    plan: "Better", planId: "better", scope: "maintenance:read", endpoint: "/api/v1/intelligence/evaluate", result: "MAINTENANCE_DUE" },
] as const;

// The sandbox key is intentionally visible once in the browser. Keep it out of test artifacts.
test.use({ trace: "off", screenshot: "off", video: "off" });

test.beforeAll(async () => {
  const db = fixtureDatabase();
  try {
    await db.model.upsert({
      where: { makeId_slug: { makeId: "e2e-ferrari", slug: "f430" } },
      create: { id: "e2e-service-f430", makeId: "e2e-ferrari", name: "F430", slug: "f430" },
      update: {},
    });
  } finally {
    await db.$disconnect();
  }
});

for (const journey of journeys) {
  test(`${journey.audience} can sign up from pricing and verify the first scoped sandbox request`, async ({ page, context, baseURL }) => {
    const origin = new URL(baseURL!).origin;
    await context.route("**/*", (route) => new URL(route.request().url()).origin === origin
      ? route.continue() : route.abort());
    const db = fixtureDatabase();
    const id = randomUUID();
    const email = `onboarding-${id}@supercardash.example`;

    try {
      await page.goto(`/developers/pricing?partner=${journey.profile}`);
      await page.getByRole("link", { name: `Try ${journey.plan} sandbox`, exact: true }).click();
      const query = `plan=${journey.planId}&partner=${journey.profile}`;
      await expect(page).toHaveURL(`${origin}/developers/setup?${query}`);
      await page.getByRole("link", { name: "Create an account" }).click();
      await page.getByRole("textbox", { name: "Username", exact: true }).fill(`pilot${id.slice(0, 10)}`);
      await page.getByRole("textbox", { name: "Email", exact: true }).fill(email);
      await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
      await page.getByLabel("Confirm password", { exact: true }).fill(PASSWORD);
      await page.getByRole("button", { name: "Create account", exact: true }).click();

      await expect(page).toHaveURL(`${origin}/developers/setup?${query}`);
      await expect(page.getByRole("heading", { name: "Set up your workspace" })).toBeVisible();
      await expect(page.getByLabel("What type of client are you setting up?")).toHaveValue(journey.profile);
      await page.getByRole("button", { name: "Set up my workspace" }).click();
      await expect(page).toHaveURL(/\/developers\/setup\?organizationId=/);
      const organizationId = new URL(page.url()).searchParams.get("organizationId");
      expect(organizationId).toBeTruthy();
      await expect(page.getByRole("navigation", { name: "Setup guides" })
        .getByRole("link", { name: journey.label, exact: true })).toHaveAttribute("aria-current", "page");
      await expect(page.getByRole("region", { name: "Connect your agent" })).toContainText(journey.scope);

      const user = await db.user.findUniqueOrThrow({ where: { email }, select: { id: true } });
      const organizations = await db.enterpriseOrganization.findMany({
        where: { memberships: { some: { userId: user.id } } },
        select: { id: true, partnerType: true, pilotPlanId: true, pilotProfile: true },
      });
      expect(organizations).toEqual([{
        id: organizationId, partnerType: journey.partnerType, pilotPlanId: journey.planId, pilotProfile: journey.profile,
      }]);

      await expect(page.getByText(`${journey.label} · ${journey.plan} pilot · Free sandbox`)).toBeVisible();
      const wrongEndpoint = journey.profile === "parts-manufacturers" ? "vehicle" : "fitment";
      const denied = await page.request.post(`/api/account/workspace-quickstart-key/${wrongEndpoint}`, {
        data:"issue", headers:{origin,"X-Workspace-Id":organizationId!},
      });
      expect(denied.status()).toBe(403);
      const panel = page.getByRole("region", { name: "Test your API connection" });
      await expect(panel.getByLabel("Test key", { exact: true })).toHaveCount(0);
      await panel.getByRole("button", { name: "Create test key" }).click();
      const shownKey = panel.getByLabel("Test key", { exact: true });
      await expect(shownKey).toBeVisible();
      const secret = await shownKey.inputValue();
      expect(secret.startsWith("scd_test.")).toBe(true);
      const actual = page.waitForResponse((response) =>
        new URL(response.url()).pathname === journey.endpoint && response.request().method() === "POST");
      await panel.getByRole("button", { name: "Run sample request" }).click();
      const response = await actual;
      expect(response.status()).toBe(journey.profile === "parts-retailers" ? 201 : 200);
      expect((await response.request().headerValue("authorization")) === `Bearer ${secret}`).toBe(true);
      await expect(panel.getByRole("status").filter({ hasText: "Test passed" })).toContainText(journey.result);

      const keys = await db.enterpriseApiCredential.findMany({
        where: { organizationId: organizationId! },
        select: { environment: true, scopes: true, secretHash: true },
      });
      expect(keys).toHaveLength(1);
      expect(keys[0].environment).toBe("test");
      expect(keys[0].scopes).toEqual([journey.scope]);
      const digest = createHash("sha256").update(secret.split(".")[2]).digest("hex");
      expect(keys[0].secretHash === digest).toBe(true);
      await panel.getByText("Run from your server", { exact: true }).click();
      const snippet = panel.getByLabel("cURL sample request");
      await expect(snippet).toContainText("SCD_TEST_KEY");
      expect((await snippet.textContent() ?? "").includes(secret)).toBe(false);
      expect(page.url().includes(secret)).toBe(false);
      const receipt = panel.getByLabel("Server request ID");
      const verify = panel.getByRole("button", { name: "Verify server connection" });
      await receipt.fill(`scd-connect-${randomUUID()}`);
      await verify.click();
      await expect(panel.getByText(/No successful request found/)).toBeVisible();
      const serverId = `scd-connect-${randomUUID()}`;
      const server = await page.request.post(journey.endpoint, {
        headers: { Authorization: `Bearer ${secret}`, "X-Request-ID": serverId, "Idempotency-Key": randomUUID() },
        data: response.request().postDataJSON(),
      });
      expect(server.ok()).toBeTruthy();
      await receipt.fill(serverId);
      await verify.click();
      await expect(panel.getByText(/Request verified/)).toBeVisible();
      await db.enterpriseAuditEvent.updateMany({
        where: { organizationId: organizationId!, requestId: serverId },
        data: { occurredAt: new Date(Date.now() - 60 * 60_000) },
      });
      await verify.click();
      await expect(panel.getByText(/No successful request found/)).toBeVisible();
      await page.reload();
      await expect(panel.getByRole("button", { name: "Revoke test key" })).toBeVisible();
      await expect(shownKey).toHaveCount(0);
      await panel.getByLabel("Existing test key").fill("scd_test.unrelated.invalid");
      await expect(panel.getByRole("button", { name: "Run sample request" })).toBeDisabled();
      await page.goto(`/developers/setup?organizationId=${organizationId}&partner=invalid`);
      await expect(page.getByRole("region", { name: "Connect your agent" })).toContainText(journey.scope);
      expect(await db.enterpriseBillingSubscription.count({where:{organizationId:organizationId!}})).toBe(0);
      expect(await db.enterpriseEntitlement.count({where:{organizationId:organizationId!,environment:"live"}})).toBe(0);
      if (journey.profile === "parts-retailers") {
        // Recreate the old shared pilot, then pin it to retail through real setup.
        await db.enterpriseOrganization.update({
          where: { id: organizationId! }, data: { pilotProfile: null, pilotPlanId: null },
        });
        const headers = { origin, "X-Workspace-Id": organizationId! };
        const legacy = "/api/account/service-shop-sandbox-key";
        const issue = { headers, data: "issue" };
        expect((await page.request.post("/api/account/workspace-quickstart-key/vehicle", issue)).status()).toBe(403);
        expect((await page.request.post("/api/account/workspace-quickstart-key/fitment", issue)).status()).toBe(403);
        expect((await page.request.post(legacy, issue)).status()).toBe(201);
        await page.goto(`/developers/setup?${query}`);
        await page.getByRole("button", { name: "Set up my workspace" }).click();
        await expect(page).toHaveURL(/\/developers\/setup\?organizationId=/);
        expect((await page.request.post(legacy, issue)).status()).toBe(403);
        const revoked = await page.request.post(legacy, { headers, data: "revoke" });
        expect(await revoked.json()).toEqual({ revoked: 1 });
        expect(await db.enterpriseApiCredential.count({
          where: { organizationId: organizationId!, status: "ACTIVE", scopes: { has: journey.scope } },
        })).toBe(1);
      }
      if (journey.profile === "dealers") {
        await page.goto("/developers/setup?plan=best&partner=dealers");
        await page.getByRole("button", {name:"Set up my workspace"}).click();
        await expect(page.getByText("Dealers · Best pilot · Free sandbox")).toBeVisible();
        expect(new URL(page.url()).searchParams.get("organizationId")).toBe(organizationId);
        await expect(panel.getByRole("button",{name:"Revoke test key"})).toBeVisible();
        expect(await db.enterpriseOrganization.count({where:{memberships:{some:{userId:user.id}}}})).toBe(1);
      }
    } finally {
      try {
        const user = await db.user.findUnique({ where: { email }, select: { id: true } });
        if (user) {
          await db.enterpriseOrganization.deleteMany({ where: { memberships: { some: { userId: user.id } } } });
          await db.user.delete({ where: { id: user.id } });
        }
      } finally {
        await db.$disconnect();
      }
    }
  });
}
