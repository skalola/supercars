import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { chromium, expect } from "@playwright/test";
import { startSandbox } from "./server.mjs";

test("Chrome installs and verifies both connections from scratch for all four dummy sites", async () => {
  const dir = await mkdtemp(join(tmpdir(), "scd-connections-"));
  const connectionFile = join(dir, "connections.json");
  let sandbox;
  let browser;
  try {
    const receiptPath = process.env.SCD_CONNECTION_REHEARSAL_RECEIPT;
    const options = receiptPath ? { connectionFile, partnerPorts: [4191, 4192, 4193, 4194] } : { connectionFile };
    sandbox = await startSandbox(receiptPath ? 4180 : 0, options);
    browser = await chromium.launch({ executablePath: process.env.E2E_CHROMIUM_EXECUTABLE_PATH });
    const page = await browser.newPage();
    const post = (path, origin, form) => fetch(path, { method: "POST", headers: { Origin: origin }, body: new URLSearchParams(form) });
    const fixtures = ["automaker", "supplier", "retailer", "shop"];
    for (const [index, id] of fixtures.entries()) {
      const portal = sandbox.origin + "/integrations/" + id;
      const mockOrigin = sandbox.partnerOrigins[id];
      await page.goto(sandbox.origin + "/integrations");
      await page.getByRole("main").getByRole("link").nth(index).click();
      await expect(page).toHaveURL(portal);
      await page.getByLabel("Mock site origin").fill(sandbox.partnerOrigins[fixtures[(index + 1) % fixtures.length]]);
      await page.getByRole("button", { name: "Approve mock site origin" }).click();
      await expect(page.getByRole("heading", { name: "Origin does not match this mock site" })).toBeVisible();
      await page.getByRole("link", { name: "Return to Integrations" }).click();
      await page.getByLabel("Mock site origin").fill(mockOrigin);
      await page.getByRole("button", { name: "Approve mock site origin" }).click();
      const snippet = await page.getByLabel("Widget snippet").innerText();
      const chatUrl = sandbox.origin + "/embed/" + id + "/chat";
      assert.equal((await fetch(chatUrl)).status, 200);
      assert.doesNotMatch(await (await fetch(chatUrl)).text(), /Verify widget connection/);
      assert.equal((await post(sandbox.origin + "/embed/" + id + "/verify", sandbox.origin, { ticket: "not-issued" })).status, 403);
      await page.getByRole("link", { name: "Open mock site installer" }).click();
      await expect(page.getByRole("button", { name: "Chat with SupercarDash" })).toHaveCount(0);
      await page.getByLabel("Widget snippet").fill(snippet.replace("/chat", "/different"));
      const invalid = page.waitForResponse(response => response.url() === mockOrigin + "/install-widget");
      await page.getByRole("button", { name: "Install widget" }).click();
      const rejected = await invalid;
      assert.equal(rejected.status(), 400);
      await expect(page.getByRole("heading", { name: "Widget code does not match this site" })).toBeVisible();
      await page.getByRole("link", { name: "Return to the mock site" }).click();
      await page.getByLabel("Widget snippet").fill(snippet);
      await page.getByRole("button", { name: "Install widget" }).click();
      await page.getByRole("button", { name: "Chat with SupercarDash" }).click();
      const widget = page.frameLocator('iframe[title="SupercarDash embed"]');
      await widget.getByRole("button", { name: "Verify widget connection" }).click();
      await expect(widget.getByRole("heading", { name: "Widget connected" })).toBeVisible();
      await widget.getByRole("link", { name: "Back to chat" }).click();
      if (id === "automaker") {
        await page.getByRole("button", { name: "Close chat" }).click();
        await page.getByRole("row").filter({ hasText: "DM-208" }).getByRole("button").click();
        await expect(widget.getByRole("button", { name: "Review DM-101" })).toHaveCount(0);
      }
      const actions = {
        automaker: ["Review DM-208"],
        supplier: ["Check pad kit fitment"],
        retailer: ["Check pad kit and stock", "Use sample VIN", "One set", "Add to cart"],
        shop: ["Review job and appointment", "Request appointment"],
      };
      for (const action of actions[id]) await widget.getByRole("button", { name: action }).click();
      const card = {
        automaker: /DM-208/,
        supplier: "Part application",
        retailer: "Front brake pad kit",
        shop: "Required parts",
      };
      await expect(widget.getByRole("heading", { name: card[id] })).toBeVisible();
      assert.equal((await sandbox.pairedAgent(id).request(id, "lookup")).code, 401);
      await page.goto(portal);
      await page.getByRole("button", { name: "Pair and verify mock agent" }).click();
      await expect(page.getByRole("status").filter({ hasText: "Connected" })).toHaveCount(2);
      const paired = sandbox.pairedAgent(id);
      assert.equal((await paired.discover()).capabilities.length, 1);
      assert.equal((await paired.request(id, "followup")).code, 403);
      console.log(id + ": install, widget verification and independently paired agent passed");
    }

    const saved = await readFile(connectionFile, "utf8");
    assert.doesNotMatch(saved, /scd_test\.|secret|authorization|checklist/i);
    const origin = sandbox.origin;
    const partnerPorts = Object.values(sandbox.partnerOrigins).map(value => Number(new URL(value).port));
    await sandbox.close();
    sandbox = await startSandbox(Number(new URL(origin).port), { connectionFile, partnerPorts });
    for (const id of fixtures) {
      await page.goto(sandbox.origin + "/integrations/" + id);
      await expect(page.getByRole("status").filter({ hasText: "Connected" })).toHaveCount(2);
      assert.equal((await sandbox.pairedAgent(id).request(id, "lookup")).code, 200);
    }
    if (receiptPath) await writeFile(receiptPath, saved, { mode: 0o600, flag: "wx" });
  } finally {
    await browser?.close();
    await sandbox?.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test("five specialists on four mock sites share widget and authenticated conversation results", async () => {
  const dir = await mkdtemp(join(tmpdir(), "scd-specialists-"));
  const connectionFile = join(dir, "connections.json");
  let sandbox, browser;
  try {
    sandbox = await startSandbox(0, { connectionFile });
    browser = await chromium.launch({ executablePath: process.env.E2E_CHROMIUM_EXECUTABLE_PATH });
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    let previous;
    for (const [profile, messages, expected, operation] of [
      ["automaker", ["Show fleet service priorities"], /1 red, 1 orange, 1 green.*3 units without imported history/, "review_fleet_population"],
      ["dealer", ["Which inventory units need reconditioning before sale?"], /1 red, 1 orange, 1 green.*Resale readiness is unverified/, "review_inventory_readiness"],
      ["supplier", ["Does sample-pad-kit fit the Touring Sport?"], /verified.*revision 2/, "lookup_application"],
      ["retailer", ["I need front brake pads.", "TESTV1N0000000001", "one set", "add to cart"], /added one.*72.00/, "add_verified_part_to_cart"],
      ["shop", ["Book an appointment for sample-pad-service.", "confirm booking"], /simulated booking is confirmed/, "simulate_booking"],
    ]) {
      const id = profile === "dealer" ? "automaker" : profile;
      const portal = sandbox.origin + "/integrations/" + profile;
      await page.goto(portal);
      await page.getByLabel("Mock site origin").fill(sandbox.partnerOrigins[id]);
      await page.getByRole("button", { name: "Approve mock site origin" }).click();
      if (profile === "dealer") assert.equal((await previous.chat("Show fleet priorities")).code, 401);
      const snippet = await page.getByLabel("Widget snippet").innerText();
      await page.getByLabel("Enable specialist conversation", { exact: false }).check();
      await page.getByRole("button", { name: "Pair and verify mock agent" }).click();
      await expect(page.getByText("Specialist sandbox workflows enabled.")).toBeVisible();
      const paired = sandbox.pairedAgent(id);
      previous = paired;
      const discovery = await paired.discover();
      assert.equal(discovery.capabilities.length, 1);
      assert.equal(discovery.conversation.path, "/agents/" + id + "/chat");
      assert.equal((await paired.request(id, "followup")).code, 403);
      await page.getByRole("link", { name: "Open mock site installer" }).click();
      await page.getByLabel("Widget snippet").fill(snippet);
      await page.getByRole("button", { name: "Install widget" }).click();
      await page.getByRole("button", { name: "Chat with SupercarDash" }).click();
      const frame = page.frameLocator('iframe[title="SupercarDash embed"]');
      const replies = frame.locator('li[data-speaker="SupercarDash"]');
      if (id === "automaker") {
        const denied = profile === "dealer" ? "Show population history" : "Review inventory reconditioning";
        assert.deepEqual((await paired.chat(denied)).body.reply.tools, []);
        await expect(frame.getByRole("button", { name: profile === "dealer" ? "Fleet priorities" : "Review reconditioning" })).toHaveCount(0);
      }
      let prior;
      for (const [index, message] of messages.entries()) {
        await frame.getByLabel("Your message").fill(message);
        await frame.getByRole("button", { name: "Send", exact: true }).click();
        await expect(replies).toHaveCount(index + 2);
        const result = await paired.chat(message, prior);
        assert.equal(result.code, 200);
        prior = result.body;
        const last = replies.last();
        assert.equal(await last.locator(".scd-agent-reply > p").innerText(), prior.reply.text);
        assert.deepEqual(JSON.parse(await last.getAttribute("data-agent-tools")), prior.reply.tools);
        assert.deepEqual(await last.locator("h3").allTextContents(), prior.reply.cards.map(card => card.title));
        assert.deepEqual(await last.locator(".scd-agent-action").allTextContents(), prior.reply.actions.map(action => action.label));
      }
      assert.match(prior.reply.text, expected);
      assert.equal(prior.reply.tools.at(-1).operation, operation);
      if (id === "automaker") {
        assert.equal(prior.reply.cards.length, 3);
        assert.equal(prior.reply.cards[0].facts.at(-1).label, profile === "dealer" ? "Reconditioning review" : "Imported history");
      }
      if (profile === "automaker") {
        await page.getByRole("button", { name: "Import sample lifetime records" }).click();
        await page.getByRole("button", { name: "Chat with SupercarDash" }).click();
        await frame.getByRole("button", { name: "Lifetime records" }).click();
        await expect(replies.last()).toContainText("Annual oil service");
        const imported = await paired.chat("Review lifetime history");
        assert.match(imported.body.reply.text, /1 units? without imported history/);
        assert.match(imported.body.reply.cards[0].facts.at(-1).value, /Annual oil service/);
      }
      console.log(profile, operation, "widget and paired agent matched");
    }
  } finally {
    await browser?.close();
    await sandbox?.close();
    await rm(dir, { recursive: true, force: true });
  }
});
