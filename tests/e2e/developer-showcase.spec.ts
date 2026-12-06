import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { fixtureDatabase, PASSWORD, USERS } from "./fixtures";

for (const width of [1440, 390]) {
  test(`engineering bench, evidence and usage projection at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto("/developers");
    const bench = page.getByRole("region", { name: "Engineering workbench" });
    await expect(bench).toContainText("24 W");
    await page.screenshot({ path: info.outputPath("showcase.png"), animations: "disabled" });
    await bench.getByLabel("Terminal voltage").fill("12");
    await expect(bench).not.toContainText("24 W");
    await bench.getByRole("button", { name: "Calculate", exact: true }).click();
    await expect(bench).toContainText("36 W");
    await bench.getByText("Evidence and assumptions").click();
    await expect(bench).toContainText("P = V I");
    await bench.getByRole("button", { name: "Hydraulic" }).click();
    await expect(bench).toContainText("100 N");
    await page.getByRole("tab", { name: "Parts & fitment" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: "Mechanical reasoning" })).toBeFocused();
    await page.getByRole("button", { name: "Qualified result" }).click();
    await expect(page.getByRole("tabpanel")).toContainText("battery");
    await page.getByRole("tab", { name: "Vehicle identity" }).click();
    await page.getByLabel("Test API key").fill("invalid-synthetic-key");
    await page.getByRole("button", { name: "Run vehicle resolution" }).click();
    await expect(page.getByRole("tabpanel").getByRole("alert")).toBeVisible();
    await page.getByRole("tab", { name: "Lifetime history" }).click();
    await page.getByRole("button", { name: "Add confirmed history" }).click();
    await expect(page.getByRole("tabpanel")).toContainText("Prepare a two-item draft");
    await page.getByRole("link", { name: "Test a fitment inquiry", exact: true }).click();
    await expect(page.getByRole("region", { name: "Test a fitment inquiry" })).toBeVisible();
    await page.getByLabel("Monthly inquiries").fill("0");
    await expect(page.locator(".show-statement strong")).toHaveText("$750.00");
    await page.getByLabel("Include first-month setup").check();
    await expect(page.locator(".show-statement strong")).toHaveText("$3,250.00");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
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
    await page.goto("/developers/assistant?example=clarify");
    await page.getByRole("button", { name: "Start demo" }).click();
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
