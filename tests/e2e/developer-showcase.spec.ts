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
    if (width <= 900) await page.getByRole("button", { name: "Open navigation" }).click();
    for (const label of ["Agent demo", "Adaptive Intelligence", "API console", "Documentation", "Pricing"]) {
      await expect(nav.getByRole("link", { name: label, exact: true })).toBeVisible();
    }
    await expect(nav.getByRole("link", { name: "Workflow", exact: true })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Sandbox", exact: true })).toHaveCount(0);
    const header = page.locator(".agent-rail");
    const signIn = header.getByRole("link", { name: "Sign in", exact: true });
    await expect(signIn).toHaveAttribute("href", "/login?returnTo=%2Fdevelopers");
    await expect(signIn).toBeVisible();

    if (width <= 900) await page.getByRole("button", { name: "Open navigation" }).press("Escape");
    const workspace = page.getByRole("region", { name: "SupercarDash Agent workspace" });
    await expect(workspace.getByRole("link", { name: "Guided pilot", exact: true })).toHaveCount(0);
    await expect(workspace.getByText(/I found the factory record/)).toBeVisible();
    await expect(workspace.getByRole("img", { name: "Red Ferrari 458 Italia" })).toBeVisible();
    await expect(page.getByRole("tablist", { name: "Agent experiences" })).toHaveCount(0);
    await workspace.getByRole("button", { name: "Configuration", exact: true }).click();

    const configuration = page.getByRole("region", { name: "Vehicle configuration explorer" });
    await configuration.getByRole("button", { name: "Engine", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(configuration.getByRole("img", { name: /engine highlighted/ })).toBeVisible();
    await configuration.getByRole("button", { name: "Modified vehicle", exact: true }).click();
    await expect(configuration).toContainText("Aftermarket front brake kit");
    await configuration.getByRole("button", { name: "Engine-swapped vehicle" }).click();
    await expect(configuration).toContainText("Donor engine assembly");

    await configuration.getByRole("button", { name: "Factory vehicle", exact: true }).click();
    await workspace.getByRole("button", { name: "What maintenance is due?" }).click();
    await workspace.getByRole("button", { name: "Past service" }).click();
    await expect(workspace).toContainText("Filter replaced");
    await workspace.getByRole("button", { name: "Upcoming service" }).click();
    await expect(workspace).toContainText("Next Recommended Service");
    await workspace.getByRole("button", { name: "Build the brake repair report" }).click();
    await expect(workspace.getByRole("list", { name: "Repair requirements" })).toContainText("4 × Front brake pads");
    await workspace.getByRole("button", { name: "Find compatible parts" }).click();
    await workspace.getByRole("button", { name: "Configuration unknown" }).click();
    await expect(workspace).toContainText("Check the build record or ask the shop to identify the installed brake package before ordering.");
    await workspace.getByRole("button", { name: "Steel conversion" }).click();
    await expect(workspace).toContainText("Supplier application required for the conversion.");
    await workspace.getByRole("button", { name: "Factory brakes" }).click();
    await workspace.getByRole("button", { name: "Select Aftermarket example" }).click();
    const selectedOffer = workspace.locator(".reply-offer-card[data-selected=true]");
    await expect(selectedOffer).toContainText("Cornerline Motorsport Supply");
    await selectedOffer.getByRole("button", { name: "Add to draft cart" }).click();
    await expect(workspace.getByRole("list", { name: "Cart items" })).toContainText("$298.00");
    await workspace.getByRole("button", { name: "Review checkout" }).click();
    const checkout = workspace.getByRole("region", { name: "Review demo checkout" });
    await expect(checkout).toContainText("$298.00");
    await checkout.getByRole("radio", { name: /Standard delivery/ }).check();
    await expect(checkout).toContainText("$310.00");
    await checkout.getByRole("button", { name: "Confirm demo order" }).click();
    const receipt = workspace.getByRole("region", { name: "Demo order confirmation" });
    await expect(receipt).toContainText("2 packs");
    await expect(receipt).toContainText("Standard delivery");
    await expect(receipt).toContainText("$310.00");
    await expect(workspace).toContainText("No payment was taken and no order was sent.");
    await expect(checkout.getByRole("button", { name: "Confirm demo order" })).toHaveCount(0);
    await workspace.getByRole("link", { name: "Find a service shop" }).click();
    await workspace.getByRole("button", { name: "Saturday 9" }).click();
    const appointmentTimes = workspace.getByRole("group", { name: "Appointment times, Eastern time" });
    await appointmentTimes.getByRole("button", { name: "11:30 a.m.", exact: true }).click();
    await workspace.getByRole("button", { name: "Review appointment" }).click();
    await expect(workspace.locator("[data-product=booking]")).toContainText("Saturday, January 9, 2027 · 11:30 a.m. ET");
    await expect(workspace).toContainText("No request sent.");
    await workspace.getByRole("button", { name: "Show the vehicle history" }).click();
    await expect(workspace.locator(".chat-workspace-turn")).toHaveCount(6);
    await expect(workspace).toContainText("technician sign-off");

    if (width <= 900) await page.getByRole("button", { name: "Open navigation" }).click();
    await nav.getByRole("link", { name: "Adaptive Intelligence", exact: true }).click();
    await expect(page).toHaveURL(/\/developers\/intelligence$/);
    await expect(page.getByRole("heading", { name: "Adaptive Automotive Intelligence", exact: true })).toBeVisible();
    const intelligenceHeading = page.locator("#use-cases .developer-heading");
    await expect(intelligenceHeading.locator(".developer-heading-description")).toHaveText(
      "Embed the SupercarDash agent in your app or connect it to your own agent for fitment, maintenance, and repair decisions.",
    );
    await expect(intelligenceHeading.getByRole("group", { name: "Integration path" })).toHaveCount(0);
    await expect(page.getByText("How this result was produced", { exact: true })).toHaveCount(0);
    await expect(page.locator("#use-cases").getByRole("link", { name: /^(Get API access|View documentation)$/ })).toHaveCount(0);
    await expect(page.getByRole("group", { name: "Enterprise audiences" })).toHaveCount(0);
    await expect(page.getByRole("group", { name: "Integration path" })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Connected automotive environments" })).toHaveCount(0);
    for (const [label, outcome, id] of [
      ["Parts retailers", "Draft cart", "retailer"],
      ["Service shops", "Separate technician sign-off", "service"],
      ["Dealers & manufacturers", "Fleet readiness", "inventory"],
      ["Automotive platforms", "Powered by SupercarDash", "platform"],
    ]) {
      if (width <= 900) await page.getByRole("button", { name: "Open navigation" }).click();
      await nav.getByRole("link", { name: label, exact: true }).click();
      await expect(page.getByLabel("Client example").locator("option:checked")).toHaveText(label);
      const workflow = page.locator("#enterprise-integration-flow");
      const clientHeading = {
        retailer: "Brake parts catalog",
        service: "Appointment calendar",
        inventory: "Fleet inventory dashboard",
        platform: "Vehicle data console",
      }[id];
      await expect(workflow.locator(".enterprise-client-site-page").getByRole("heading", { name: clientHeading })).toBeVisible();
      await expect(workflow.locator(".enterprise-client-site-page img")).toHaveCount(0);
      await expect(workflow).toContainText(outcome);
      if (label === "Parts retailers") {
        await workflow.getByRole("button", { name: "View aftermarket example in agent" }).click();
        await workflow.getByRole("button", { name: "Add to draft cart" }).click();
        await expect(workflow.locator(".enterprise-client-site-page")).toContainText("packs in draft cart");
      } else if (label === "Dealers & manufacturers") {
        await expect(workflow).toContainText("Fleet health score");
        await workflow.getByRole("button", { name: /Review soon/ }).click();
        await expect(workflow.getByRole("list", { name: "Review soon vehicles" })).toContainText("Ferrari 488 GTB");
        await workflow.getByRole("button", { name: "Draft service for Ferrari 488 GTB" }).click();
        await expect(workflow.getByRole("status")).toHaveText("Service draft created");
        await expect(workflow.locator(".enterprise-client-site-page")).toContainText("Service draft");
        await workflow.getByRole("button", { name: /Ready/ }).click();
        await expect(workflow.getByRole("list", { name: "Ready vehicles" })).toContainText("Porsche 911 GT3");
      } else if (label === "Service shops") {
        await workflow.getByRole("button", { name: "Review report" }).click();
        await workflow.getByRole("button", { name: "Mark vehicle received" }).click();
        await expect(workflow).toContainText("Vehicle received");
        await expect(workflow.locator(".enterprise-client-site-page")).toContainText("Checked in");
      } else if (label === "Automotive platforms") {
        await expect(workflow.locator(".enterprise-platform-handoff dt")).toHaveText(["VIN", "Service", "Maintenance", "Repair"]);
        await workflow.getByRole("button", { name: "Send to client systems" }).click();
        await expect(workflow.getByRole("status")).toContainText("4 sample records");
        await expect(workflow.locator(".enterprise-client-site-page")).toContainText("4 records received");
      }
      await expect(workflow.locator(".enterprise-scene-image")).toHaveCount(0);

      await expect(workflow.getByText("Client application", { exact: true })).toBeVisible();
      const stageBounds = (await workflow.boundingBox())!;
      const siteBounds = (await workflow.locator(".enterprise-client-site").boundingBox())!;
      expect(siteBounds.width).toBeCloseTo(stageBounds.width, 0);
      expect(siteBounds.y).toBeGreaterThanOrEqual(stageBounds.y - 1);
      expect(siteBounds.y + siteBounds.height).toBeLessThanOrEqual(stageBounds.y + stageBounds.height + 1);
      if (label === "Parts retailers") {
        await page.addStyleTag({ content: "nextjs-portal { display: none }" });
        await workflow.screenshot({ path: info.outputPath("embedded-client-site.png") });
      }
      const clientSite = workflow.locator(".enterprise-client-site");
      await workflow.getByRole("button", { name: "Minimize agent" }).click();
      await expect(workflow.getByRole("region", { name: "Embedded SupercarDash Agent" })).toBeHidden();
      expect((await clientSite.boundingBox())!.height).toBeCloseTo(siteBounds.height, 0);
      expect((await clientSite.boundingBox())!.width).toBeCloseTo(siteBounds.width, 0);
      await workflow.getByRole("button", { name: "Open agent" }).click();
      await expect(workflow.getByRole("region", { name: "Embedded SupercarDash Agent" })).toBeVisible();
      expect((await clientSite.boundingBox())!.height).toBeCloseTo(siteBounds.height, 0);
      await page.goto(`/developers/intelligence?mode=connected#${id}`);
      await expect(workflow.getByText("Client’s agent", { exact: true })).toBeVisible();
      await expect(workflow.getByText("Structured result from SupercarDash", { exact: true })).toBeVisible();
      if (label === "Parts retailers") await workflow.screenshot({ path: info.outputPath("connected-client-agent.png") });
      await expect(workflow).toContainText(outcome);
      await page.goto("/developers/intelligence");
    }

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
    await expect(page).toHaveURL(/\/developers\/intelligence#agent-integration$/);
    await expect(page.locator("#enterprise-integration-flow")).toBeVisible();
    await page.goto("/developers#pricing");
    await expect(page).toHaveURL(/\/developers\/pricing#pricing$/);
    await expect(page.getByRole("link", { name: "Get Free", exact: true })).toHaveAttribute("href", "https://supercardash.com/mechanic");
    await page.goto("/developers");
    await page.screenshot({ path: info.outputPath("commerce-homepage.png"), fullPage: true });
  });
}

test("Agent demo starts a full replay and topic links resume interactive mode", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 860 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/developers/docs");
  const nav = page.getByRole("navigation", { name: "Developer platform" });
  await nav.getByRole("link", { name: "Agent demo", exact: true }).click();
  await expect(page).toHaveURL(/\/developers#play-demo$/);
  const chat = page.getByRole("region", { name: "SupercarDash Agent workspace" });
  await expect(chat.getByRole("heading", { name: "Every car. Every part. Every service.", exact: true })).toBeVisible();
  await expect(chat.getByRole("link", { name: "Embed or connect the agent" })).toHaveCount(0);
  await expect(chat.getByText("Playing full demo", { exact: true })).toHaveCount(0);
  await expect(chat.getByRole("button", { name: "Stop autoplay" })).toHaveCount(0);
  await expect(chat.locator(".chat-workspace-turn")).toHaveCount(6, { timeout: 25000 });
  const topics = await chat.locator(".chat-workspace-turn").evaluateAll(items => items.map(item => item.getAttribute("aria-label")));
  expect(topics).toEqual(["Vehicle", "Maintenance", "Repair", "Parts", "Service", "History"]);
  await expect(chat.getByRole("group", { name: "Front pad offers" })).toBeVisible();
  await nav.getByRole("link", { name: "Agent demo", exact: true }).click();
  await expect(chat.locator(".chat-workspace-turn")).toHaveCount(1);
  await nav.getByRole("link", { name: "Parts intelligence", exact: true }).click();
  await expect(chat.getByRole("group", { name: "Front pad offers" })).toHaveCount(0);
  await expect(chat.getByRole("button", { name: "Factory brakes", exact: true })).toBeVisible();
});

test("Agent demo restarts from a later topic in the mobile drawer", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/developers#play-demo");
  await expect(page.locator(".chat-workspace-turn")).toHaveCount(2, { timeout: 6500 });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Agent demo", exact: true }).click();
  await expect(page.locator(".chat-workspace-turn")).toHaveCount(1);
  await expect(page.locator("[data-current-turn=true]")).toHaveAttribute("aria-label", "Vehicle");
  await expect(page.locator(".chat-workspace-turn")).toHaveCount(2, { timeout: 6500 });
});

test("the agent autoplays in view and updates the sample outcome", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const writes: string[] = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname.startsWith("/api/v1/") || !["GET", "HEAD"].includes(request.method())) writes.push(request.url());
  });
  await page.goto("/developers#integration");
  const workspace = page.getByRole("region", { name: "SupercarDash Agent workspace" });
  const active = page.locator('[data-agent-playing="true"]');
  const firstPrompt = workspace.locator('[data-speaker="customer"] .agent-turn-content').first();
  const promptRight = () => firstPrompt.evaluate(node => node.getBoundingClientRect().right);
  const openingRight = await promptRight();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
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
  await workspace.getByRole("link", { name: "View service history" }).click();
  await expect(workspace).toContainText("Configuration record updated");
  await expect(thread).toHaveCount(2);
  await page.goto("/developers?sample=direct#ecosystem");
  await expect(workspace.getByRole("region", { name: "Service", exact: true })).toBeVisible();
  await workspace.getByRole("button", { name: "Review appointment" }).click();
  await expect(workspace).toContainText("No request sent.");
  expect(await active.count()).toBeLessThanOrEqual(1);
  expect(writes).toEqual([]);
});

