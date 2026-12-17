import { expect, test, type Page } from "@playwright/test";
import { fixtureDatabase, MEMBER_VIN, OWNER_VIN, PASSWORD, USERS } from "./fixtures";

// The preceding session suite exercises the same credentials repeatedly.
// Reset only the disposable fixture counters before this independent suite.
test.beforeAll(async () => {
  const db = fixtureDatabase();
  try {
    await db.actionRateLimit.deleteMany({ where: { action: "credential_login" } });
  } finally {
    await db.$disconnect();
  }
});

async function signIn(page: Page, user: { email: string; username: string }) {
  await page.goto("/login?returnTo=/");
  await page.getByRole("textbox", { name: "Username or email" }).fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator(".site-profile-name")).toHaveText(user.username);
}

test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route("**/*", (route) => (
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort("blockedbyclient")
  ));
});

test("model and VIN workspaces expose linkable local views", async ({ page }) => {
  await page.goto("/make/lamborghini/gallardo");
  const modelNavigation = page.getByRole("navigation", { name: "Vehicle workspace" });
  await expect(modelNavigation.getByRole("link", { name: "History & Specs" })).toHaveAttribute("aria-current", "page");
  await modelNavigation.getByRole("link", { name: "Market" }).click();
  await expect(page).toHaveURL(/\/make\/lamborghini\/gallardo\?view=market$/);
  await expect(page.locator('.vehicle-workspace-browser[data-active-view="market"]')).toBeVisible();
  await expect(page.locator('[data-workspace-widget="market"]')).toBeVisible();
  await expect(page.locator('[data-workspace-widget="parts"]')).toBeHidden();

  await page.goto(`/vehicle/${OWNER_VIN}?view=service`);
  const vehicleNavigation = page.getByRole("navigation", { name: "Vehicle workspace" });
  await expect(vehicleNavigation.getByRole("link", { name: "Service" })).toHaveAttribute("aria-current", "page");
  await expect(page.locator('[data-workspace-widget="service-records"]')).toBeVisible();
  await expect(page.locator('[data-workspace-widget="maintenance"]')).toBeVisible();
  await expect(page.locator('[data-workspace-widget="market"]')).toBeHidden();
});

test("removing a saved model preserves its separately claimed VIN and passport", async ({ page }) => {
  await signIn(page, USERS.member);
  let release!: () => void;
  let captured!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const requestCaptured = new Promise<void>((resolve) => { captured = resolve; });
  let viewerRequests = 0;
  await page.route("**/api/account/model-state?**", async (route) => {
    viewerRequests += 1;
    const response = await route.fetch();
    if (viewerRequests === 1) {
      captured();
      await gate;
    }
    await route.fulfill({ response });
  });

  const prisma = fixtureDatabase();
  try {
    await page.goto("/make/lamborghini/gallardo");
    await requestCaptured;
    const actions = page.getByRole("complementary", { name: "Model actions" });
    const save = actions.getByRole("button");
    await expect(save).toBeDisabled();

    release();
    await expect(save).toBeEnabled();
    await expect(save).toContainText("Remove Dream Car");
    await expect(actions.getByRole("link", { name: "View Passport" })).toHaveAttribute("href", `/vehicle/${MEMBER_VIN}`);
    await save.click();
    await expect(save).toContainText("Add to Dream Garage");
    await expect(actions.getByRole("link", { name: "View Passport" })).toHaveAttribute("href", `/vehicle/${MEMBER_VIN}`);
    await expect(actions.getByRole("link", { name: "Claim This Car" })).toBeHidden();
    const vehicle = await prisma.vehicle.findUnique({ where: { vin: MEMBER_VIN }, select: { ownerId: true, status: true } });
    expect(vehicle).toEqual({ ownerId: USERS.member.id, status: "CLAIMED" });
    await expect.poll(() => viewerRequests).toBe(2);
  } finally {
    release();
    // Restore the shared synthetic fixture after exercising the real action.
    await prisma.vehicle.update({ where: { vin: MEMBER_VIN }, data: { ownerId: USERS.member.id, status: "CLAIMED" } });
    await prisma.garageItem.upsert({
      where: { userId_modelId: { userId: USERS.member.id, modelId: "e2e-gallardo" } },
      create: { userId: USERS.member.id, modelId: "e2e-gallardo" },
      update: {},
    });
    await prisma.$disconnect();
  }
});

test("VIN favorite is disabled until its delayed owner response resolves without losing Edit Passport", async ({ page }) => {
  await signIn(page, USERS.owner);
  let release!: () => void;
  let captured!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const requestCaptured = new Promise<void>((resolve) => { captured = resolve; });
  let actionsSent = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.headers()["next-action"]) actionsSent += 1;
  });
  await page.route("**/api/account/vehicle-state?**", async (route) => {
    const response = await route.fetch();
    captured();
    await gate;
    await route.fulfill({ response });
  });

  try {
    await page.goto(`/vehicle/${OWNER_VIN}`);
    await requestCaptured;
    const favorite = page.locator(".vehicle-favorite-button");
    await expect(favorite).toBeDisabled();
    await favorite.evaluate((button: HTMLButtonElement) => button.click());
    expect(actionsSent).toBe(0);
    release();
    await expect(page.getByRole("link", { name: "Edit Passport", exact: true })).toBeVisible();
    await expect(favorite).toBeHidden();
  } finally {
    release();
  }
});
