import { expect, test } from "@playwright/test";
import { OWNER_VIN, PASSWORD, USERS } from "./fixtures";

test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
});

test("opens the free assistant from the homepage and completes a guided guest conversation at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await page.getByRole("link", { name: "Ask the Mechanic Assistant" }).click();
  await expect(page.getByRole("heading", { name: "Mechanic Assistant" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);

  await page.getByRole("button", { name: "Add vehicle" }).click();
  const dialog = page.getByRole("dialog", { name: "Vehicle" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("combobox", { name: "Make", exact: true }).fill("ferr");
  await dialog.getByRole("option", { name: "Ferrari", exact: true }).click();
  await dialog.getByRole("option", { name: "F40", exact: true }).click();
  await dialog.getByRole("button", { name: "Use vehicle" }).click();
  await expect(page.getByRole("button", { name: "Edit vehicle: Ferrari F40" })).toBeFocused();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveAttribute("href", "/parts?make=ferrari&model=f40");

  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("My car clicks when I start it");
  await page.getByRole("button", { name: "Get guidance" }).click();
  await expect(page.getByText(/did the engine turn over, click, or stay silent/)).toBeVisible();
  await page.getByRole("textbox", { name: "Your observations" }).fill("It stays silent after the click");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Share these observations with a mechanic" })).toBeVisible();
  await page.getByText("Sources and references").click();
  await expect(page.getByRole("link", { name: "NHTSA recall lookup" })).toBeVisible();
  await page.getByRole("button", { name: "Start a new question" }).click();
  await expect(page.getByRole("textbox", { name: "What’s happening with your car?" })).toBeVisible();
  await page.getByRole("button", { name: "Choose from Garage" }).click();
  await expect(page.getByRole("link", { name: "Sign in to use Garage" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
});

test("uses identity-only VIN lookup and prioritizes immediate safety guidance on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/mechanic");
  await page.getByRole("button", { name: "Add vehicle" }).click();
  const dialog = page.getByRole("dialog", { name: "Vehicle" });
  await dialog.getByRole("button", { name: "Paste VIN" }).click();
  await dialog.getByRole("textbox", { name: "VIN", exact: true }).fill(OWNER_VIN);
  const pending = page.waitForResponse((response) => response.url().endsWith("/api/vin/lookup"));
  await dialog.getByRole("button", { name: "Look up", exact: true }).click();
  const result = await pending;
  expect(result.request().postDataJSON()).toEqual({ vin: OWNER_VIN, identityOnly: true });
  expect(await result.json()).toMatchObject({ make: "Ferrari", model: "F40", year: 1990 });
  expect(result.headers()["cache-control"]).toContain("no-store");
  await dialog.getByRole("button", { name: "Use vehicle" }).click();
  await expect(page.getByRole("button", { name: "Edit vehicle: 1990 Ferrari F40" })).toBeFocused();
  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("There are flames coming from under the hood");
  await page.getByRole("button", { name: "Get guidance" }).click();
  await expect(page.getByRole("heading", { name: "Get away from the vehicle" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);

  await page.goto(`/vehicle/${OWNER_VIN}`);
  await page.getByRole("link", { name: "Ask the mechanic" }).click();
  await expect(page.getByRole("button", { name: "Edit vehicle: 1990 Ferrari F40" })).toBeVisible();
  expect(new URL(page.url()).search).not.toContain(OWNER_VIN);
});

test("Garage selection only applies to the signed-in viewer and disappears after logout", async ({ page }) => {
  await page.goto("/login?returnTo=%2Fmechanic");
  await page.getByRole("textbox", { name: "Username or email" }).fill(USERS.owner.email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login(?:\?|$)/);
  await page.goto("/mechanic");
  await page.getByRole("button", { name: "Choose from Garage" }).click();
  const garage = page.getByRole("combobox", { name: "Garage vehicle" });
  await expect(garage).toBeVisible();
  await expect(garage.getByRole("option", { name: /Gallardo/ })).toHaveCount(0);
  await garage.selectOption("claimed:e2e-owner-vehicle");
  await expect(page.getByRole("button", { name: "Edit vehicle: 1990 Ferrari F40" })).toBeVisible();
  const otherTab = await page.context().newPage();
  await otherTab.goto("/mechanic");
  await otherTab.getByRole("button", { name: "Open account menu" }).click();
  await otherTab.getByRole("menuitem", { name: "Log out", exact: true }).click();
  await expect(page.getByRole("button", { name: "Add vehicle" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Garage vehicle" })).toHaveCount(0);
  await otherTab.close();
});