test("the fixed workspace follows playback without scrolling the landing page", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/developers#verification");
  const workspace = page.getByRole("region", { name: "SupercarDash Agent workspace" });
  const next = workspace.getByRole("button", { name: "Find a service appointment" });
  const viewport = workspace.getByRole("region", { name: "Scrollable conversation" });
  const before = await next.boundingBox();
  await workspace.getByRole("button", { name: "Factory brakes" }).click();
  await workspace.getByRole("button", { name: "Add to draft cart" }).click();
  await expect(workspace.locator("[data-product=cart]")).toHaveCount(1);
  await expect.poll(() => viewport.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
  expect(await next.boundingBox()).toEqual(before);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(900);
});

test.describe("touch conversation workspace", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("the customer aligns right and the action advances without opening a keyboard", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/developers");
    const workspace = page.getByRole("region", { name: "SupercarDash Agent workspace" });
    const thread = workspace.getByRole("list", { name: "Agent conversation" });
    const customer = thread.locator(":scope > li[data-speaker=customer]").first();
    const agent = thread.locator(":scope > li[data-speaker=assistant]").first();
    await expect(agent.locator("[data-product=passport]")).toBeVisible();
    const customerBox = (await customer.locator(".agent-turn-content").boundingBox())!;
    const agentBox = (await agent.boundingBox())!;
    expect(customerBox.x).toBeGreaterThan(agentBox.x);
    expect(Math.abs(customerBox.x + customerBox.width - agentBox.x - agentBox.width)).toBeLessThan(1);
    const before = await page.evaluate(() => window.visualViewport?.height);
    await workspace.getByRole("button", { name: "What maintenance is due?" }).tap();
    await expect(workspace.getByText("Next Recommended Service")).toBeVisible();
    expect(await page.evaluate(() => document.activeElement?.matches("input, textarea, [contenteditable]"))).toBe(false);
    expect(await page.evaluate(() => window.visualViewport?.height)).toBe(before);
  });
});

