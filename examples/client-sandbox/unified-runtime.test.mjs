import test from "node:test";
import { chromium, expect } from "@playwright/test";
import { startSandbox } from "./server.mjs";

const runtimeOrigin = process.env.SCD_LOCAL_AGENT_RUNTIME_ORIGIN;
const baseURL = process.env.E2E_BASE_URL;

test("public site, developer demo, client embed and paired agent share the retailer runtime", { skip: !runtimeOrigin || !baseURL, timeout: 45000 }, async () => {
  const runtime = new URL(runtimeOrigin);
  const firstParty = new URL(baseURL);
  if (firstParty.protocol !== "http:" || firstParty.hostname !== "127.0.0.1" || !firstParty.port || firstParty.origin !== baseURL) {
    throw new Error("The first-party rehearsal requires an exact HTTP loopback origin.");
  }
  if (runtime.protocol !== "http:" || runtime.hostname !== "127.0.0.1" || !runtime.port || runtime.origin !== runtimeOrigin) {
    throw new Error("The shared-runtime test requires an exact HTTP loopback origin.");
  }
  const sandbox = await startSandbox(Number(runtime.port), { blank: true, firstPartyOrigin: baseURL });
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.E2E_CHROMIUM_EXECUTABLE_PATH });
    const page = await browser.newPage({ baseURL });
    const request = page.request;
    const mock = sandbox.onboarding.register("retailer", sandbox.partnerOrigins.retailer);
    const pairedUrl = sandbox.origin + "/agents/retailer/chat";
    const headers = { Authorization: mock.agentAuthorization };
    const turns = [
      { label: "Check pad kit and stock", message: "I need front brake pads." },
      { label: "Use sample VIN", message: "TESTV1N0000000001" },
      { label: "One set", message: "one set" },
      { label: "Add to cart", message: "add to cart" },
    ];
    const compare = async (frame) => {
      const receipts = [];
      for (const { label } of turns) {
        const replies = frame.locator('li[data-speaker="SupercarDash"]');
        const count = await replies.count();
        await frame.getByRole("button", { name: label, exact: true }).click();
        await expect(replies).toHaveCount(count + 1);
        const last = replies.last();
        receipts.push({
          text: await last.locator(".scd-agent-reply > p").innerText(),
          cards: await last.locator(".scd-agent-card").evaluateAll(cards => cards.map(card => ({
            title: card.querySelector("h3").textContent,
            facts: Array.from(card.querySelectorAll("dl > div"), fact => ({
              label: fact.querySelector("dt").textContent, value: fact.querySelector("dd").textContent,
            })),
          }))),
          actions: await last.locator(".scd-agent-action").evaluateAll(buttons =>
            buttons.map(button => ({ label: button.textContent, message: button.value }))),
          tools: JSON.parse((await last.getAttribute("data-agent-tools"))),
        });
      }
      return receipts;
    };

    const pairedReceipts = [];
    let cursor;
    for (const { message } of turns) {
      const response = await request.post(pairedUrl, { headers, form: {
        action: message, ...(cursor ? { conversation: cursor.conversation, turn: String(cursor.turn) } : {}),
      } });
      expect(response.status()).toBe(200);
      const receipt = await response.json();
      cursor = receipt;
      pairedReceipts.push({
        text: receipt.reply.text, cards: receipt.reply.cards, actions: receipt.reply.actions, tools: receipt.reply.tools,
      });
    }
    expect(pairedReceipts[0].tools).toEqual([]);
    expect(pairedReceipts[1].tools).toEqual([{ operation: "resolve_retailer_vehicle_configuration", status: "RESOLVED", evidence: ["retailer-reviewed-installation-v2"] }]);
    expect(pairedReceipts[2].tools).toEqual([{ operation: "preview_parts_quote", status: "INTERNAL_DRAFT",
      evidence: ["sample-stock-record", "retailer-reviewed-installation-v2", "sample-direct"] }]);
    expect(pairedReceipts[2].actions.map(({ label }) => label)).toEqual(["Add to cart", "Cancel"]);
    expect(pairedReceipts[3].tools).toEqual([{ operation: "add_verified_part_to_cart", status: "CART_READY", evidence: pairedReceipts[2].tools[0].evidence }]);
    for (const surface of ["/mechanic?scenario=retailer", "/developers?scenario=retailer#pilot-demo"]) {
      await page.goto(surface);
      const frame = page.frameLocator('iframe[title="SupercarDash agent"]');
      await expect(frame.getByRole("button", { name: turns[0].label })).toBeVisible();
      expect(await compare(frame)).toEqual(pairedReceipts);
    }
    await page.goto(mock.partnerOrigin);
    await page.getByRole("button", { name: "Chat with SupercarDash" }).click();
    expect(await compare(page.frameLocator('iframe[title="SupercarDash embed"]'))).toEqual(pairedReceipts);
    await page.reload();
    const cart = page.locator("#cart-orders");
    await expect(cart).toContainText("1 × Front brake pad kit");
    await expect(cart).toContainText("VIN TESTV1N0000000001 · Configuration revision 2");
    await expect(cart).not.toContainText("Simulated order confirmed");

    for (const scenario of [
      { id: "automaker", actions: ["Review DM-101"], messages: ["Which service is due for DM-101?"], operation: "review_fleet_population", status: "RESOLVED", text: /miles overdue/ },
      { id: "supplier", actions: ["Check pad kit fitment"], messages: ["Does sample-pad-kit fit the Touring Sport?"], operation: "lookup_application", status: "VERIFIED_DIRECT_FIT", text: /verified for the Touring Sport/ },
      { id: "shop", actions: ["Review job and appointment", "Request appointment"],
        messages: ["Book an appointment for sample-pad-service.", "confirm booking"], operation: "simulate_booking", status: "SIMULATED_CONFIRMED", text: /simulated booking is confirmed/ },
    ]) {
      const pairing = sandbox.onboarding.register(scenario.id, sandbox.partnerOrigins[scenario.id]);
      await page.goto(pairing.partnerOrigin);
      await page.getByRole("button", { name: "Chat with SupercarDash" }).click();
      const frame = page.frameLocator('iframe[title="SupercarDash embed"]');
      for (const action of scenario.actions) await frame.getByRole("button", { name: action, exact: true }).click();
      const last = frame.locator('li[data-speaker="SupercarDash"]').last();
      await expect(last).toContainText(scenario.text);
      const browserTools = JSON.parse((await last.getAttribute("data-agent-tools")));
      expect(browserTools).toContainEqual(expect.objectContaining({ operation: scenario.operation, status: scenario.status }));

      if (scenario.id === "automaker") expect(browserTools[0].evidence).toEqual(["DM-101"]);
      let prior;
      for (const message of scenario.messages) {
        const response = await request.post(sandbox.origin + `/agents/${scenario.id}/chat`, {
          headers: { Authorization: pairing.agentAuthorization },
          form: { action: message, ...(prior ? { conversation: prior.conversation, turn: String(prior.turn) } : {}) },
        });
        expect(response.status()).toBe(200);
        prior = await response.json();
      }
      expect(prior?.reply.text).toMatch(scenario.text);
      expect(prior?.reply.tools).toEqual(browserTools);
    }
  } finally {
    await browser?.close();
    await sandbox.close();
  }
});
