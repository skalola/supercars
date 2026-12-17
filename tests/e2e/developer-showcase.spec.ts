import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { fixtureDatabase, PASSWORD, USERS } from "./fixtures";

for (const [width, height] of [[1440, 900], [390, 844]]) {
  test(`the executive pilot story leads to the demo at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/developers");

    const navigation = page.getByRole("navigation", { name: "Developer platform" });
    for (const label of ["Playground", "Workspace", "API docs"]) {
      await expect(navigation.getByRole("link", { name: label, exact: true })).toBeVisible();
    }
    await expect(page.locator(".site-header")).toBeHidden();

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Adaptive automotive intelligence");
    const hero = page.getByRole("figure", { name: "Sample fitment decision" });
    await expect(hero.getByText("Fitment confirmed", { exact: false })).toBeInViewport();
    await expect(hero).toContainText("Brake package unverified");
    await expect(hero).toContainText("DEMO-458-PAD-A");
    await page.getByRole("link", { name: "See a fitment decision" }).click();
    const brain = page.locator("#brain");
    await expect(brain.getByRole("heading", { name: "Adaptive reasoning" })).toBeVisible();
    await expect(brain).toContainText("Return a supported result");
    await brain.getByRole("button", { name: "Missing context" }).click();
    await expect(brain).toContainText("Ask for the missing detail");
    await brain.getByRole("button", { name: "Conflicting evidence" }).click();
    await expect(brain).toContainText("Hold the recommendation");

    const study = page.locator("#adaptive");
    const workOrder = study.getByRole("region", { name: "Sample work order" });
    const catalog = study.getByRole("region", { name: "Sample catalog application" });
    await expect(study).toContainText("Fitment unresolved");
    await study.getByRole("button", { name: "Check work order F-01" }).click();
    await expect(study).toContainText("Fitment confirmed");
    await expect(workOrder.locator('[data-highlight="true"]')).toContainText("demonstration brake package A");
    await expect(catalog.locator('[data-highlight="true"]')).toContainText("demonstration brake package A");
    await study.getByRole("button", { name: "Add to sample cart" }).click();
    await expect(study.getByRole("status")).toContainText("1 front brake pad set");
    await study.getByRole("button", { name: "F-02 · Package B" }).click();
    await expect(study).toContainText("No verified match for this part");
    await expect(workOrder.locator('[data-highlight="true"]')).toContainText("demonstration brake package B");
    await expect(study.getByRole("button", { name: "Add to sample cart" })).toHaveCount(0);

    const applications = page.locator("#applications");
    for (const audience of ["Automakers", "Parts manufacturers", "Parts retailers"]) {
      await applications.getByRole("button", { name: audience, exact: true }).click();
      await expect(applications.getByRole("button", { name: audience, exact: true })).toHaveAttribute("aria-pressed", "true");
    }

    const demo = page.locator("main > section").last();
    await expect(demo).toHaveAttribute("id", "playground");
    for (const [audience, title, metric] of [
      ["Automakers", "Prioritize maintenance for one certified used vehicle list", "Share of vehicles with an actionable service priority."],
      ["Parts manufacturers", "Check fitment coverage for one part family", "Share of applications left unresolved."],
      ["Parts retailers", "Test a parts counter cart workflow", "Median time to an evidence-backed cart."],
    ]) {
      await demo.getByRole("button", { name: audience, exact: true }).click();
      await expect(demo.getByRole("heading", { name: title })).toBeVisible();
      await expect(demo).toContainText(metric);
    }
    await demo.getByRole("link", { name: "Try the sample inquiry" }).click();
    await expect(page).toHaveURL(/#pilot-demo$/);
    await demo.getByRole("combobox", { name: "Workflow", exact: true }).selectOption("2");
    await demo.getByLabel("Drop a document or choose a file", { exact: false }).setInputFiles({
      name: "retail.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("part_reference,make,model,year,configuration\nDEMO-458-PAD-A,Ferrari,458 Italia,2014,demonstration brake package A"),
    });
    await demo.getByRole("button", { name: "Analyze document" }).click();
    await expect(demo.locator(".play-output")).toContainText("Fitment confirmed");
    await demo.getByRole("button", { name: "Add to draft cart" }).click();
    await expect(demo.locator(".play-output")).toContainText("Draft cart · DEMO-458-PAD-A");
    await demo.getByRole("button", { name: "Guided example" }).click();
    await demo.getByRole("button", { name: "Show recorded result" }).click();
    await expect(demo.locator(".play-output")).toContainText("Confirm the documented");
    await demo.getByRole("button", { name: "Live inquiry", exact: true }).click();
    await demo.getByRole("button", { name: "Run live inquiry" }).click();
    await expect(demo.getByRole("alert")).toContainText("Sign in");

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    await page.screenshot({ path: info.outputPath("executive-pilot.png"), fullPage: true });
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

test("an enterprise pilot signup returns to the selected plan and opens a workspace", async ({ page }) => {
  const db = fixtureDatabase();
  const id = randomUUID();
  const email = `pilot-${id}@supercardash.example`;
  const note = "2020 Honda Civic with factory airbox. I need an engine air filter.";

  try {
    await page.goto("/developers");
    await page.getByRole("link", { name: "Compare plans and sign up" }).click();
    const plans = page.getByRole("region", { name: "Enterprise plans" });
    await expect(plans).toBeVisible();
    await expect(plans.getByText("$149 USD / month")).toBeVisible();
    await expect(plans.getByText("$77.37 per 1M tokens")).toBeVisible();
    await expect(plans.getByRole("list", { name: "Good plan features" }).getByRole("listitem")).toHaveCount(3);
    await expect(plans.getByText("USD / year")).toHaveCount(0);
    await expect(page).toHaveURL(/\/developers#enterprise-plans$/);
    await page.getByRole("link", { name: "Select Better" }).click();
    await expect(page.getByRole("heading", { name: "Better pilot signup" })).toBeVisible();
    await expect(page).toHaveURL(/\/developers\?plan=better#enterprise-signup$/);
    await page.getByRole("link", { name: "Create an account" }).click();
    await page.getByRole("textbox", { name: "Username", exact: true }).fill("pilot" + id.slice(0, 10));
    await page.getByRole("textbox", { name: "Email", exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Confirm password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Create account", exact: true }).click();

    await expect(page).toHaveURL(/\/developers\/setup\?plan=better$/);
    await expect(page.getByRole("heading", { name: "Set up your workspace" })).toBeVisible();
    await page.getByLabel("What type of client are you setting up?").selectOption("parts-retailers");
    await page.getByRole("button", { name: "Set up my workspace" }).click();
    await expect(page).toHaveURL(/\/developers\/setup\?organizationId=/);
    await expect(page.getByRole("heading", { name: "Embed SupercarDash" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Connect your agent" })).toBeVisible();
    const workspaceUrl = page.url();
    await page.getByRole("link", { name: "Open Integration Center" }).click();
    await expect(page.getByRole("region", { name: "Client connection sandbox" })
      .getByRole("link", { name: "Open sandbox integrations" })).toHaveAttribute("href", "http://127.0.0.1:4180/integrations");
    await page.goto(workspaceUrl);
    for (const [label] of [
      ["Vehicle manufacturers", "vehicle:resolve"],
      ["Dealers", "vehicle:resolve"],
      ["Parts suppliers", "fitment:evaluate"],
      ["Repair shops", "maintenance:read"],
      ["Parts retailers", "parts:enquiry:execute"],
    ]) {
      await page.getByRole("navigation", { name: "Setup guides" }).getByRole("link", { name: label, exact: true }).click();
      if (label !== "Parts retailers") {
        await expect(page.getByLabel("What type of client are you setting up?")).toHaveValue(
          ({"Vehicle manufacturers":"vehicle-manufacturers",Dealers:"dealers","Parts suppliers":"parts-manufacturers","Repair shops":"service-platforms"} as Record<string,string>)[label]);
        await page.goto(workspaceUrl);
      }
      await expect(page.getByRole("region", { name: "Connect your agent" })).toContainText("parts:enquiry:execute");
    }
    const anonymous = await page.context().browser()!.newContext();
    try {
      const guest = await anonymous.newPage();
      await guest.goto(workspaceUrl);
      await expect(guest.getByRole("heading", { name: "Sign in to set up your workspace" })).toBeVisible();
      await expect(guest.getByRole("heading", { name: "Parts pilot test key" })).toHaveCount(0);
    } finally {
      await anonymous.close();
    }
    const foreign = await page.request.get("/developers/setup?organizationId=e2e-unassigned-workspace");
    expect(foreign.status()).toBe(404);
    await page.getByRole("link", { name: "Open sample workspace" }).click();
    await expect(page).toHaveURL(/\/developers\/assistant\?organizationId=/);
    const composer = page.getByRole("textbox", { name: "Ask about a part" });
    await expect(composer).toBeVisible();
    await page.getByLabel("Add a .txt note or drop it into the inquiry").setInputFiles({
      name: "work-order.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(note),
    });
    await expect(composer).toHaveValue(note);
    await expect(page.getByText("Note added to the draft. Review it before sending.")).toBeVisible();

    const user = await db.user.findUniqueOrThrow({ where: { email }, select: { id: true } });
    expect(await db.enterpriseOrganization.count({ where: { memberships: { some: { userId: user.id } } } })).toBe(1);
  } finally {
    const user = await db.user.findUnique({ where: { email }, select: { id: true } });
    if (user) {
      await db.enterpriseOrganization.deleteMany({ where: { memberships: { some: { userId: user.id } } } });
      await db.user.delete({ where: { id: user.id } });
    }
    await db.$disconnect();
  }
});
