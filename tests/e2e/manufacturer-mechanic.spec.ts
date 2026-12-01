import { expect, test } from "@playwright/test";
import { MEMBER_VIN, OWNER_VIN, PASSWORD, USERS } from "./fixtures";

test.beforeEach(async ({ context, baseURL }) => {
  const port = new URL(baseURL!).port;
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return url.port === port && (url.hostname === "127.0.0.1" || url.hostname.endsWith(".localhost"))
      ? route.continue() : route.abort();
  });
});

test("manufacturer homepage launches the shared assistant with a make locked across model and VIN selection", async ({ page, baseURL }) => {
  const origin = `http://ferrari.localhost:${new URL(baseURL!).port}`;
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto(origin);
  await page.getByRole("link", { name: "Ask the mechanic", exact: true }).click();
  await expect(page).toHaveURL(`${origin}/mechanic`);
  await expect(page.getByRole("heading", { name: "Ferrari Mechanic Assistant" })).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://ferrari.supercardash.com/mechanic");
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveAttribute("href", "/parts?make=ferrari&selectVehicle=1");
  await page.getByText("What this assistant covers", { exact: true }).click();
  await expect(page.getByText(/Vehicle-specific diagnostics are awaiting independent validation/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
  await page.getByRole("button", { name: "Choose Ferrari model" }).click();

  const dialog = page.getByRole("dialog", { name: "Vehicle" });
  await expect(dialog.getByRole("combobox", { name: "Make", exact: true })).toHaveCount(0);
  await dialog.getByRole("combobox", { name: "Model", exact: true }).fill("F40");
  await dialog.getByRole("option", { name: "F40", exact: true }).click();
  await dialog.getByRole("button", { name: "Use vehicle" }).click();
  await expect(page.getByRole("button", { name: "Edit vehicle: Ferrari F40" })).toBeFocused();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveAttribute("href", "/parts?make=ferrari&model=f40");

  await page.getByRole("button", { name: "Edit vehicle: Ferrari F40" }).click();
  await dialog.getByRole("button", { name: "Paste VIN" }).click();
  await dialog.getByRole("textbox", { name: "VIN", exact: true }).fill(MEMBER_VIN);
  await dialog.getByRole("button", { name: "Look up", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("could not be matched to a Ferrari catalog model");
  await expect(dialog.getByRole("button", { name: "Use vehicle" })).toBeDisabled();

  await dialog.getByRole("textbox", { name: "VIN", exact: true }).fill(OWNER_VIN);
  await dialog.getByRole("button", { name: "Look up", exact: true }).click();
  await expect(dialog.getByText(/1990 Ferrari F40/)).toBeVisible();
  await dialog.getByRole("button", { name: "Use vehicle" }).click();
  await expect(page.getByRole("button", { name: "Edit vehicle: 1990 Ferrari F40" })).toBeVisible();
});

test("the same route works for a second make and drops a cross-make prefilling link", async ({ page, baseURL }) => {
  const origin = `http://lamborghini.localhost:${new URL(baseURL!).port}`;
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${origin}/mechanic?modelId=e2e-f40`);
  await expect(page.getByRole("heading", { name: "Lamborghini Mechanic Assistant" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose Lamborghini model" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Edit vehicle.*Ferrari/ })).toHaveCount(0);
  await page.goto(`${origin}/mechanic?modelId=e2e-gallardo&year=2010`);
  await expect(page.getByRole("button", { name: "Edit vehicle: 2010 Lamborghini Gallardo" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveAttribute("href", "/parts?make=lamborghini&model=gallardo");
});

test("the existing Garage endpoint applies make filtering after session authentication", async ({ page }) => {
  expect((await page.request.get("/api/account/garage-cars?make=ferrari")).status()).toBe(401);
  await page.goto("/login?returnTo=%2Fmechanic");
  await page.getByRole("textbox", { name: "Username or email" }).fill(USERS.owner.username);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login(?:\?|$)/);
  const ferrari = await page.request.get("/api/account/garage-cars?make=ferrari");
  expect(ferrari.status()).toBe(200);
  expect((await ferrari.json()).garageCars.map(({ makeSlug }: { makeSlug: string }) => makeSlug)).toEqual(["ferrari"]);
  expect((await (await page.request.get("/api/account/garage-cars?make=lamborghini")).json()).garageCars).toEqual([]);
  expect((await page.request.get("/api/account/garage-cars?make=Ferrari")).status()).toBe(400);
});
