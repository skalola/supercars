import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { fixtureDatabase, PASSWORD, USERS } from "./fixtures";

for (const [width, height] of [
  [1440, 900],
  [1920, 1080],
  [1280, 800],
  [768, 1024],
  [390, 844],
]) {
  test(`the developer narrative and controls work at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/developers");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("knows how a vehicle has changed");
    await page.locator(".vehicle-hero img").evaluate(async (el) => {
      await (el as HTMLImageElement).decode();
    });
    await page.screenshot({ path: info.outputPath("initial.png") });
    const photo = page.locator(".application-spread img");
    await photo.scrollIntoViewIfNeeded();
    await photo.evaluate((el) => (el as HTMLImageElement).decode());
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath("full.png"), fullPage: true });
    const nav = page.getByRole("navigation", { name: "Showcase sections" });
    await nav.scrollIntoViewIfNeeded();
    if (width <= 900) {
      await nav.locator("summary").click();
      await page.screenshot({ path: info.outputPath("navigation.png") });
    }
    await nav.getByRole("link", { name: "Vehicle resolution" }).click();
    await expect(nav.locator('a[aria-current="location"]').first()).toHaveAttribute("href", "#vehicle");
    const identity = page.locator("#vehicle");
    await identity.getByRole("button", { name: "Powertrain" }).click();
    await expect(identity).toContainText("2017 Acura NSX");
    await identity.screenshot({ path: info.outputPath("vehicle.png") });
    const lifetime = page.locator("#lifetime");
    await lifetime.getByRole("button", { name: "Removal" }).click();
    await expect(lifetime).toContainText("Replacement unknown");
    await lifetime.screenshot({ path: info.outputPath("timeline.png") });
    const fit = page.locator("#fitment");
    await fit.getByRole("button", { name: "Suspension", exact: true }).click();
    await expect(fit).toContainText("Applicability unknown");
    await fit.screenshot({ path: info.outputPath("fitment.png") });
    await fit.getByRole("button", { name: "Brake pads", exact: true }).click();
    await fit.getByRole("button", { name: "Package A", exact: true }).click();
    await expect(fit.locator(".part-row").first()).toContainText("SUPPORTED");
    await fit.screenshot({ path: info.outputPath("clarification.png") });
    await fit.getByRole("button", { name: "Other equipment" }).click();
    await expect(fit.locator(".part-row").first()).toContainText("UNKNOWN");
    const verify = page.locator("#verification");
    await verify.getByRole("button", { name: "Duplicate record" }).click();
    await expect(verify).toContainText("Duplicate source record ID");
    await verify.getByText("Inspect source records").click();
    await verify.screenshot({ path: info.outputPath("verification.png") });
    const adaptive = page.locator("#adaptive");
    await adaptive.getByRole("button", { name: "Updated state" }).click();
    await expect(adaptive.locator(".adaptive-flow")).toContainText("SUPPORTED");
    const apps = page.locator("#applications");
    await apps.getByRole("button", { name: "Parts manufacturers" }).click();
    await expect(apps).toContainText("Make catalog fitment more precise");
    await apps.getByRole("button", { name: "Parts retailers" }).click();
    await expect(apps).toContainText("Carry the fitment decision into a quote");
    await expect(page.locator(".chapters > section").last()).toHaveAttribute("id", "playground");
    await apps.screenshot({ path: info.outputPath("application.png") });
    if (width <= 900) {
      const summary = nav.locator("summary");
      await expect(summary).toBeInViewport();
      expect(
        await summary.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
        }),
      ).toBeTruthy();
      await summary.focus();
      await page.keyboard.press("Enter");
      await expect(nav.getByRole("link", { name: "Overview" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(summary).toBeFocused();
    }
    if (width > 900) await page.screenshot({ path: info.outputPath("navigation.png") });
    const metrics = page.locator("#benchmarks");
    await metrics.getByRole("button", { name: "Text tokens" }).click();
    await expect(metrics).toContainText("Reported input");
    const play = page.locator("#playground");
    await play.getByRole("button", { name: "Show recorded result" }).click();
    await expect(play.locator(".play-output")).toContainText("Confirm the documented");
    await play.getByRole("button", { name: "Live inquiry", exact: true }).click();
    await play.getByRole("button", { name: "Run live inquiry" }).click();
    await expect(play.getByRole("alert")).toContainText("Sign in");
    await play.locator(".embedded-play").screenshot({ path: info.outputPath("error.png") });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    if (width === 1440) {
      const cap = page.locator("#capabilities");
      await cap.getByRole("button", { name: "Replay" }).click();
      await cap.getByRole("button", { name: "Pause" }).click();
      await expect(cap.getByRole("button", { name: "Resume" })).toBeEnabled();
      await cap.getByRole("button", { name: "Reset" }).click();
      await expect(cap).toContainText("0 / 3");
      await cap.getByText("Workshop investigation and engineering tools").click();
      const bench = page.getByRole("region", { name: "Engineering workbench" });
      await bench.getByLabel("Terminal voltage").fill("12");
      await bench.getByRole("button", { name: "Calculate", exact: true }).click();
      await expect(bench).toContainText("36 W");
      await cap.getByRole("button", { name: "Qualified result" }).click();
      await expect(cap).toContainText("battery");
      await page.getByText("Licensing and usage estimator").click();
      await page.getByLabel("Monthly inquiries").fill("0");
      await expect(page.locator(".show-statement strong")).toHaveText("$750.00");
      await page.getByText("API examples in three languages").click();
      await page.locator("#integration").getByRole("button", { name: "Python" }).click();
      await expect(page.locator("#integration pre")).toContainText("urllib.request");
      await play.getByRole("link", { name: /Credentialed VIN sandbox/ }).click();
      await page.getByLabel("Test API key").fill("invalid-synthetic-key");
      await page.getByRole("button", { name: "Run vehicle resolution" }).click();
      await expect(page.locator(".developer-json").getByRole("alert")).toBeVisible();
    }
  });
}

test("an authenticated retailer resolves a clarification in the same workspace and opens the evidence", async ({
  page,
}, info) => {
  const db = fixtureDatabase();
  const id = randomUUID();
  const email = `showcase-${id}@supercardash.example`;
  const { passwordHash } = await db.user.findUniqueOrThrow({
    where: { id: USERS.member.id },
    select: { passwordHash: true },
  });
  await db.user.create({
    data: { id, email, username: "retailer" + id.slice(0, 6), name: "Retailer demo", passwordHash },
  });
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/login?returnTo=%2Fdevelopers%2Fassistant");
    await page.getByRole("textbox", { name: "Username or email" }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).not.toHaveURL(/\/login(?:\?|$)/);
    await page.goto("/developers#playground");
    const play = page.locator("#playground");
    await play.getByRole("button", { name: "Live inquiry", exact: true }).click();
    await play.getByLabel("Sample scenario").selectOption("0");
    let release!: () => void;
    const available = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(
      "**/api/account/enterprise-parts-enquiries?*",
      async (route) => {
        await available;
        await route.continue();
      },
      { times: 1 },
    );
    const request = page.waitForRequest(
      (r) => r.method() === "POST" && r.url().includes("/api/account/enterprise-parts-enquiries"),
    );
    await play.getByRole("button", { name: "Run live inquiry" }).click();
    await request;
    await play.screenshot({ path: info.outputPath("loading.png") });
    release();
    await expect(play.locator(".play-output h3")).toBeVisible();
    await play.getByText("Response JSON").click();
    await expect(play.locator(".play-output pre")).toContainText("runId");
    await play.getByText("Response JSON").click();
    await play.getByText("Evidence references", { exact: true }).click();
    await play.locator(".embedded-play").screenshot({ path: info.outputPath("success.png") });
    await play.getByLabel("Sample scenario").selectOption("2");
    let resume!: () => void;
    const held = new Promise<void>((resolve) => {
      resume = resolve;
    });
    await page.route(
      "**/api/account/enterprise-parts-enquiries?*",
      async (route) => {
        await held;
        await route.abort().catch(() => {});
      },
      { times: 1 },
    );
    const first = page.waitForRequest(
      (r) => r.method() === "POST" && r.url().includes("/api/account/enterprise-parts-enquiries"),
    );
    await play.getByRole("button", { name: "Run live inquiry" }).click();
    const original = await first;
    await play.getByRole("button", { name: "Cancel", exact: true }).click();
    resume();
    await expect(play.getByRole("alert")).toContainText("Stopped waiting");
    const second = page.waitForRequest(
      (r) => r.method() === "POST" && r.url().includes("/api/account/enterprise-parts-enquiries"),
    );
    await play.getByRole("button", { name: "Retry inquiry" }).click();
    expect((await second).headers()["idempotency-key"]).toBe(original.headers()["idempotency-key"]);
    await expect(play.locator(".play-output h3")).toBeVisible();

    await page.goto("/developers/assistant?example=clarify");
    const startDemo = page.getByRole("button", { name: "Start demo" });
    if (await startDemo.isVisible()) await startDemo.click();
    const send = page.getByRole("button", { name: "Submit inquiry" });
    await expect(page.getByRole("textbox", { name: "Ask about a part" })).toHaveValue(
      "I need four front brake pads for a 2014 Ferrari 458 Italia. OEM only.",
    );
    await send.click();
    const clarification = page.getByRole("textbox", { name: "Your clarification" });
    await expect(clarification).toBeVisible();
    const conversationId = new URL(page.url()).searchParams.get("conversationId");
    expect(conversationId).toBeTruthy();
    await clarification.fill("demonstration brake package A");
    await send.click();
    await expect(page.locator(".assistant-thread")).toContainText(/proposed basket is ready for review/i);
    await expect(page.locator(".assistant-thread")).toContainText("DEMO-458-PAD-A");
    await expect(page.getByRole("button", { name: "Prepare draft quote" })).toBeVisible();
    await expect(page.getByLabel("Customer reply draft")).toHaveCount(0);
    await page.getByRole("button", { name: "View evidence" }).last().click();
    await expect(page.getByRole("complementary", { name: "Inquiry evidence" })).toBeVisible();
    const panel = page.getByRole("complementary", { name: "Inquiry evidence" });
    await panel.getByText("Application records", { exact: true }).first().click();
    await expect(panel).toContainText("synthetic-demo-458-pad-a");
    expect(new URL(page.url()).searchParams.get("conversationId")).toBe(conversationId);
    await page.screenshot({ path: info.outputPath("retailer-evidence.png"), animations: "disabled" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Close evidence" }).click();
    const jump = page.getByRole("button", { name: "Jump to latest" });
    if (await jump.isVisible()) await jump.click();
    await expect(send).toBeInViewport();
    await page.screenshot({ path: info.outputPath("retailer-mobile.png"), animations: "disabled" });
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { memberships: { some: { userId: id } } } });
    await db.user.delete({ where: { id } });
    await db.$disconnect();
  }
});
