import { randomBytes, randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { hashEnterpriseApiSecret } from "../../lib/enterprise/api-credentials";
import { PARTS_SHADOW_RATE } from "../../modules/enterprise-billing/domain/parts-shadow-billing";
import { fixtureDatabase, PASSWORD, USERS } from "./fixtures";

const prisma = fixtureDatabase();
const tag = randomUUID();
const orgA = `billing-a-${tag}`;
const orgB = `billing-b-${tag}`;
const adminId = `billing-admin-${tag}`;
const adminEmail = `billing-admin-${tag}@example.test`;
const month = "2026-10";
const runA = `run-a-${tag}`;
const runB = `run-b-${tag}`;
const portal = (organizationId: string) => `/developers/billing?organizationId=${organizationId}&month=${month}`;
const exportUrl = (organizationId: string) => `/api/account/parts-billing/export?organizationId=${organizationId}&month=${month}`;
let reportKey: string;
let inquiryKey: string;
let testReportKey: string;

test.beforeAll(async () => {
  await prisma.enterpriseOrganization.createMany({
    data: [
      { id: orgA, slug: orgA, name: "Billing test retailer A", partnerType: "PARTS_RESELLER" },
      { id: orgB, slug: orgB, name: "Billing test retailer B", partnerType: "PARTS_RESELLER" },
    ],
  });
  const owner = await prisma.user.findUniqueOrThrow({ where: { id: USERS.owner.id }, select: { passwordHash: true } });
  await prisma.user.create({
    data: { id: adminId, name: "Test Billing Admin", email: adminEmail, username: `billing_${tag.slice(0, 8)}`, role: "ADMIN", passwordHash: owner.passwordHash },
  });
  await prisma.enterpriseOrganizationMembership.create({ data: { userId: USERS.owner.id, organizationId: orgA } });
  const key = async (name: string, environment: "test" | "live", scope: string) => {
    const keyId = randomBytes(12).toString("hex");
    const secret = randomBytes(24).toString("hex");
    const credential = await prisma.enterpriseApiCredential.create({
      data: { name, keyId, secretHash: hashEnterpriseApiSecret(secret), organizationId: orgA, environment, scopes: [scope], manufacturerSlugs: ["ferrari"], status: "ACTIVE" },
    });
    return { id: credential.id, bearer: `Bearer scd_${environment}.${keyId}.${secret}` };
  };
  const reportCredential = await key("Billing reporting", "live", "parts:usage:read");
  reportKey = reportCredential.bearer;
  inquiryKey = (await key("Inquiry only", "live", "parts:enquiry:execute")).bearer;
  testReportKey = (await key("Sandbox reporting", "test", "parts:usage:read")).bearer;
  const sample = {
    credentialId: reportCredential.id, environment: "live", operation: "parts.enquiry.execute",
    rateVersion: PARTS_SHADOW_RATE.version, disposition: "MEASURED", deterministicTurns: 0, outputTokens: 240,
    completedAt: new Date(`${month}-15T09:00:00Z`),
  };
  await prisma.enterprisePartsShadowSettlement.createMany({
    data: [
      { ...sample, organizationId: orgA, runId: runA, inputTokens: 800 },
      { ...sample, organizationId: orgB, runId: runB, inputTokens: 91_000 },
      { ...sample, organizationId: orgA, runId: `unknown-${tag}`, disposition: "UNKNOWN_USAGE", inputTokens: 0, outputTokens: 0 },
    ],
  });
});

test.afterAll(async () => {
  const organizationId = { in: [orgA, orgB] };
  await prisma.enterprisePartsShadowWaiver.deleteMany({ where: { settlement: { organizationId } } });
  await prisma.enterprisePartsShadowSettlement.deleteMany({ where: { organizationId } });
  await prisma.enterpriseOrganization.deleteMany({ where: { id: organizationId } });
  await prisma.user.deleteMany({ where: { id: adminId } });
  await prisma.$disconnect();
});

test.beforeEach(async ({ context, baseURL }) => {
  await context.route("**/*", (route) => new URL(route.request().url()).origin === new URL(baseURL!).origin ? route.continue() : route.abort());
});

async function signIn(page: Page, email: string, destination: string) {
  await page.goto(`/login?returnTo=${encodeURIComponent(destination)}`);
  await page.getByRole("textbox", { name: "Username or email" }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login(?:\?|$)/);
  await page.goto(destination);
}

async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
}