test("developer sidebar scrolls independently on short desktop windows", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 530 });
  await page.goto("/developers/intelligence");
  const nav = page.getByRole("navigation", { name: "Developer platform" });
  await nav.getByRole("button", { name: "Show agent demo topics" }).click();
  const account = page.locator(".agent-rail-account");
  await expect(account).toBeInViewport();
  const before = await account.boundingBox();
  await expect.poll(() => nav.evaluate(element => {
    element.scrollTop = 100;
    return element.scrollTop;
  })).toBeGreaterThan(0);
  expect(await account.boundingBox()).toEqual(before);
});

test("developer pages share a slim mobile header and keyboard-accessible links", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  const header = page.getByRole("banner");
  const toggle = header.getByRole("button", { name: "Open navigation" });
  const mainNav = header.getByRole("navigation", { name: "Developer platform" });
  const activeLink = mainNav.locator("a[aria-current]");

  for (const [path, selected] of [
    ["", "Agent demo"], ["/playground?mode=api", "API console"], ["/docs", "Documentation"],
    ["/intelligence", "Adaptive Intelligence"], ["/pricing", "Pricing"],
  ] as const) {
    await page.goto(`/developers${path}`);
    await expect(header).toHaveCount(1);
    await expect(mainNav).toBeHidden();
    expect((await header.boundingBox())!.height).toBeLessThan(64);
    await toggle.press("Enter");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(mainNav.locator(":scope > a, :scope > .developer-doc-nav > div > a")).toHaveText(["Agent demo", "Adaptive Intelligence", "API console", "Documentation", "Pricing"]);
    if (selected === "Agent demo") {
      await mainNav.getByRole("link", { name: "Maintenance intelligence", exact: true }).click();
      await expect(page).toHaveURL(/#capabilities$/);
      await expect(page.locator("[data-current-turn=true]")).toHaveAttribute("aria-label", "Maintenance");
      await toggle.click();
    }
    if (selected === "Adaptive Intelligence") {
      await mainNav.getByRole("link", { name: "Dealers & manufacturers", exact: true }).click();
      await expect(page).toHaveURL(/#inventory$/);
      await expect(page.getByRole("heading", { name: "Fleet readiness" })).toBeVisible();
      await toggle.click();
    }
    if (selected === "Documentation") {
      const list = mainNav.locator("#developer-doc-sections");
      await expect(list.getByRole("link", { name: "Fitment evaluation" })).toBeVisible();
      await mainNav.getByRole("button", { name: "Hide documentation sections" }).press("Enter");
      await expect(list).toBeHidden();
      await mainNav.getByRole("button", { name: "Show documentation sections" }).press("Enter");
      await list.getByRole("link", { name: "Fitment evaluation" }).click();
      await expect(page).toHaveURL(/#fitment$/);
      await expect(page.getByRole("heading", { name: "Fitment evaluation" })).toBeInViewport();
      await expect(mainNav).toBeHidden();
      await toggle.click();
    }
    if (selected) {
      await expect(activeLink).toHaveText(selected);
      await expect(activeLink).toHaveCSS("background-color", "rgb(116, 34, 54)");
      await expect(activeLink).toHaveCSS("color", "rgb(255, 255, 255)");
    } else {
      await expect(activeLink).toHaveCount(0);
    }
    await expect(header.getByRole("link", { name: "Sign in", exact: true })).toHaveAttribute("href", `/login?${new URLSearchParams({ returnTo: `/developers${path}` })}`);
    await mainNav.getByRole("link", { name: "Documentation" }).press("Escape");
    await expect(toggle).toBeFocused();
    await expect(mainNav).toBeHidden();
  }
  await toggle.click();
  await header.getByRole("link", { name: "Skip to content" }).press("Enter");
  await expect(page.locator("#developer-content")).toBeFocused();
});

test("chat steps accumulate in one transcript and restart by keyboard", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/developers#job-basket");
  const workspace = page.getByRole("region", { name: "SupercarDash Agent workspace" });
  await expect(workspace.locator('[data-current-turn="true"]')).toHaveAttribute("aria-label", "Parts");
  await workspace.getByRole("button", { name: "Find a service appointment" }).press("Enter");
  await expect(workspace.locator('[data-current-turn="true"]')).toBeFocused();
  await expect(workspace.getByRole("list", { name: "Agent conversation" })).toHaveCount(2);
  await workspace.getByRole("button", { name: "Show the vehicle history" }).press("Enter");
  await workspace.getByRole("button", { name: "Start over" }).press("Enter");
  await expect(workspace.getByRole("list", { name: "Agent conversation" })).toHaveCount(1);
  await expect(workspace).toContainText("What do you know about my Ferrari?");
  expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([320, 760]);
});

test("the main site and developer portal share a footer with links to the right host", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/developers");
  const footer = page.getByRole("contentinfo");
  await expect(footer).toHaveCount(0);
  await page.goto("/developers/intelligence");
  const links = footer.getByRole("navigation", { name: "Footer", exact: true });
  await expect(links.getByRole("link", { name: "Agent demo" })).toHaveAttribute("href", "/developers#play-demo");
  await expect(links.getByRole("link", { name: "Email our team" })).toHaveAttribute("href", "mailto:hello@supercardash.com");
  await expect(links.getByRole("link", { name: "About SupercarDash", exact: true })).toHaveAttribute("href", "https://supercardash.com/about");
  await expect(links.getByRole("heading")).toHaveText(["Product", "Legal", "Contact"]);
  const homeLinks = await links.getByRole("link").allTextContents();
  expect(homeLinks).toEqual([
    "Developers", "Agent demo", "Adaptive Intelligence", "API Console", "Documentation", "Pricing",
    "Privacy Policy", "Terms of Use", "Financial Privacy Notice", "About SupercarDash", "Email our team",
  ]);

  for (const route of ["assistant", "console", "docs"]) {
    await page.goto(`/developers/${route}`);
    await expect(footer).toHaveCount(1);
    await expect(links.getByRole("link")).toHaveText(homeLinks);
    await expect(links.getByRole("link", { name: "Agent demo" })).toHaveAttribute("href", "/developers#play-demo");
    await expect(links.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "https://supercardash.com/legal/privacy");
    await expect(links.getByRole("link", { name: "Financial Privacy Notice" })).toHaveAttribute("href", "https://supercardash.com/legal/financial-privacy");
  }

  await links.getByRole("link", { name: "API Console" }).click();
  await expect(page).toHaveURL(/\/developers\/playground\?mode=api$/);

  await links.getByRole("link", { name: "Agent demo" }).click();
  await expect(page).toHaveURL(/\/developers#play-demo$/);
  await expect(page.getByRole("region", { name: "Vehicle", exact: true })).toBeVisible();

  await page.goto("/");
  await expect(footer).toHaveCount(1);
  await expect(links.getByRole("link")).toHaveText(homeLinks);
  await expect(links.getByRole("link", { name: "Agent demo" })).toHaveAttribute("href", "https://developers.supercardash.com/#play-demo");
  await expect(links.getByRole("link", { name: "Developer Console", exact: true })).toHaveCount(0);
  await expect(links.getByRole("link", { name: "API Console" })).toHaveAttribute("href", "https://developers.supercardash.com/playground?mode=api");
  await expect(links.getByRole("link", { name: "Developers", exact: true })).toHaveAttribute("href", "https://developers.supercardash.com/");
  await expect(links.getByRole("link", { name: "Email our team" })).toHaveAttribute("href", "mailto:hello@supercardash.com");
  await expect(links.getByRole("link", { name: "About SupercarDash", exact: true })).toHaveAttribute("href", "https://supercardash.com/about");
  await links.getByRole("link", { name: "Financial Privacy Notice" }).click();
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
  const developerMenu = page.getByRole("button", { name: "Open navigation" });
  await developerMenu.click();
  await page.locator(".agent-rail-account").getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/login\?returnTo=%2Fdevelopers$/);
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await page.getByRole("textbox", { name: "Username or email" }).fill(USERS.member.email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/developers$/);

  await developerMenu.click();
  const account = page.locator(".agent-rail-account");
  await expect(account.getByRole("link", { name: "Sign in", exact: true })).toHaveCount(0);
  const menuToggle = account.getByRole("button", { name: "Open account menu" });
  const closedToggle = (await menuToggle.boundingBox())!;
  expect(closedToggle.width).toBeCloseTo((await account.boundingBox())!.width, 0);
  await menuToggle.press("Enter");
  await expect(account.getByRole("menuitem", { name: "Edit Profile" })).toBeVisible();
  const openToggle = (await menuToggle.boundingBox())!;
  expect(openToggle.y).toBeCloseTo(closedToggle.y, 0);
  const accountBounds = (await account.boundingBox())!;
  const sidebarBounds = (await page.locator("#developer-menu-panel").boundingBox())!;
  expect(accountBounds.x).toBeCloseTo(sidebarBounds.x, 0);
  expect(accountBounds.width).toBeCloseTo(sidebarBounds.width - 1, 0);
  const dropdownBounds = (await account.getByRole("menu", { name: "Account menu" }).boundingBox())!;
  expect(dropdownBounds.x).toBeCloseTo(accountBounds.x, 0);
  expect(dropdownBounds.width).toBeCloseTo(accountBounds.width, 0);
  expect(dropdownBounds.y + dropdownBounds.height).toBeLessThan(openToggle.y);
  await expect(account.getByRole("menuitem", { name: "Transactions" })).toHaveAttribute("href", "/transactions");
  await account.getByRole("menuitem", { name: "API keys", exact: true }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(account.getByRole("menuitem", { name: "Usage & billing" })).toBeFocused();
  await menuToggle.press("Escape");
  await expect(account.getByRole("menu", { name: "Account menu" })).toBeHidden();
  await expect(menuToggle).toBeFocused();
  await menuToggle.press("Enter");
  await account.getByRole("menuitem", { name: "API keys", exact: true }).click();
  await expect(page).toHaveURL(/\/developers\/playground\?mode=api&tab=parts$/);
  await expect(page.getByText("Sign in to view your organization.")).toHaveCount(0);

  await page.goto("/login?returnTo=%2Fdevelopers%2Fconsole%3Fworkflow%3Dservice-shop");
  await expect(page).toHaveURL(/\/developers\/playground\?mode=api&tab=service$/);
  await expect(page.getByRole("heading", { name: "Service Shop test key" })).toBeVisible();

  const consoleTabs = page.getByRole("navigation", { name: "Playground mode" });
  await expect(page.getByRole("heading", { name: "API console", exact: true })).toBeVisible();
  await expect(consoleTabs.getByRole("link", { name: "Service Shop test key" })).toHaveAttribute("aria-current", "page");
  for (const [tabLabel, panelTitle] of [
    ["Catalog data", "Data"],
    ["Results", "Results"],
    ["Integrations", /^(Integration center|No developer organization is assigned\.)$/],
    ["API tools", "API"],
    ["Parts test key", /^(Organizations, credentials, and bounded usage|No developer organization is assigned yet)\.$/],
  ]) {
    await consoleTabs.getByRole("link", { name: tabLabel, exact: true }).click();
    await expect(consoleTabs.locator('[aria-current="page"]')).toHaveText(tabLabel);
    const content = page.locator(".developer-console-content").getByRole("heading", { name: panelTitle, exact: true });
    await expect(content).toBeVisible();
    expect((await content.boundingBox())!.y).toBeGreaterThan((await consoleTabs.boundingBox())!.y);
  }

  await page.goto("/developers/plans?plan=good");
  await expect(page.getByRole("button", { name: "Open my pilot workspace" })).toBeVisible();

  await developerMenu.click();
  await page.locator(".agent-rail-links").getByRole("link", { name: "API console", exact: true }).click();
  const tabs = page.getByRole("navigation", { name: "Playground mode" });
  const playgroundLinks = [
    "Guided pilot", "API console", "Documents", "Parts test key", "Service Shop test key",
    "Catalog data", "Results", "Integrations", "API tools",
  ];
  await expect(tabs.getByRole("link")).toHaveText(playgroundLinks);
  for (const label of ["Documents", "Guided pilot", "API console"]) {
    await tabs.getByRole("link", { name: label, exact: true }).click();
    await expect(tabs.locator('[aria-current="page"]')).toHaveText(label);
    await expect(tabs.getByRole("link")).toHaveText(playgroundLinks);
  }
  await expect(tabs.getByRole("link", { name: "Sandbox", exact: true })).toHaveCount(0);
  await page.goto("/developers/assistant");
  await expect(page).toHaveURL(/\/developers\/assistant$/);
  const sandboxHeader = page.locator(".agent-rail");
  await developerMenu.click();
  await sandboxHeader.getByRole("button", { name: "Open account menu" }).click();
  await sandboxHeader.getByRole("menuitem", { name: "Log out", exact: true }).click();
  const signedOutLink = sandboxHeader.getByRole("link", { name: "Sign in", exact: true, includeHidden: true });
  await expect(signedOutLink).toHaveCount(1);
  if (await developerMenu.getAttribute("aria-expanded") === "false") await developerMenu.click();
  await expect(signedOutLink).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/\/developers\/playground\?mode=api$/);
});

test("an open developer page refreshes its account link when the shared session changes", async ({ page, context }) => {
  // A different subdomain shares the cookie, but its storage events never arrive here.
  await page.addInitScript(() => window.addEventListener("storage", (event) => event.stopImmediatePropagation()));
  const initialCheck = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/account/navigation");
  await page.goto("/developers");
  await initialCheck;
  const account = page.locator(".agent-rail-account");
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
    await page.goto("/developers/playground?mode=documents#pilot-demo");
    const play = page.locator("#pilot-demo");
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
    await expect(footer.locator(".site-footer-bottom").getByRole("link")).toHaveCount(0);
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
    await expect(cards.getByText(/50% lower token rate than Good/)).toBeVisible();
    await expect(cards.getByText(/66% lower token rate than Good/)).toBeVisible();
    await expect(plans.getByText("+ $38.88 / 1M tokens")).toBeVisible();
    await expect(plans.getByText(/GPT-OSS|USD \/ year/)).toHaveCount(0);
    await plans.getByRole("button", { name: "Get Better" }).click();
    await expect(plans.getByRole("alert")).toHaveText("Online checkout is currently unavailable.");
    await expect(page).toHaveURL(/\/developers\/pricing$/);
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
