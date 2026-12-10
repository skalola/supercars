import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { fixtureDatabase, PASSWORD, USERS } from "./fixtures";

for (const [width, height] of [[1440, 900], [820, 1024], [390, 844]]) {
  test(`buyers can inspect configuration and evaluate a pilot at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/developers");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Every car. Every part. Every service.");
    await expect(page.locator(".site-header")).toBeHidden();
    const nav = page.getByRole("navigation", { name: "Developer platform" });
    for (const label of ["Sandbox", "API", "Docs", "Pricing"]) {
      await expect(nav.getByRole("link", { name: label, exact: true })).toBeVisible();
    }
    await expect(nav.getByRole("link", { name: /^(Workflow|Guided pilot)$/ })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Sandbox" })).toHaveAttribute("href", "/developers/assistant");
    const header = page.locator(".home-header");
    const signIn = header.getByRole("link", { name: "Sign in", exact: true });
    await expect(signIn).toHaveAttribute("href", "/login?returnTo=%2Fdevelopers");
    const signInBounds = (await signIn.boundingBox())!;
    const pilotBounds = (await header.getByRole("link", { name: "Try now" }).boundingBox())!;
    expect(signInBounds.x).toBeGreaterThanOrEqual(pilotBounds.x + pilotBounds.width);

    const hero = page.locator("#overview");
    await expect(hero.getByText("Automotive intelligence through one conversation.")).toBeVisible();
    await expect(hero.getByRole("img", { name: "Red Ferrari 458 Italia" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Adaptive Automotive Intelligence", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Business Solutions", exact: true })).toHaveCount(0);
    await expect(hero.getByRole("tabpanel")).toHaveCount(1);

    const workspace = page.getByRole("tabpanel");
    const tabs = page.getByRole("tablist", { name: "Agent experiences" });
    const chooseScenario = (label: string) => width <= 599
      ? page.getByRole("combobox", { name: "Choose scenario" }).selectOption({ label })
      : tabs.getByRole("tab", { name: label, exact: true }).click();
    await expect(workspace.getByText(/I found the factory record/)).toBeVisible();
    await expect(workspace.getByRole("button", { name: /conversation/ })).toHaveCount(0);
    await chooseScenario("Vehicle");
    await workspace.getByRole("button", { name: "Configuration", exact: true }).click();

    const configuration = page.getByRole("region", { name: "Vehicle configuration explorer" });
    await configuration.getByRole("button", { name: "Engine", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(configuration.getByRole("img", { name: /engine highlighted/ })).toBeVisible();
    await configuration.getByRole("button", { name: "Modified vehicle", exact: true }).click();
    await expect(configuration).toContainText("Aftermarket front brake kit");
    await configuration.getByRole("button", { name: "Engine-swapped vehicle" }).click();
    await expect(configuration).toContainText("Donor engine assembly");

    await workspace.getByRole("link", { name: "Check maintenance" }).click();
    await workspace.getByRole("button", { name: "Past service" }).click();
    await expect(workspace).toContainText("Filter replaced");
    await workspace.getByRole("button", { name: "Upcoming service" }).click();
    await expect(workspace).toContainText("Next Recommended Service");
    await expect(workspace.getByRole("combobox", { name: "Business context" })).toHaveCount(0);
    const audiences = page.getByRole("group", { name: "Enterprise audiences" });
    for (const [label, outcome] of [
      ["Parts retailers", "Draft cart"],
      ["Service shops", "Separate technician sign-off"],
      ["Dealers & manufacturers", "Evidence gap"],
      ["Automotive platforms", "Powered by SupercarDash"],
    ]) {
      await audiences.getByRole("button", { name: label }).click();
      const workflow = page.locator("#enterprise-integration-flow");
      await expect(workflow).toContainText(outcome);

      await expect(workflow.getByText("Authenticated API · Example integration", { exact: true })).toBeVisible();
      await expect(workflow.getByText("Client application", { exact: true })).toBeVisible();
      await expect(workflow.getByText("From your systems", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Connected to your agent" }).click();
      await expect(workflow.getByText("Client’s agent", { exact: true })).toBeVisible();
      await expect(workflow.getByText("Structured result from SupercarDash", { exact: true })).toBeVisible();
      await expect(workflow).toContainText(outcome);
      await page.getByRole("button", { name: "Embedded in your app" }).click();
    }

    await chooseScenario("Parts");
    await workspace.getByRole("button", { name: "Factory brakes" }).click();
    await chooseScenario("Repair");
    await expect(workspace.getByRole("list", { name: "Repair requirements" })).toContainText("4 × Front brake pads");
    await workspace.getByRole("link", { name: "Book service" }).click();
    await expect(workspace).toContainText("SCD-458-BR01");
    await chooseScenario("Parts");
    await workspace.getByRole("button", { name: "Configuration unknown" }).click();
    await expect(workspace.getByText("Check the build record or ask the shop to identify the installed brake package before ordering.", { exact: true })).toBeVisible();
    await workspace.getByRole("button", { name: "Steel conversion" }).click();
    await expect(workspace.getByText("Supplier application required for the conversion.")).toBeVisible();
    await chooseScenario("Service");
    await expect(workspace).not.toContainText("$958.00");
    await expect(workspace).toContainText("I can’t use an unverified basket for the quote.");
    await chooseScenario("Parts");
    await workspace.getByRole("button", { name: "Factory brakes" }).click();
    await expect(workspace.getByText("Apex Heritage Parts", { exact: true })).toBeVisible();
    await expect(workspace.getByText("Cornerline Motorsport Supply", { exact: true })).toBeVisible();
    await workspace.getByRole("button", { name: "Select Aftermarket example" }).click();
    const selectedOffer = workspace.locator(".reply-offer-card[data-selected=true]");
    await expect(selectedOffer).toContainText("Cornerline Motorsport Supply");
    await expect(workspace.getByRole("button", { name: "Add to draft cart" })).toHaveCount(1);
    await selectedOffer.getByRole("button", { name: "Add to draft cart" }).click();
    const cart = workspace.getByRole("list", { name: "Cart items" });
    expect(await cart.locator("li > strong").evaluateAll(lines => lines.reduce((sum, line) => sum + Number(line.textContent?.replace(/[^0-9.]/g, "")), 0))).toBe(298);
    await workspace.getByRole("link", { name: "Find a service shop" }).click();
    await expect(workspace).toContainText("SCD-458-BR01");
    await workspace.getByRole("button", { name: "Saturday 9" }).click();
    const appointmentTimes = workspace.getByRole("group", { name: "Appointment times, Eastern time" });
    await expect(appointmentTimes.getByRole("button")).toHaveText(["9:00 a.m.", "11:30 a.m."]);
    await appointmentTimes.getByRole("button", { name: "11:30 a.m.", exact: true }).click();
    await expect(workspace.getByRole("combobox")).toHaveCount(0);
    await workspace.getByRole("button", { name: "Review appointment" }).click();
    await expect(workspace.locator("[data-product=booking]")).toContainText("Saturday, January 9, 2027 · 11:30 a.m. ET");
    await expect(workspace).toContainText("$298.00 draft parts subtotal");
    await expect(workspace).toContainText("No request sent.");
    await chooseScenario("History");
    await expect(workspace).toContainText("technician sign-off");

    await page.goto("/developers/playground?mode=pilot");
    const pilot = page.locator(".guided-pilot");
    await expect(page).toHaveURL(/\/developers\/playground\?mode=pilot$/);
    const calls: string[] = [];
    page.on("request", (request) => { if (request.url().includes("/api/v1/")) calls.push(request.url()); });
    await pilot.getByLabel("Sample vehicle").selectOption({ label: "2018 Ferrari 488 GTB" });
    await pilot.getByRole("button", { name: "Next · Configuration" }).click();
    await pilot.getByRole("button", { name: "Next · Job" }).click();
    await pilot.getByRole("button", { name: "Scheduled maintenance" }).click();
    await expect(pilot.getByText("Filter service due · 800 mi past interval")).toBeVisible();
    await pilot.getByRole("button", { name: "Confirmed brake repair" }).click();
    await pilot.getByRole("button", { name: "Next · Fitment" }).click();
    await expect(pilot.getByText("Which brake package is installed?")).toBeVisible();
    await pilot.getByRole("button", { name: "Use the installer work order" }).click();
    await expect(pilot.getByText("Catalog supports the selected parts")).toBeVisible();
    await expect(pilot.getByRole("region", { name: "Sample part candidates" })).toContainText("Selected");
    await pilot.getByRole("button", { name: "Next · Basket" }).click();
    await expect(pilot.getByText("Stock confirmation needed", { exact: true })).toBeVisible();
    await expect(pilot.getByText(/Brake cleaner · consumable/)).toBeVisible();
    await pilot.getByRole("button", { name: "Next · Draft quote" }).click();
    await expect(pilot.getByRole("button", { name: "Prepare draft quote" })).toHaveCount(0);
    await pilot.getByRole("button", { name: "Prepare stock request" }).click();
    await pilot.getByRole("button", { name: "Next · Review" }).click();
    await expect(pilot.getByText("Awaiting a completion record")).toBeVisible();

    await pilot.getByLabel("Sample vehicle").selectOption({ label: "2014 Ferrari 458 Italia" });
    await expect(pilot.getByRole("heading", { name: "Vehicle identity" })).toBeVisible();
    await pilot.getByRole("button", { name: "Configuration", exact: true }).click();
    await pilot.getByRole("button", { name: "Modified · R02" }).click();
    await expect(pilot.getByText("Sample steel brake conversion").first()).toBeVisible();
    await pilot.getByRole("button", { name: "Fitment", exact: true }).click();
    await expect(pilot.getByText("No verified parts for this conversion")).toBeVisible();
    await pilot.getByRole("button", { name: "Configuration", exact: true }).click();
    await pilot.getByRole("button", { name: "Factory · R01" }).click();
    await pilot.getByRole("button", { name: "Draft quote", exact: true }).click();
    await pilot.getByRole("button", { name: "Prepare draft quote" }).click();
    await expect(pilot.getByText("$958.00 sample parts subtotal · approval required")).toBeVisible();
    await pilot.getByRole("button", { name: "Next · Review" }).click();
    await pilot.getByRole("button", { name: "Review sample completion record" }).click();
    await expect(pilot.getByText("Verified sample outcome")).toBeVisible();
    await pilot.getByRole("button", { name: "Restart pilot" }).click();
    await expect(pilot.getByRole("heading", { name: "Vehicle identity" })).toBeVisible();
    expect(calls).toEqual([]);

    await page.goto("/developers/playground?mode=documents&sample=retailer#pilot-demo");
    const demo = page.locator("#pilot-demo");
    await expect(demo.getByRole("combobox", { name: "Workflow", exact: true })).toHaveValue("2");
    await demo.getByLabel("Drop a document or choose a file", { exact: false }).setInputFiles({
      name: "retail.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("part_reference,make,model,year,configuration\nDEMO-458-PAD-A,Ferrari,458 Italia,2014,demonstration brake package A"),
    });
    await demo.getByRole("button", { name: "Analyze document" }).click();
    await expect(demo.locator(".play-output")).toContainText("Fitment confirmed");
    await demo.getByRole("button", { name: "Add to draft cart" }).click();
    await expect(demo.locator(".play-output")).toContainText("Draft cart · DEMO-458-PAD-A");

    await page.goto("/developers#agent-integration");
    await expect(page.locator(".agent-replay-conversation")).toHaveCount(1);
    await expect(page.getByRole("heading", { name: "Your business. Our intelligence." })).toHaveCount(0);
    await expect(page.locator("#agent-integration")).toBeInViewport();
    await expect(page.getByRole("link", { name: "Get Free", exact: true })).toHaveAttribute("href", "https://supercardash.com/mechanic");
    const developerNav = page.getByRole("navigation", { name: "Developer platform" });
    await expect(developerNav.getByRole("link", { name: "API", exact: true })).toHaveAttribute("href", "/developers/playground?mode=api");
    await expect(developerNav.getByRole("link", { name: "Docs", exact: true })).toHaveAttribute("href", "/developers/docs");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    await page.goto("/developers");
    await page.screenshot({ path: info.outputPath("commerce-homepage.png"), fullPage: true });
  });
}

test("the agent autoplays in view and updates the sample outcome", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const writes: string[] = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname.startsWith("/api/v1/") || !["GET", "HEAD"].includes(request.method())) writes.push(request.url());
  });
  await page.goto("/developers#integration");
  const tabs = page.getByRole("tablist", { name: "Agent experiences" });
  const workspace = page.getByRole("tabpanel");
  const active = page.locator('[data-agent-playing="true"]');
  const firstPrompt = workspace.locator('[data-speaker="customer"] .agent-turn-content').first();
  const promptRight = () => firstPrompt.evaluate(node => node.getBoundingClientRect().right);
  const openingRight = await promptRight();
  expect(await workspace.getByRole("region", { name: "Scrollable conversation" }).evaluate(node => node.scrollTop)).toBe(0);
  await expect(workspace.locator(active)).toHaveCount(1);
  await workspace.getByRole("button", { name: "Pause messages" }).click();
  await expect(workspace.getByRole("button", { name: "Resume messages" })).toBeVisible();
  await workspace.getByRole("button", { name: "Resume messages" }).click();
  const thread = workspace.getByRole("list", { name: "Agent conversation" });
  await expect(thread.locator(":scope > li")).toHaveCount(4);
  expect(Math.abs(await promptRight() - openingRight)).toBeLessThan(1);
  await expect(thread.locator(":scope > li[data-speaker=assistant] [data-product=passport]")).toHaveCount(1);
  await expect(thread.locator(":scope > li").nth(2)).toContainText("Has anything been changed");
  await expect(thread.locator(":scope > li[data-speaker=assistant] [data-product=configuration]")).toHaveCount(1);
  await expect(workspace.getByRole("button", { name: /Replay conversation|Play conversation|Pause messages/ })).toHaveCount(0);
  await tabs.getByRole("tab", { name: "History" }).click();
  await expect(workspace).toContainText("Configuration record updated");
  await tabs.getByRole("tab", { name: "Vehicle" }).click();
  await expect(thread.locator(":scope > li")).toHaveCount(4);
  await expect(workspace.locator(active)).toHaveCount(0);
  await expect.poll(() => workspace.getByRole("region", { name: "Scrollable conversation" }).evaluate(node => node.scrollTop)).toBe(0);
  await page.goto("/developers?sample=direct#ecosystem");
  await expect(tabs.getByRole("tab", { name: "Service" })).toHaveAttribute("aria-selected", "true");
  await workspace.getByRole("button", { name: "Review appointment" }).click();
  await expect(workspace).toContainText("No request sent.");
  expect(await active.count()).toBeLessThanOrEqual(1);
  expect(writes).toEqual([]);
});

test("the fixed workspace follows playback without shifting surrounding sections", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/developers");
  const panel = page.getByRole("tabpanel");
  const tabs = page.getByRole("tablist", { name: "Agent experiences" });
  const composer = panel.locator(".demo-agent-composer");
  const viewport = panel.getByRole("region", { name: "Scrollable conversation" });

  const dimensions = () => page.evaluate(() => {
    const rect = (selector: string) => {
      const { y, height, width } = document.querySelector(selector)!.getBoundingClientRect();
      return [y + window.scrollY, height, width].map(Math.round);
    };
    return [rect(".unified-agent-shell"), rect(".unified-agent-nav"), rect(".full-agent-header"),
      rect(".demo-agent-composer"), rect("#use-cases"), rect("#pricing")];
  });
  await expect(composer).toBeInViewport();
  const initial = await dimensions();
  await expect(panel).toContainText("Has anything been changed from the factory setup?");
  expect(await dimensions()).toEqual(initial);

  await tabs.getByRole("tab", { name: "Parts" }).click();
  const startingScroll = await page.evaluate(() => window.scrollY);
  await panel.getByRole("button", { name: "Factory brakes" }).click();
  await panel.getByRole("button", { name: "Add to draft cart" }).click();
  await expect(panel.locator("[data-product=cart]")).toHaveCount(1);
  expect(await dimensions()).toEqual(initial);
  await expect.poll(() => viewport.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
  expect(await dimensions()).toEqual(initial);
  expect(await page.evaluate(() => window.scrollY)).toBe(startingScroll);

  await viewport.hover();
  await page.mouse.wheel(0, -1700);
  await expect(panel.getByRole("button", { name: "Jump to latest" })).toBeVisible();
  await expect.poll(() => viewport.evaluate(node => node.scrollTop)).toBeLessThan(120);
  await panel.getByRole("button", { name: "Jump to latest" }).click();
  await expect.poll(() => viewport.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
  await expect(composer.locator("input, textarea, button, a, [contenteditable]")).toHaveCount(0);
  await expect(composer).toHaveAttribute("aria-hidden", "true");
});

test.describe("touch conversation workspace", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("the customer aligns right and tapping the composer cannot activate a keyboard", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/developers");
    const panel = page.getByRole("tabpanel");
    const thread = panel.getByRole("list", { name: "Agent conversation" });
    const customer = thread.locator(":scope > li[data-speaker=customer]").first();
    const agent = thread.locator(":scope > li[data-speaker=assistant]").first();
    await expect(agent.locator("[data-product=passport]")).toBeVisible();
    const customerBox = (await customer.locator(".agent-turn-content").boundingBox())!;
    const agentBox = (await agent.boundingBox())!;
    expect(customerBox.x).toBeGreaterThan(agentBox.x);
    expect(Math.abs(customerBox.x + customerBox.width - agentBox.x - agentBox.width)).toBeLessThan(1);
    await expect(panel.getByText("Product demonstration", { exact: true })).toHaveCount(1);
    await expect(panel.getByRole("textbox")).toHaveCount(0);
    const composer = panel.locator(".demo-agent-composer");
    await expect(composer).toBeInViewport();
    await expect(composer).toHaveAttribute("aria-hidden", "true");
    const box = (await composer.boundingBox())!;
    const before = await page.evaluate(() => window.visualViewport?.height);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    expect(await page.evaluate(() => document.activeElement?.matches("input, textarea, [contenteditable]"))).toBe(false);
    expect(await page.evaluate(() => window.visualViewport?.height)).toBe(before);
    await expect(page.getByRole("navigation", { name: "Developer platform" }).getByRole("link", { name: "Sandbox" })).toHaveAttribute("href", "/developers/assistant");
  });
});

test("developer pages share the homepage navigation and its actions", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  const header = page.getByRole("banner");
  const mainNav = header.getByRole("navigation", { name: "Developer platform" });
  const activeLink = mainNav.locator("a[aria-current]");
  const signIn = header.getByRole("link", { name: "Sign in", exact: true });

  for (const [path, selected] of [
    ["", null], ["/assistant", "Sandbox"], ["/playground?mode=api", "API"], ["/console", null], ["/docs", "Docs"],
  ] as const) {
    await page.goto(`/developers${path}`);
    await expect(header).toHaveCount(1);
    await expect(header).toHaveCSS("position", "sticky");
    await expect(mainNav.getByRole("link")).toHaveText(["Sandbox", "API", "Docs", "Pricing"]);
    if (selected) {
      await expect(activeLink).toHaveText(selected);
      await expect(activeLink).toHaveCSS("background-color", "rgb(200, 34, 56)");
      await expect(activeLink).toHaveCSS("color", "rgb(255, 255, 255)");
    } else {
      await expect(activeLink).toHaveCount(0);
    }
    await expect(header.getByRole("link", { name: "SupercarDash main site" })).toHaveAttribute("href", "https://supercardash.com");
    await expect(header.getByRole("link", { name: "SupercarDash Developers", exact: true })).toHaveAttribute("href", "/developers");
    await expect(signIn).toHaveAttribute("href", `/login?${new URLSearchParams({ returnTo: `/developers${path}` })}`);
    const signInBounds = (await signIn.boundingBox())!;
    const pilotBounds = (await header.getByRole("link", { name: "Try now" }).boundingBox())!;
    expect(signInBounds.x).toBeGreaterThanOrEqual(pilotBounds.x + pilotBounds.width);
    expect(signInBounds.x + signInBounds.width).toBeLessThanOrEqual(320);
  }

  await header.getByRole("link", { name: "Skip to content" }).press("Enter");
  await expect(page.locator("#developer-content")).toBeFocused();
  await header.getByRole("link", { name: "Try now" }).click();
  await expect(page).toHaveURL(/\/developers\/playground\?mode=pilot$/);
  await expect(page.getByRole("heading", { name: "Follow one vehicle from record to outcome." })).toBeInViewport();
  await mainNav.getByRole("link", { name: "Pricing" }).click();
  await expect(page).toHaveURL(/\/developers#pricing$/);
  await expect(page.locator("#pricing").getByRole("heading", { name: "Free", exact: true })).toBeInViewport();
  await expect(activeLink).toHaveText("Pricing");
  await expect(activeLink).toHaveCSS("background-color", "rgb(200, 34, 56)");
  await expect(activeLink).toHaveCSS("color", "rgb(255, 255, 255)");
  await page.getByRole("contentinfo").getByRole("link", { name: "Vehicle configuration" }).click();
  await expect(activeLink).toHaveCount(0);
  await page.goBack();
  await expect(activeLink).toHaveText("Pricing");
});

test("the six workspace tabs switch one panel and support mobile keyboard navigation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const tabs = page.getByRole("tablist", { name: "Agent experiences" });
  const panel = page.getByRole("tabpanel");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/developers#integration");
  await expect(tabs).toHaveCSS("position", "static");
  await expect(tabs.getByRole("tab")).toHaveText(["Vehicle", "Maintenance", "Repair", "Parts", "Service", "History"]);
  const shellWidth = (await page.locator(".unified-agent-shell").boundingBox())!.width;
  const panelWidth = (await panel.boundingBox())!.width;
  expect(panelWidth / shellWidth).toBeGreaterThan(.79);
  expect(panelWidth / shellWidth).toBeLessThan(.86);
  await tabs.getByRole("tab", { name: "Maintenance" }).click();
  await expect(page).toHaveURL(/#capabilities$/);
  await expect(panel.getByRole("heading", { name: "Turn vehicle history into service opportunities." })).toBeVisible();
  await page.goBack();
  await expect(tabs.getByRole("tab", { name: "Vehicle" })).toHaveAttribute("aria-selected", "true");
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/developers#job-basket");
  const selector = page.getByRole("combobox", { name: "Choose scenario" });
  await expect(selector.locator("option:checked")).toHaveText("Parts");
  await expect(selector.getByRole("option")).toHaveText(["Vehicle", "Maintenance", "Repair", "Parts", "Service", "History"]);
  const composerBox = (await panel.locator(".demo-agent-composer").boundingBox())!;
  const workspaceBox = (await page.locator(".unified-agent-shell").boundingBox())!;
  expect(Math.abs(composerBox.y + composerBox.height - workspaceBox.y - workspaceBox.height)).toBeLessThanOrEqual(1);
  await expect(tabs).toHaveCount(0);
  await selector.focus();
  await expect(selector).toBeFocused();
  await selector.selectOption({ label: "History" });
  await expect(page).toHaveURL(/#brain$/);
  await expect(panel.getByRole("heading", { name: "Every service becomes part of the car." })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await expect(panel.getByRole("list", { name: "Agent conversation" })).toHaveCount(1);
});

test("the main site and developer portal share a footer with links to the right host", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/developers");
  const footer = page.getByRole("contentinfo");
  const links = footer.getByRole("navigation", { name: "Footer", exact: true });
  await expect(links.getByRole("link", { name: "Vehicle configuration" })).toHaveAttribute("href", "#product");
  await expect(links.getByRole("link", { name: "Email our team" })).toHaveAttribute("href", "mailto:hello@supercardash.com");
  await expect(links.getByRole("link", { name: "SupercarDash", exact: true })).toHaveAttribute("href", "https://supercardash.com/about");
  const homeLinks = await links.getByRole("link").allTextContents();

  for (const route of ["assistant", "console", "docs"]) {
    await page.goto(`/developers/${route}`);
    await expect(footer).toHaveCount(1);
    await expect(links.getByRole("link")).toHaveText(homeLinks);
    await expect(links.getByRole("link", { name: "Vehicle configuration" })).toHaveAttribute("href", "/developers#product");
    await expect(links.getByRole("link", { name: "Privacy policy" })).toHaveAttribute("href", "https://supercardash.com/legal/privacy");
    await expect(links.getByRole("link", { name: "Financial privacy" })).toHaveAttribute("href", "https://supercardash.com/legal/financial-privacy");
  }

  await links.getByRole("link", { name: "Try SupercarDash" }).click();
  await expect(page).toHaveURL(/\/developers\/playground\?mode=pilot$/);
  await expect(page.getByRole("heading", { name: "Follow one vehicle from record to outcome." })).toBeInViewport();

  await links.getByRole("link", { name: "Vehicle configuration" }).click();
  await expect(page).toHaveURL(/\/developers#product$/);
  await expect(page.getByRole("combobox", { name: "Choose scenario" }).locator("option:checked")).toHaveText("Vehicle");

  await page.goto("/");
  await expect(footer).toHaveCount(1);
  await expect(links.getByRole("link")).toHaveText(homeLinks);
  await expect(links.getByRole("link", { name: "Vehicle configuration" })).toHaveAttribute("href", "https://developers.supercardash.com/#product");
  await expect(links.getByRole("link", { name: "API console" })).toHaveAttribute("href", "https://developers.supercardash.com/playground?mode=api");
  await expect(links.getByRole("link", { name: "Try SupercarDash" })).toHaveAttribute("href", "https://developers.supercardash.com/playground?mode=pilot");
  await expect(links.getByRole("link", { name: "Email our team" })).toHaveAttribute("href", "mailto:hello@supercardash.com");
  await expect(links.getByRole("link", { name: "SupercarDash", exact: true })).toHaveAttribute("href", "https://supercardash.com/about");
  await links.getByRole("link", { name: "Financial privacy" }).click();
  await expect(page).toHaveURL(/\/legal\/financial-privacy$/);
  await expect(footer).toHaveCount(1);

  await page.goto("/about");
  const about = page.getByRole("main");
  await expect(about.getByRole("heading", { name: "About SupercarDash" })).toBeVisible();
  await expect(about.getByRole("link", { name: "Try the Mechanic Assistant" })).toHaveAttribute("href", "/mechanic");
  await expect(about.getByRole("link", { name: "Explore the developer platform" })).toHaveAttribute("href", "https://developers.supercardash.com");
  await expect(about.getByRole("link", { name: "Email our team" })).toHaveAttribute("href", "mailto:hello@supercardash.com");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://supercardash.com/about");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("an existing account can resume a developer deep link without signing in again", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/developers");
  await page.locator(".home-account").getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/login\?returnTo=%2Fdevelopers$/);
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await page.getByRole("textbox", { name: "Username or email" }).fill(USERS.member.email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/developers$/);

  const account = page.locator(".home-account");
  await expect(account.getByRole("link", { name: "Sign in", exact: true })).toHaveCount(0);
  const menuToggle = account.getByRole("button", { name: "Open account menu" });
  await menuToggle.press("Enter");
  await expect(account.getByRole("menuitem", { name: "Edit Profile" })).toBeVisible();
  await expect(account.getByRole("menuitem", { name: "Transactions" })).toHaveAttribute("href", "/transactions");
  await menuToggle.press("Escape");
  await expect(account.getByRole("menu", { name: "Account menu" })).toBeHidden();
  await expect(menuToggle).toBeFocused();
  await menuToggle.press("Enter");
  await account.getByRole("menuitem", { name: "Workspace", exact: true }).click();
  await expect(page).toHaveURL(/\/developers\/console$/);
  await expect(page.getByText("Sign in to view your organization.")).toHaveCount(0);

  await page.goto("/login?returnTo=%2Fdevelopers%2Fconsole%3Fworkflow%3Dservice-shop");
  await expect(page).toHaveURL(/\/developers\/console\?workflow=service-shop$/);
  await expect(page.getByRole("heading", { name: "Service Shop test key" })).toBeVisible();

  await page.goto("/developers#pricing");
  await page.locator("#pricing").getByRole("link", { name: "try the API sandbox" }).click();
  await expect(page.getByRole("button", { name: "Open my pilot workspace" })).toBeVisible();

  await page.locator(".home-menu").getByRole("link", { name: "Sandbox", exact: true }).click();
  await expect(page).toHaveURL(/\/developers\/assistant$/);
  const sandboxHeader = page.locator(".home-header");
  await expect(sandboxHeader.getByRole("link", { name: "Sandbox", exact: true })).toHaveAttribute("aria-current", "page");
  await sandboxHeader.getByRole("button", { name: "Open account menu" }).click();
  await sandboxHeader.getByRole("menuitem", { name: "Log out", exact: true }).click();
  await expect(sandboxHeader.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/developers\/assistant$/);
});

test("an open developer page refreshes its account link when the shared session changes", async ({ page, context }) => {
  // A different subdomain shares the cookie, but its storage events never arrive here.
  await page.addInitScript(() => window.addEventListener("storage", (event) => event.stopImmediatePropagation()));
  const initialCheck = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/account/navigation");
  await page.goto("/developers");
  await initialCheck;
  const account = page.locator(".home-account");
  await expect(account.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();

  const mainSite = await context.newPage();
  await mainSite.goto("/login");
  await mainSite.getByRole("textbox", { name: "Username or email" }).fill(USERS.member.email);
  await mainSite.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await mainSite.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(mainSite).toHaveURL(/\/garage(?:\/|$)/);

  await page.bringToFront();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(account.getByRole("button", { name: "Open account menu" })).toBeVisible();
  await expect(account.getByRole("link", { name: "Sign in", exact: true })).toHaveCount(0);
});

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
    const footer = page.getByRole("contentinfo");
    await footer.scrollIntoViewIfNeeded();
    await expect(footer.getByRole("navigation", { name: "Footer", exact: true })).toBeInViewport();
    await expect(footer.locator(".site-footer-bottom").getByRole("link", { name: "Workspace" })).toBeVisible();
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { memberships: { some: { userId: id } } } });
    await db.user.delete({ where: { id } });
    await db.$disconnect();
  }
});

test("an enterprise pilot signup opens a workspace with private usage and plan choices", async ({ page }, info) => {
  const db = fixtureDatabase();
  const id = randomUUID();
  const email = `pilot-${id}@supercardash.example`;
  const note = "2020 Honda Civic with factory airbox. I need an engine air filter.";

  try {
    await page.goto("/developers");
    await page.getByRole("navigation", { name: "Developer platform" }).getByRole("link", { name: "Pricing" }).click();
    const plans = page.locator("#pricing");
    await expect(plans.getByRole("heading", { name: "Free", exact: true })).toBeVisible();
    await expect(plans.getByRole("link", { name: "Get Free" })).toHaveAttribute("href", "https://supercardash.com/mechanic");
    const cards = plans.getByRole("list", { name: "Intelligence packages" });
    for (const name of ["Good", "Better", "Best"]) {
      const card = cards.locator(":scope > li").filter({ has: page.getByRole("heading", { name, exact: true }) });
      await expect(card.getByRole("button", { name: `Get ${name}` })).toBeVisible();
    }
    await expect(plans.getByRole("table", { name: "Compare professional plans" })).toHaveCount(0);
    await expect(cards.getByText(/50% lower metered rate than Good/)).toBeVisible();
    await expect(cards.getByText(/66% lower metered rate than Good/)).toBeVisible();
    await expect(plans.getByText("+ $38.88 / 1M tokens")).toBeVisible();
    await expect(plans.getByText(/GPT-OSS|USD \/ year/)).toHaveCount(0);
    await plans.getByRole("button", { name: "Get Better" }).click();
    await expect(plans.getByRole("alert")).toHaveText("Online checkout is currently unavailable.");
    await expect(page).toHaveURL(/\/developers#pricing$/);
    await plans.getByRole("dialog", { name: "Checkout unavailable" }).getByRole("button", { name: "Close" }).click();
    await page.goto("/developers?plan=good#enterprise-signup");
    await page.getByRole("link", { name: "Create an account", exact: true }).click();
    await expect(page).toHaveURL(/\/login\?/);
    await page.getByRole("textbox", { name: "Username", exact: true }).fill("pilot" + id.slice(0, 10));
    await page.getByRole("textbox", { name: "Email", exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Confirm password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Create account", exact: true }).click();

    await expect(page.getByRole("heading", { name: "Set up your sandbox" })).toBeVisible();
    await page.getByRole("button", { name: "Open my pilot workspace" }).click();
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
    const organizationId = new URL(page.url()).searchParams.get("organizationId")!;
    const member = await db.user.findFirstOrThrow({ where: { id: { not: user.id } }, select: { id: true } });
    const now = new Date();
    const lastMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 15));
    await db.enterpriseRecoveryAgentRun.createMany({ data: [
      { organizationId, idempotencyKey: "billing-usage-owner", inputHash: "fixture", actorUserId: user.id, provider: "GROQ", model: "fixture", status: "COMPLETED", input: {}, completedAt: now, promptTokens: 1100, completionTokens: 134, totalTokens: 1234 },
      { organizationId, idempotencyKey: "billing-usage-owner-previous", inputHash: "fixture", actorUserId: user.id, provider: "GROQ", model: "fixture", status: "COMPLETED", input: {}, completedAt: lastMonth, promptTokens: 500, completionTokens: 178, totalTokens: 678 },
      { organizationId, idempotencyKey: "billing-usage-other", inputHash: "fixture", actorUserId: member.id, provider: "GROQ", model: "fixture", status: "COMPLETED", input: {}, completedAt: now, promptTokens: 8000, completionTokens: 888, totalTokens: 8888 },
    ] });
    await page.getByRole("button", { name: "Open account menu" }).click();
    await page.getByRole("menuitem", { name: "Usage & billing" }).click();
    await expect(page.getByRole("heading", { name: "Usage & billing" })).toBeVisible();
    const billingSections = page.getByRole("navigation", { name: "Billing sections" });
    const tokenTotals = page.getByRole("region", { name: "Token usage" }).locator("dl");
    await expect(billingSections.getByRole("link", { name: "Usage" })).toHaveAttribute("aria-current", "page");
    await expect(tokenTotals.getByText("1,234", { exact: true })).toBeVisible();
    const inputMetric = page.getByRole("button", { name: "Input", exact: true });
    await inputMetric.focus();
    await page.keyboard.press("Enter");
    await expect(inputMetric).toHaveAttribute("aria-pressed", "true");
    await page.getByText("View daily breakdown", { exact: true }).click();
    await expect(page.getByRole("table", { name: "Daily token usage (UTC)" })).toContainText("1,234");
    await expect(page.getByText("8,888")).toHaveCount(0);
    await page.screenshot({ path: info.outputPath("usage-billing-desktop.png"), fullPage: true, animations: "disabled" });

    await page.getByLabel("Usage month (UTC)").fill(lastMonth.toISOString().slice(0, 7));
    await page.getByRole("button", { name: "View month" }).click();
    await expect(tokenTotals.getByText("678", { exact: true })).toBeVisible();
    await expect(tokenTotals.getByText("1,234", { exact: true })).toHaveCount(0);
    await page.getByRole("link", { name: "Current period" }).click();
    await expect(tokenTotals.getByText("1,234", { exact: true })).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.screenshot({ path: info.outputPath("usage-mobile.png"), fullPage: true, animations: "disabled" });
    await billingSections.getByRole("link", { name: "Payments & invoices" }).click();
    await expect(page.getByRole("heading", { name: "Payments & invoices" })).toBeVisible();
    await expect(page.getByText(/after you start a paid subscription/)).toBeVisible();
    await page.getByRole("link", { name: "View plans" }).click();
    await expect(billingSections.getByRole("link", { name: "Plan", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.getByText(/Repair-job intelligence/)).toHaveCount(1);
    await expect.poll(async () => {
      const nav = await page.getByRole("banner").boundingBox();
      const plansHeading = await page.getByRole("heading", { name: "Compare plans" }).boundingBox();
      return Boolean(nav && plansHeading && plansHeading.y >= nav.y + nav.height);
    }).toBe(true);
    await page.getByRole("button", { name: "Choose Better" }).click();
    await expect(page.locator("#plans").getByRole("alert")).toHaveText("Online checkout is currently unavailable.");
    await expect(page).toHaveURL(/\/developers\/billing\?view=plans$/);
    await page.getByRole("dialog", { name: "Checkout unavailable" }).getByRole("button", { name: "Close" }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath("usage-billing-mobile.png"), fullPage: true, animations: "disabled" });
  } finally {
    const user = await db.user.findUnique({ where: { email }, select: { id: true } });
    if (user) {
      await db.enterpriseOrganization.deleteMany({ where: { memberships: { some: { userId: user.id } } } });
      await db.user.delete({ where: { id: user.id } });
    }
    await db.$disconnect();
  }
});