test("monthly statements, exports, and API reports only expose the authorized tenant", async ({ page }) => {
  expect((await page.request.get(exportUrl(orgA))).status()).toBe(401);
  await page.setViewportSize({ width: 320, height: 720 });
  await signIn(page, USERS.owner.email, portal(orgA));
  await expect(page.getByText("800 used", { exact: true })).toBeVisible();
  await expect(page.getByText("Draft invoice preview", { exact: true })).toBeVisible();
  await expectNoOverflow(page);
  const downloadLink = page.getByRole("link", { name: "Download CSV" });
  await page.getByRole("button", { name: "Show usage" }).focus();
  await page.keyboard.press("Tab");
  await expect(downloadLink).toBeFocused();
  const csv = await page.request.get(exportUrl(orgA));
  expect(csv.status()).toBe(200);
  const csvText = await csv.text();
  expect(csvText).toContain(runA);
  expect(csvText).not.toContain(runB);
  expect((await page.request.get(exportUrl(orgB))).status()).toBe(404);
  expect((await page.goto(portal(orgB)))?.status()).toBe(404);
  await page.goto("/admin/parts-billing");
  await expect(page).toHaveURL(/\/login/);

  const url = `/api/v1/parts/usage?month=${month}`;
  expect((await page.request.get(url)).status()).toBe(401);
  expect((await page.request.get(url, { headers: { Authorization: inquiryKey } })).status()).toBe(403);
  expect((await page.request.get(url, { headers: { Authorization: testReportKey } })).status()).toBe(403);
  const headers = { Authorization: reportKey };
  expect((await page.request.get(`${url}&organizationId=${orgB}`, { headers })).status()).toBe(400);
  const response = await page.request.get(url, { headers });
  expect(response.headers()["cache-control"]).toMatch(/private.*no-store/);
  expect((await response.json()).data.statement.lines[0].units).toBe("800");
});

test("admin reconciles exceptions and records an append-only waiver by keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const adminPath = `/admin/parts-billing?organization=${orgA}&month=${month}`;
  await signIn(page, adminEmail, adminPath);
  await page.getByRole("link", { name: "Exceptions", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Recent exceptions" })).toBeVisible();
  await expect(page.getByText(`unknown-${tag}`, { exact: true })).toBeVisible();
  await expect(page.getByText(runA, { exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "All settlements" }).click();
  await page.setViewportSize({ width: 320, height: 740 });
  await expectNoOverflow(page);

  const settlement = page.getByRole("listitem").filter({ hasText: runA });
  await settlement.getByText("Settlement details", { exact: true }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(settlement.getByLabel("Waiver reason")).toBeFocused();
  await page.keyboard.type("Duplicate retailer adjustment");
  await page.keyboard.press("Tab");
  await expect(settlement.getByRole("button", { name: "Waive this run" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Shadow waiver recorded." })).toBeVisible();
  await expect(page.getByText("0 used", { exact: true }).first()).toBeVisible();
  const waiver = await prisma.enterprisePartsShadowWaiver.findUniqueOrThrow({ where: { runId: runA } });
  expect(waiver.operator).toBe(adminId);
  expect(waiver.reason).toBe("Duplicate retailer adjustment");
  expect((await prisma.enterprisePartsShadowSettlement.findUniqueOrThrow({ where: { runId: runA } })).inputTokens).toBe(800);
});
