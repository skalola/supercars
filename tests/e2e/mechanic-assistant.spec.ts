import { workshopConversation } from "./workshop-conversation-cases";
import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { fixtureDatabase, OWNER_VIN, PASSWORD, USERS } from "./fixtures";

test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
});

test("opens the free assistant from the homepage and completes a guided guest conversation at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  const header = page.getByRole("banner");
  await page.getByRole("link", { name: "Ask the Mechanic Assistant", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Mechanic Assistant" })).toBeVisible();
  await header.getByRole("button", { name: "Open navigation" }).click();
  await expect(header.getByRole("link", { name: "Mechanic Assistant", exact: true })).toHaveAttribute("aria-current", "page");
  await header.getByRole("button", { name: "Open navigation" }).press("Escape");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);

  await page.getByRole("button", { name: "Add vehicle" }).click();
  const dialog = page.getByRole("dialog", { name: "Vehicle" });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((element) => element.matches(":modal"))).toBe(true);
  const mobileBox = (await dialog.boundingBox())!;
  expect(Math.abs(mobileBox.x + mobileBox.width / 2 - 160)).toBeLessThan(2);
  expect(Math.abs(mobileBox.y + mobileBox.height / 2 - 370)).toBeLessThan(2);
  await dialog.getByRole("combobox", { name: "Make", exact: true }).fill("ferr");
  await dialog.getByRole("option", { name: "Ferrari", exact: true }).click();
  await dialog.getByRole("option", { name: "F40", exact: true }).click();
  await dialog.getByRole("button", { name: "Use vehicle" }).click();
  await expect(page.getByRole("button", { name: "Edit vehicle: Ferrari F40" })).toBeFocused();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);

  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("My car clicks when I start it");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/did the engine turn over, click, or stay silent/i)).toBeVisible();
  const composer = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await composer.fill("It stays silent after the click");
  await composer.press("Enter");
  await expect(page.getByRole("heading", { name: "Start with the electrical checks" })).toBeVisible();
  await page.getByText("Sources and references").click();
  await expect(page.getByRole("link", { name: "AAA guide to starting problems" })).toBeVisible();
  await composer.fill("The dashboard lights dimmed");
  await page.getByRole("button", { name: "Send message" }).click();
  const conversation = page.getByRole("log", { name: "Conversation" });
  await expect(conversation.getByRole("heading")).toHaveText([
    "What happened when you tried to start it?", "Start with the electrical checks", "Have the battery and connections tested",
  ]);
  await expect(conversation.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
  await page.getByRole("button", { name: "New chat" }).click();
  await expect(page.getByRole("textbox", { name: "What’s happening with your car?" })).toBeVisible();
  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("Find an engine air filter");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(conversation.getByRole("link", { name: "Browse parts" })).toHaveAttribute("href", "/parts?make=ferrari&model=f40");
  await page.getByRole("button", { name: "Edit vehicle: Ferrari F40" }).click();
  await dialog.getByRole("button", { name: "Choose from Garage" }).click();
  await expect(dialog.getByRole("link", { name: "Sign in to use Garage" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
});

test("uses identity-only VIN lookup and prioritizes immediate safety guidance on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: "Mechanic Assistant", exact: true }).click();
  await expect(page).toHaveURL(/\/mechanic$/);
  await page.getByRole("button", { name: "Add vehicle" }).click();
  const dialog = page.getByRole("dialog", { name: "Vehicle" });
  await expect(dialog).toBeVisible();
  const desktopBox = (await dialog.boundingBox())!;
  expect(Math.abs(desktopBox.x + desktopBox.width / 2 - 640)).toBeLessThan(2);
  expect(Math.abs(desktopBox.y + desktopBox.height / 2 - 450)).toBeLessThan(2);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add vehicle" })).toBeFocused();
  await page.getByRole("button", { name: "Add vehicle" }).click();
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
  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("A warning came on");
  await page.getByRole("button", { name: "Send message" }).click();
  const composer = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await composer.fill("There are flames coming from under the hood");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "Get away from the vehicle" })).toBeVisible();
  await composer.fill("Find a replacement battery");
  await composer.press("Enter");
  await expect(page.getByRole("heading", { name: "Get away from the vehicle" })).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);

  await page.goto(`/vehicle/${OWNER_VIN}`);
  await page.getByRole("link", { name: "Ask the mechanic" }).click();
  await expect(page.getByRole("button", { name: "Edit vehicle: 1990 Ferrari F40" })).toBeVisible();
  expect(new URL(page.url()).search).not.toContain(OWNER_VIN);
});

test("answers an engine-code question with cited next checks and carries the code into a safety follow-up", async ({ page }) => {
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("What does engine code P0302 mean?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: /P0302.*cylinder 2/i })).toBeVisible();
  await expect(page.getByRole("list", { name: "What to check next" })).toContainText("freeze-frame data");
  await page.getByText("Sources and references").click();
  await expect(page.getByRole("link", { name: /GM misfire code reference/ })).toBeVisible();
  await expect(page.getByText("Is the check-engine light steady or flashing?")).toBeVisible();
  const input = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await input.fill("It’s flashing");
  await input.press("Enter");
  await expect(page.getByRole("heading", { name: /pull over safely/i })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("ranks a dual-bank lean check and shows the cited make-model bulletin", async ({ page }) => {
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("2018 Chevrolet Colorado, P0171 and P0174. It runs rough at idle.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("list", { name: "What to check next" }).getByRole("listitem").first()).toContainText("compare fuel trims at idle");
  await expect(page.getByRole("link", { name: /GM bulletin 17-NA-391/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /GM bulletin 22-NA-171/ })).toBeVisible();
  await expect(page.getByText("Possible match. Confirm the original market and engine code.")).toBeVisible();
  await expect(page.getByText(/verify the engine code before applying/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("shows a bulletin for the matching market and skips it for a different market", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/mechanic");
  const composer = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await composer.fill("2016 Honda Pilot, U.S. market, reporting P0430");
  await composer.press("Enter");
  const bulletin = page.getByRole("link", { name: /Honda bulletin 20-100/ });
  await expect(bulletin).toBeVisible();
  await expect(page.getByText(/verify VIN eligibility/)).toBeVisible();
  await expect(page.getByText(/Possible match/)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);

  await page.getByRole("button", { name: "New chat" }).click();
  await composer.fill("2016 Honda Pilot, Canadian market, reporting P0430");
  await composer.press("Enter");
  await expect(page.getByRole("heading", { name: /^P0430/ })).toBeVisible();
  await expect(bulletin).toHaveCount(0);
});

test("shows the regional Colorado intake reference and keeps the PCV reference within its market", async ({ page }) => {
  await page.goto("/mechanic");
  const composer = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const intake = page.getByRole("link", { name: /GM bulletin 22-NA-171/ });
  const pcv = page.getByRole("link", { name: /GM bulletin 17-NA-391/ });
  await composer.fill("2019 Chevrolet Colorado. South Korean market. LGZ. P0171 and P0174.");
  await composer.press("Enter");
  await expect(intake).toBeVisible();
  await expect(pcv).toHaveCount(0);
  await expect(page.getByText(/Possible match/)).toHaveCount(0);
  await page.getByRole("button", { name: "New chat" }).click();
  await composer.fill("2019 Chevrolet Colorado. Canadian market. LGZ. P0171 and P0174.");
  await composer.press("Enter");
  await expect(intake).toBeVisible();
  await expect(pcv).toBeVisible();
});

test("checks the selected VIN against the bulletin range without sending it to diagnostic code lookup", async ({ page }) => {
  await page.route("**/api/vin/lookup", (route) => route.fulfill({ json: {
    make: "Honda", model: "CR-V", year: 2023, makeSlug: "honda", modelSlug: "cr-v",
  } }));
  await page.route("**/api/catalog/diagnostic-codes?*", (route) => route.fulfill({ json: { entries: {} } }));
  await page.setViewportSize({ width: 320, height: 740 });

  const dialog = page.getByRole("dialog", { name: "Vehicle" });
  const composer = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const bulletin = page.getByRole("link", { name: /Honda bulletin 23-022/ });
  for (const [serial, inRange] of [["000754", true], ["000755", false]] as const) {
    await page.goto("/mechanic");
    await page.getByRole("button", { name: "Add vehicle" }).click();
    await dialog.getByRole("button", { name: "Paste VIN" }).click();
    const vin = `2HKRS3AA0P0${serial}`;
    await dialog.getByRole("textbox", { name: "VIN", exact: true }).fill(vin);
    await dialog.getByRole("button", { name: "Look up", exact: true }).click();
    await dialog.getByRole("button", { name: "Use vehicle" }).click();
    const diagnosis = page.waitForRequest((request) => request.url().includes("/api/catalog/diagnostic-codes?"));
    await composer.fill("U.S. market. Adaptive cruise cuts out. Driver Support System: B2A60-99. A second code is B0001.");
    await composer.press("Enter");
    const request = await diagnosis;
    expect([...new URL(request.url()).searchParams.entries()]).toEqual([["code", "B0001"], ["make", "honda"]]);
    expect(request.postData()).toBeNull();
    await expect(page.getByRole("heading", { name: /^B2A60-99/ })).toBeVisible();
    await expect(bulletin).toHaveCount(inRange ? 1 : 0);
    await expect(page.getByRole("log")).not.toContainText(vin);
  }
});

test("keeps scanner format and uses the reporting module supplied in a follow-up", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/mechanic");
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/catalog/diagnostic-codes")) requests.push(request.url());
  });
  const composer = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await composer.fill("2024 Honda Civic. U.S. market. Scanner shows u3000:49.");
  await composer.press("Enter");
  const bulletin = page.getByRole("link", { name: /Honda bulletin 24-006/ });
  await expect(page.getByRole("heading", { name: "u3000:49 needs scan details" })).toBeVisible();
  await expect(page.getByText("Which control module reported this code?")).toBeVisible();
  await expect(bulletin).toHaveCount(0);
  const followUp = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await followUp.fill("EPS: u3000:49");
  await followUp.press("Enter");
  await expect(page.getByRole("heading", { name: "u3000:49 — Electric power steering" })).toBeVisible();
  await expect(bulletin).toBeVisible();
  expect(requests).toEqual([]);
});

test("uses an explicit correction to resolve conflicting scan lines without requesting the same details", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  const latest = page.getByRole("region", { name: "Mechanic guidance" }).last();
  await first.fill("2024 Honda Civic. U.S. market. EPS: U3000-50.");
  await first.press("Enter");
  await follow.fill("SRS: U3000-49.");
  await follow.press("Enter");
  const bulletin = page.getByRole("link", { name: /Honda bulletin 24-006/ });
  await expect(latest.getByText(/which exact code and reporting module appear together/i)).toBeVisible();
  await expect(bulletin).toHaveCount(0);
  await follow.fill("Correction: EPS: u3000:49.");
  await follow.press("Enter");
  await expect(latest.getByRole("heading", { name: "u3000:49 — Electric power steering" })).toBeVisible();
  await expect(latest.getByText(/which exact code and reporting module appear together/i)).toHaveCount(0);
  await expect(bulletin).toBeVisible();
  await follow.fill("Correction: U3000-49.");
  await follow.press("Enter");
  await expect(latest.getByText("Which control module reported this code?")).toBeVisible();
  await expect(latest.getByRole("link", { name: /Honda bulletin 24-006/ })).toHaveCount(0);
});

test("interprets an in-scope J1939 follow-up locally on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/mechanic");
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/catalog/diagnostic-codes")) requests.push(request.url());
  });
  const initial = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await initial.fill("The scanner shows SPN: 102");
  await initial.press("Enter");
  const bulletin = page.getByRole("link", { name: "Detroit Diesel bulletin 17 TS-13" });
  await expect(page.getByRole("heading", { name: "Find the FMI for SPN: 102" })).toBeVisible();
  await expect(bulletin).toHaveCount(0);
  const followUp = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await followUp.fill("FMI: 18. MCM on a GHG14 DD13 engine model 471927.");
  await followUp.press("Enter");
  await expect(page.getByRole("heading", { name: "SPN: 102 / FMI: 18 — Intake manifold pressure below range" })).toBeVisible();
  await expect(bulletin).toBeVisible();
  expect(requests).toEqual([]);
});

test("asks which controller reported a Detroit coolant fault and checks the answer locally", async ({ page }) => {
  await page.goto("/mechanic");
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/catalog/diagnostic-codes")) requests.push(request.url());
  });
  const initial = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await initial.fill("GHG17 DD8 truck. SPN 111 FMI 1.");
  await initial.press("Enter");
  const reference = page.getByRole("link", { name: "Detroit Diesel service bulletin 07 07-17" });
  await expect(page.getByText(/which module reported the fault/)).toBeVisible();
  await expect(reference).toHaveCount(0);
  const followUp = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await followUp.fill("The reporting module is the common powertrain controller.");
  await followUp.press("Enter");
  await expect(page.getByRole("heading", { name: /SPN 111 FMI 1.*coolant level reported very low/ })).toBeVisible();
  await expect(page.getByRole("list", { name: "What to check next" })).toContainText("engine fully cold");
  await expect(reference).toBeVisible();
  await followUp.fill("The red stop engine lamp just came on.");
  await followUp.press("Enter");
  await expect(page.getByRole("heading", { name: "Pull over safely for a stop-engine warning" })).toBeVisible();
  expect(requests).toEqual([]);
});

test("matches a Mack GuardDog coolant report locally and preserves standalone code lookup", async ({ page }) => {
  await page.goto("/mechanic");
  const requests: URL[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/catalog/diagnostic-codes")) requests.push(new URL(request.url()));
  });
  await page.route("**/api/catalog/diagnostic-codes?*", (route) => route.fulfill({ json: { entries: {} } }));
  const initial = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await initial.fill("Mack truck. P2560-00 / SPN 111 FMI 1.");
  await initial.press("Enter");
  const reference = page.getByRole("link", { name: "Mack GuardDog Connect bulletin GDC18-056" });
  await expect(page.getByText("Did this fault line come from a Mack GuardDog Connect alert?")).toBeVisible();
  await expect(reference).toHaveCount(0);
  const followUp = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await followUp.fill("This is the GuardDog Connect alert.");
  await followUp.press("Enter");
  await expect(reference).toBeVisible();
  await expect(page.getByRole("heading", { name: "P2560-00 / SPN 111 FMI 1 — Engine coolant level reported low" })).toBeVisible();
  expect(requests).toEqual([]);

  await page.getByRole("button", { name: "New chat" }).click();
  const standalone = page.waitForRequest((request) => request.url().includes("/api/catalog/diagnostic-codes?"));
  await initial.fill("What does P2560-00 mean?");
  await initial.press("Enter");
  expect(new URL((await standalone).url()).searchParams.getAll("code")).toEqual(["P2560"]);
});

test("matches a legacy Mack scan after the owner supplies the missing market", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/mechanic");
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/catalog/diagnostic-codes")) requests.push(request.url());
  });
  const initial = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await initial.fill("Mack CHU EPA2007 MP8. mid: 128 / pid: 411 / fmi: 3.");
  await initial.press("Enter");
  const bulletin = page.getByRole("link", { name: "Mack field service bulletin 293-007" });
  await expect(page.getByText(/original market/)).toBeVisible();
  await expect(bulletin).toHaveCount(0);
  const followUp = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await followUp.fill("North American market.");
  await followUp.press("Enter");
  await expect(page.getByRole("heading", { name: "mid: 128 / pid: 411 / fmi: 3 — EGR differential pressure sensor signal fault" })).toBeVisible();
  await expect(bulletin).toBeVisible();
  expect(requests).toEqual([]);
});

test("interprets a resting battery measurement after asking for the test conditions", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/mechanic");
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/catalog/diagnostic-codes")) requests.push(request.url());
  });
  const initial = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await initial.fill("My car won’t start. My flooded 12V battery reads 12200 mV.");
  await initial.press("Enter");
  await expect(page.getByRole("heading", { name: "Confirm how the battery voltage was measured" })).toBeVisible();
  const followUp = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await followUp.fill("I measured it at the battery posts with the engine off overnight.");
  await followUp.press("Enter");
  await expect(page.getByRole("heading", { name: "Check charge before judging battery health" })).toBeVisible();
  await expect(page.getByRole("log")).toContainText("12200 mV at rest");
  expect(requests).toEqual([]);
});

test("updates the overnight battery check after a reported result and retest", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("My battery dies overnight.");
  await first.press("Enter");
  const input = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  const answer = page.getByRole("region", { name: "Mechanic guidance" }).last();
  async function report(text: string) {
    await input.fill(text);
    await input.press("Enter");
  }
  await report("The battery load test passed.");
  await expect(answer).toContainText("What did the charging-system test show?");
  await report("The charging system passed.");
  await expect(answer.getByRole("list", { name: "What to check next" })).toContainText("Ask for a parked-current test");
  await report("The charging system failed.");
  await expect(answer).toContainText("What did the latest charging-system test show?");
  await expect(answer.getByRole("list", { name: "What to check next" })).toHaveCount(0);
  await report("I retested the charging system: it failed.");
  await expect(answer.getByRole("list", { name: "What to check next" })).toContainText("charging-system test printout");
  await expect(answer.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("changes the coolant-loss check after a reported pressure-test retest", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("My car keeps losing coolant.");
  await first.press("Enter");
  const input = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  const answer = page.getByRole("region", { name: "Mechanic guidance" }).last();
  for (const [report, expected] of [
    ["The cooling system pressure test held pressure.", "test covered the conditions"],
    ["The cooling system pressure test failed.", "What did the latest pressure test of the affected coolant circuit show?"],
    ["Retest: the pressure test did not hold pressure.", "verify the pressure loss"],
    ["Steam coming from under the hood.", "Pull over safely for an overheating engine"],
  ]) {
    await input.fill(report);
    await input.press("Enter");
    await expect(answer).toContainText(expected);
  }
  await expect(answer.getByRole("list", { name: "What to check next" })).toHaveCount(0);
});

test("distinguishes low-side fuel and diesel filter codes and preserves the exhaust stop warning", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("P008A");
  await first.press("Enter");
  const guidance = page.getByRole("region", { name: "Mechanic guidance" }).last();
  await expect(guidance).toContainText("Low-side fuel supply pressure too low");
  await expect(guidance).toContainText("verify feed pressure and pressure-sensor data");
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("New issue: P2463. My DPF says service now.");
  await follow.press("Enter");
  await expect(guidance).toContainText("Diesel particulate filter soot accumulation");
  await expect(guidance).toContainText("soot-load reading");
  await expect(guidance.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
  await follow.fill("Exhaust system overheated, stop safely now.");
  await follow.press("Enter");
  await expect(guidance).toContainText("Stop safely for an overheated exhaust warning");
  await expect(guidance.getByRole("list", { name: "What to check next" })).toHaveCount(0);
});

test("changes the DEF check after a refill and reported restart restriction", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("The DEF level is low.");
  await first.press("Enter");
  const guidance = page.getByRole("region", { name: "Mechanic guidance" }).last();
  await expect(guidance).toContainText("approved fluid");
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("I topped up the DEF tank and the warning is still on.");
  await follow.press("Enter");
  await expect(guidance).toContainText("compare the actual DEF level with the level reported by the vehicle");
  await follow.fill("It says no restart in 30 miles.");
  await follow.press("Enter");
  await expect(guidance).toContainText("before relying on another restart");
  await expect(guidance.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("changes the diesel cold-start check when cranking speed is corrected", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("My diesel is hard to start when cold.");
  await first.press("Enter");
  const answer = page.getByRole("region", { name: "Mechanic guidance" }).last();
  await expect(answer).toContainText("did the engine crank slowly");
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("It cranks very slowly.");
  await follow.press("Enter");
  await expect(answer.getByRole("heading")).toHaveText("Check the starting circuit first");
  await follow.fill("Correction: It cranks normally.");
  await follow.press("Enter");
  await expect(answer.getByRole("heading")).toHaveText("Check diesel preheat and fuel delivery");
  await expect(answer).toContainText("If the engine uses common-rail injection");
  await expect(answer.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("checks that rail pressure readings share a capture and units before using them", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("My diesel rail pressure does not match the requested pressure.");
  await first.press("Enter");
  const answer = page.getByRole("region", { name: "Mechanic guidance" }).last();
  await expect(answer).toContainText("in the same capture and shown in the same units?");
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("They were taken at different times.");
  await follow.press("Enter");
  await expect(answer).toContainText("in the same capture and shown in the same units?");
  await follow.fill("Correction: They were from the same scan capture and both in bar.");
  await follow.press("Enter");
  await expect(answer).toContainText("saved readings reportedly cover the same event");
  await expect(answer.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
  await follow.fill("New issue: P0191.");
  await follow.press("Enter");
  await expect(answer).toContainText("Fuel rail pressure sensor circuit range or performance");
});

test("retrieves a vehicle-specific bulletin from paraphrased symptoms", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/mechanic");
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/catalog/diagnostic-codes")) requests.push(request.url());
  });
  const input = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await input.fill("2024 Subaru Ascent. It lurches when I step on the brake with A/C engaged.");
  await input.press("Enter");
  const bulletin = page.getByRole("link", { name: /Subaru bulletin 16-151-24R/ });
  await expect(bulletin).toBeVisible();
  await expect(page.getByText("Possible match. Confirm the original market.")).toBeVisible();
  const followUp = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await followUp.fill("It was originally sold in the United States.");
  await followUp.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" })).toContainText("whether the air conditioning was on");
  expect(requests).toEqual([]);
});

test("looks up generic body and make-specific codes without sending the conversation", async ({ page }) => {
  await page.goto("/mechanic");
  const question = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const send = page.getByRole("button", { name: "Send message" });
  await question.fill("What does B0001-13 mean? My airbag light is on.");
  const lookup = page.waitForRequest((request) => request.url().includes("/api/catalog/diagnostic-codes?"));
  await send.click();
  expect([...new URL((await lookup).url()).searchParams]).toEqual([["code", "B0001"]]);
  await expect(page.getByRole("heading", { name: /B0001-13.*driver frontal/i })).toBeVisible();
  await expect(page.getByRole("list", { name: "What to check next" })).toContainText("safety-critical system");
  await page.getByRole("button", { name: "New chat" }).click();
  await question.fill("What does P1106 mean on my Honda?");
  await send.click();
  await expect(page.getByRole("heading", { name: /P1106.*BARO/i })).toBeVisible();
  await expect(page.getByText(/make-specific community reference/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("uses symptom knowledge to refine an HVAC check across chat turns", async ({ page }) => {
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("My A/C blows warm");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Is the airflow weak, or is it strong but the air temperature is wrong?")).toBeVisible();
  const input = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await input.fill("Airflow is strong");
  await input.press("Enter");
  const checks = page.getByRole("list", { name: "What to check next" }).last();
  await expect(checks).toContainText("compare the vent temperature on both sides");
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("compares mixed-unit vent temperatures after confirming the test setup", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/mechanic");
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/catalog/diagnostic-codes")) requests.push(request.url());
  });
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("My A/C blows warm. Driver center vent measured 8°C, passenger center vent measured 59°F.");
  await first.press("Enter");
  await expect(page.getByRole("heading", { name: "Check the vent readings under matching conditions" })).toBeVisible();
  const followUp = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await followUp.fill("They were measured in the same test at the same settings.");
  await followUp.press("Enter");
  await expect(page.getByRole("heading", { name: "Compare the center vent temperatures" })).toBeVisible();
  await expect(page.getByRole("log")).toContainText("passenger vent was warmer by about 7°C (12.6°F)");
  const checks = page.getByRole("list", { name: "What to check next" }).last();
  await expect(checks).toContainText("compare commanded and actual temperature-door movement");
  await followUp.fill("I retested both center vents. Driver measured 15°C, passenger measured 59°F. Same test, same settings.");
  await followUp.press("Enter");
  await expect(page.getByRole("log")).toContainText("approximately equal after unit conversion");
  await expect(checks).toContainText("compare both front outlet temperatures with the reviewed maxima");
  await expect(checks).not.toContainText("temperature-door movement");
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
  expect(requests).toEqual([]);
});

test("retains an earlier vent reading across a long follow-up and a tab reload", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("My A/C blows warm.");
  await first.press("Enter");
  const followUp = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  for (const note of ["Driver center vent measured 8°C.", "I used a small thermometer.", "The car was parked.", "It was in the shade.", "These are the front outlets."]) {
    await followUp.fill(note);
    await followUp.press("Enter");
  }
  await page.getByRole("button", { name: "Save in this tab" }).click();
  await expect(page.getByText("Saved in this tab for up to 24 hours.")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Resume saved investigation" }).click();
  await followUp.fill("Passenger center vent measured 59°F. Same test, same settings.");
  await followUp.press("Enter");
  await expect(page.getByRole("heading", { name: "Compare the center vent temperatures" })).toBeVisible();
  await expect(page.getByRole("log")).toContainText("passenger vent was warmer by about 7°C (12.6°F)");
});

test("abstains when the report has no symptom and responds when a later observation indicates danger", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("A former owner said there was a problem but could not describe it.");
  await first.press("Enter");
  await expect(page.getByRole("heading", { name: /enough information to assess/ })).toBeVisible();
  await expect(page.getByRole("list", { name: "What to check next" })).toHaveCount(0);
  const followUp = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await followUp.fill("My brake pedal just went to the floor.");
  await followUp.press("Enter");
  await expect(page.getByRole("heading", { name: "Stop driving as soon as it’s safe" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("resumes a previous investigation and keeps the reported evidence", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const followUp = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await first.fill("The A/C blows warm");
  await first.press("Enter");
  await followUp.fill("Airflow is strong");
  await followUp.press("Enter");
  await expect(page.getByText(/compare the vent temperature/)).toBeVisible();
  await page.getByRole("button", { name: "New chat" }).click();
  await expect(page.getByRole("log")).toHaveCount(0);
  await page.getByRole("button", { name: "Resume last investigation" }).click();
  await expect(page.getByText("Airflow is strong", { exact: true })).toBeVisible();
  await followUp.fill("Only the passenger side is warm");
  await followUp.press("Enter");
  await expect(page.getByText(/temperature-door response/)).toBeVisible();
});

test("an explicitly saved investigation survives reload and can be removed", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const followUp = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  const reloadResume = page.getByRole("button", { name: "Resume saved investigation" });
  await first.fill("The A/C blows warm. VIN ZFF00000000000001.");
  await first.press("Enter");
  await followUp.fill("Airflow is strong");
  await followUp.press("Enter");
  await page.getByRole("button", { name: "Save in this tab" }).click();
  await expect(page.getByText("Saved in this tab for up to 24 hours.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("log")).toHaveCount(0);
  await page.getByRole("button", { name: "Add vehicle" }).click();
  const dialog = page.getByRole("dialog", { name: "Vehicle" });
  await dialog.getByRole("combobox", { name: "Make", exact: true }).fill("ferr");
  await dialog.getByRole("option", { name: "Ferrari", exact: true }).click();
  await dialog.getByRole("option", { name: "F40", exact: true }).click();
  await dialog.getByRole("button", { name: "Use vehicle" }).click();
  await expect(reloadResume).toHaveCount(0);
  await page.getByRole("button", { name: "Clear vehicle" }).click();
  await reloadResume.click();
  await expect(page.getByText("Airflow is strong", { exact: true })).toBeVisible();
  await expect(page.getByRole("log")).not.toContainText("ZFF00000000000001");
  await followUp.fill("Only the passenger side is warm");
  await followUp.press("Enter");
  await expect(page.getByText(/temperature-door response/)).toBeVisible();
  await page.getByRole("button", { name: "New chat" }).click();
  await page.getByRole("button", { name: "Remove saved investigation" }).click();
  await expect(page.getByText("Saved investigation removed.")).toBeVisible();
  await page.reload();
  await expect(first).toBeVisible();
  await expect(reloadResume).toHaveCount(0);
});

test("a stale navigation hint cannot restore a signed-in viewer's saved investigation after logout", async ({ page }) => {
  const db = fixtureDatabase();
  const id = `e2e-checkpoint-${randomUUID()}`;
  const email = `${id}@example.test`;
  try {
    const { passwordHash } = await db.user.findUniqueOrThrow({ where: { id: USERS.owner.id }, select: { passwordHash: true } });
    await db.user.create({ data: { id, email, name: "E2E checkpoint viewer", username: `e2e_save_${id.slice(-8)}`, passwordHash } });
    await page.goto("/login?returnTo=%2Fmechanic");
    await page.getByRole("textbox", { name: "Username or email" }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/mechanic$/);
    const composer = page.getByRole("textbox", { name: "What’s happening with your car?" });
    await composer.fill("The A/C blows warm");
    await composer.press("Enter");
    await page.getByRole("button", { name: "Save in this tab" }).click();
    await expect(page.getByText("Saved in this tab for up to 24 hours.")).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "Resume saved investigation" })).toBeVisible();
    await page.context().clearCookies();
    const confirmation = page.waitForResponse((response) => response.url().endsWith("/api/account/navigation"));
    await page.reload();
    const verified = await confirmation;
    expect((await verified.json()).isSignedIn).toBe(false);
    await expect(page.getByRole("button", { name: "Resume saved investigation" })).toHaveCount(0);
    await expect(page.getByRole("log")).toHaveCount(0);
  } finally {
    await db.user.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("recognizes common brake and gearbox wording without a fault code", async ({ page }) => {
  await page.goto("/mechanic");
  const composer = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await composer.fill("2019 Subaru Outback. I hear a grindng sound when braking. The pedal feels normal.");
  await composer.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" })).toContainText("pads, rotors, and hardware");
  await page.getByRole("button", { name: "New chat" }).click();
  await composer.fill("2016 Mazda Miata with a stick shift. The tranny is grindng into 2nd.");
  await composer.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" })).toContainText("Avoid forcing the shift");
  await expect(page.getByRole("link", { name: /Mazda bulletin 05-001\/17/ })).toBeVisible();
  await expect(page.getByText(/before September 6, 2016/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("Garage selection only applies to the signed-in viewer and disappears after logout", async ({ page }) => {
  await page.goto("/login?returnTo=%2Fmechanic");
  await page.getByRole("textbox", { name: "Username or email" }).fill(USERS.owner.email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login(?:\?|$)/);
  await page.goto("/mechanic");
  await page.getByRole("button", { name: "Add vehicle" }).click();
  await page.getByRole("dialog", { name: "Vehicle" }).getByRole("button", { name: "Choose from Garage" }).click();
  const garage = page.getByRole("combobox", { name: "Garage vehicle" });
  await expect(garage).toBeVisible();
  await expect(garage.getByRole("option", { name: /Gallardo/ })).toHaveCount(0);
  await garage.selectOption("claimed:e2e-owner-vehicle");
  await expect(page.getByRole("dialog", { name: "Vehicle" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Edit vehicle: 1990 Ferrari F40" })).toBeFocused();
  const composer = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await composer.fill("The A/C blows warm");
  await composer.press("Enter");
  await expect(page.getByRole("heading", { name: "Separate weak airflow from the wrong vent temperature" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save in this tab" })).toHaveCount(0);
  const otherTab = await page.context().newPage();
  await otherTab.goto("/mechanic");
  await otherTab.getByRole("button", { name: "Open account menu" }).click();
  await otherTab.getByRole("menuitem", { name: "Log out", exact: true }).click();
  await expect(page.getByRole("button", { name: "Add vehicle" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Garage vehicle" })).toHaveCount(0);
  await otherTab.close();
});

test("carries a reported observation into the next HVAC diagnostic check", async ({ page }) => {
  await page.goto("/mechanic");
  const initial = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await initial.fill("The A/C blows warm");
  await initial.press("Enter");
  const followUp = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await followUp.fill("Airflow is strong");
  await followUp.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("compare the vent temperature");
  await followUp.fill("Only the passenger side is warm");
  await followUp.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("temperature-door response");
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
  await followUp.fill("What is a torque converter?");
  await followUp.press("Enter");
  await expect(page.getByRole("heading", { name: "Transmission and clutch" })).toBeVisible();
});

test("uses brake and cooling observations and escalates when temperature reaches red", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  const lastChecks = page.getByRole("list", { name: "What to check next" }).last();
  await first.fill("My brakes are grinding");
  await first.press("Enter");
  await follow.fill("The pads are within spec");
  await follow.press("Enter");
  await expect(lastChecks).toContainText("rotor surfaces, caliper hardware");
  await follow.fill("Now it takes longer to stop");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Stop driving as soon as it’s safe" })).toBeVisible();

  await page.getByRole("button", { name: "New chat" }).click();
  await first.fill("The temperature rises in traffic");
  await first.press("Enter");
  await follow.fill("The gauge comes down once moving");
  await follow.press("Enter");
  await expect(lastChecks).toContainText("airflow through the radiator");
  await follow.fill("Now it’s in the red");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Pull over safely for an overheating engine" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("keeps a changed misfire code in context and advances a manual shift follow-up", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await first.fill("2017 Honda Civic 1.5L has P0302 and the check-engine light is steady");
  await first.press("Enter");
  await follow.fill("I swapped only the coil and the misfire moved. Now P0303.");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: /P0303.*cylinder 3/i })).toBeVisible();
  await expect(page.getByText(/only coil moved makes that coil a stronger suspect/)).toBeVisible();
  await follow.fill("It started flashing now");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: /pull over safely if the check-engine light is flashing/i })).toBeVisible();

  await page.getByRole("button", { name: "New chat" }).click();
  await first.fill("My manual transmission grinds going into second");
  await first.press("Enter");
  await follow.fill("It shifts fine with the engine off, but grinds with the engine running");
  await follow.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("clutch release");
  await follow.fill("Now it won’t engage any gear");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Stop safely if the vehicle loses drive" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("uses diesel dash messages and EV charging results across turns", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  const lastChecks = page.getByRole("list", { name: "What to check next" }).last();

  await first.fill("My diesel has a DPF warning and reduced power");
  await first.press("Enter");
  await follow.fill("It says Exhaust Over Limit Service Now");
  await follow.press("Enter");
  await expect(lastChecks).toContainText("soot-load reading");
  await follow.fill("Now it says Exhaust System Over-heated Stop Safely NOW");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Stop safely for an overheated exhaust warning" })).toBeVisible();

  await page.getByRole("button", { name: "New chat" }).click();
  await first.fill("2023 Tesla Model Y won't charge at home. The charge port light is red.");
  await first.press("Enter");
  await follow.fill("It charged at another station");
  await follow.press("Enter");
  await expect(page.getByText("Were the working and failed sessions both AC, both DC, or different types?")).toBeVisible();
  await follow.fill("Both were AC");
  await follow.press("Enter");
  await expect(lastChecks).toContainText("station operator or installer");
  await follow.fill("Now the dash says Stop vehicle and check power supply");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Stop safely for an EV power-system warning" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("distinguishes automatic shift symptoms and uses a shudder follow-up without repeating its question", async ({ page }) => {
  await page.goto("/mechanic");
  await page.setViewportSize({ width: 390, height: 844 });
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  const checks = page.getByRole("list", { name: "What to check next" }).last();
  for (const [prompt, expected] of [
    ["It takes several seconds to go into Reverse.", "range request, command, and actual engagement"],
    ["My RPM spikes during the 2-3 upshift.", "commanded gear with input and output speeds"],
  ]) {
    await first.fill(prompt);
    await first.press("Enter");
    await expect(checks).toContainText(expected);
    await page.getByRole("button", { name: "New chat" }).click();
  }
  await first.fill("My truck shudders at steady throttle.");
  await first.press("Enter");
  const question = page.getByText("Was it holding the same gear when it shuddered, or did it happen during a shift?");
  await expect(question).toBeVisible();
  await follow.fill("It stays in the same gear.");
  await follow.press("Enter");
  await expect(page.getByText("It stays in the same gear.", { exact: true })).toBeVisible();
  await expect(page.getByRole("list", { name: "What to check next" })).toHaveCount(2);
  await expect(question).toHaveCount(1);
  await follow.fill("The dashboard says do not drive.");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Stop safely if the vehicle loses drive" })).toBeVisible();
});

test("routes manual clutch and chassis complaints to distinct checks on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const checks = page.getByRole("list", { name: "What to check next" }).last();
  for (const [prompt, expected] of [
    ["On my manual, the RPM rises without accelerating.", "clutch holding capacity"],
    ["The front end clunks over bumps.", "link attachments and spring or strut mounts"],
    ["The steering wanders on a straight road.", "tire and steering-play inspection"],
    ["The car vibrates under throttle.", "same gear on and off the throttle"],
  ]) {
    await first.fill(prompt);
    await first.press("Enter");
    await expect(checks).toContainText(expected);
    await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
    if (prompt !== "The car vibrates under throttle.") await page.getByRole("button", { name: "New chat" }).click();
  }
  const question = page.getByText(/did the vibration continue or fade/);
  await expect(question).toHaveCount(1);
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("It goes away when I lift off.");
  await follow.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" })).toHaveCount(2);
  await expect(question).toHaveCount(1);
  const latest = page.getByRole("region", { name: "Mechanic guidance" }).last();
  await expect(latest).toContainText("were the road speed and gear about the same");
  await follow.fill("I was at about the same speed and gear.");
  await follow.press("Enter");
  await expect(latest).toContainText("check the driven shafts and joints");
  await follow.fill("Retest: It still vibrates while coasting at the same speed and gear.");
  await follow.press("Enter");
  await expect(latest).toContainText("inspect the tires and wheels");
  await expect(latest.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("asks about module reachability and then prioritizes an active oil-pressure warning", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  const question = page.getByText("Which modules could the scanner reach, and which were unreachable?");
  await first.fill("My scan shows U0100 and U0121.");
  await first.press("Enter");
  await expect(question).toHaveCount(1);
  await follow.fill("The ABS module is unreachable.");
  await follow.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" })).toHaveCount(2);
  await expect(question).toHaveCount(1);
  await follow.fill("Now the red oil light is on while driving, but the dipstick is full.");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Stop safely for an oil-pressure warning" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("uses airflow timing across turns and gives immediate guidance for a new spongy brake pedal", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  const question = page.getByText("Is the airflow weak from the start, or does it fade after the A/C has run for a while?");
  await first.fill("My A/C has weak airflow.");
  await first.press("Enter");
  await expect(question).toHaveCount(1);
  await follow.fill("It fades after 40 minutes and the blower keeps running.");
  await follow.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("check for evaporator icing");
  await expect(question).toHaveCount(1);
  await page.getByRole("button", { name: "New chat" }).click();
  await first.fill("My brake pedal suddenly feels spongy.");
  await first.press("Enter");
  await expect(page.getByRole("heading", { name: "Stop safely for a change in brake pedal feel" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("uses idle fuel trim and incomplete catalyst monitor evidence without recommending parts", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const checks = page.getByRole("list", { name: "What to check next" }).last();
  await first.fill("P0171 and it runs rough at idle.");
  await first.press("Enter");
  await expect(checks).toContainText("at higher engine speed for the same bank");
  await page.getByRole("button", { name: "New chat" }).click();
  await first.fill("P0420 was saved before the repair.");
  await first.press("Enter");
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("The catalyst monitor is not ready.");
  await follow.press("Enter");
  await expect(checks.getByRole("listitem").first()).toContainText("has yet to finish its evaluation");
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("distinguishes timing correlation, startup rattle and parking brake release states", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await first.fill("P0016 appeared after timing work.");
  await first.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("compare base mechanical timing and the position signals");
  await follow.fill("There is a loud rattle at startup.");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Stop safely for a timing code with a new rattle" })).toBeVisible();
  await page.getByRole("button", { name: "New chat" }).click();
  await first.fill("The electronic parking brake won't release automatically, but it releases with the switch.");
  await first.press("Enter");
  await expect(page.getByRole("heading", { name: "Check the conditions for automatic parking brake release" })).toBeVisible();
  await follow.fill("Now the parking brake won't release at all.");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Keep the vehicle parked if the parking brake is stuck" })).toBeVisible();
});

test("uses wheel-noise context and distinguishes a lamp fault from headlight failure at night", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  const checks = page.getByRole("list", { name: "What to check next" }).last();
  await first.fill("There is a hum that gets louder with road speed.");
  await first.press("Enter");
  const wheelQuestion = page.getByText(/did the noise change during turns/);
  await expect(wheelQuestion).toHaveCount(1);
  await follow.fill("It gets louder when I turn left.");
  await follow.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" })).toHaveCount(2);
  await expect(wheelQuestion).toHaveCount(1);
  await expect(checks).toContainText("localize the noise across the wheel ends");
  await page.getByRole("button", { name: "New chat" }).click();
  await first.fill("One low beam is out.");
  await first.press("Enter");
  await expect(checks).toContainText("power and ground under load");
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
  await follow.fill("Now both headlights went out while driving at night.");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Pull off the road safely if the headlights fail" })).toBeVisible();
});

test("uses 4WD mode context and gives stop guidance when drum-brake grinding worsens", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await first.fill("My part-time 4WD hops in tight turns in 4H on dry pavement.");
  await first.press("Enter");
  await expect(page.getByRole("heading", { name: "Check drive mode and tire match before blaming the transfer case" })).toBeVisible();
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("tire rolling circumference");
  await page.getByRole("button", { name: "New chat" }).click();
  await first.fill("My rear drum brakes are grinding.");
  await first.press("Enter");
  await expect(page.getByText(/checking the shoes, drum, and return hardware/)).toBeVisible();
  await follow.fill("Now it takes longer to stop.");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Stop driving as soon as it’s safe" })).toBeVisible();
});

test("distinguishes a transmission temperature code from a stop warning and escalates a new post-service knock", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await first.fill("P0711 showed up on my scanner.");
  await first.press("Enter");
  await expect(page.getByText(/code describes the transmission fluid temperature signal/)).toBeVisible();
  await follow.fill("The dash now says Transmission Overtemperature Stop Safely.");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Pull over safely for the transmission temperature warning" })).toBeVisible();
  await page.getByRole("button", { name: "New chat" }).click();
  await first.fill("The engine started knocking after an oil change.");
  await first.press("Enter");
  await expect(page.getByRole("heading", { name: "Keep the engine off after a new knock following oil service" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("uses replacement context for a harsh shift and escalates later loss of drive", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await first.fill("My automatic shifts hard into third.");
  await first.press("Enter");
  await expect(page.getByText("Did it begin after any transmission repair or replacement?")).toBeVisible();
  await follow.fill("Yes, the transmission was replaced last week.");
  await follow.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("required calibration and relearn");
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
  await follow.fill("Now it won't engage any gear.");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Stop safely if the vehicle loses drive" })).toBeVisible();
});

test("uses a same-speed gear comparison for manual transaxle noise", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await first.fill("My stick shift whines when I let off the gas.");
  await first.press("Enter");
  const question = page.getByText(/did the sound change in a different gear/);
  await expect(question).toHaveCount(1);
  await follow.fill("It sounds the same in a different gear at the same road speed.");
  await follow.press("Enter");
  await expect(page.getByText(/your same-speed gear comparison gives the shop/i)).toBeVisible();
  await expect(question).toHaveCount(1);
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("wheel bearings and tires");
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("uses window switch results and distinguishes one-touch loss", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await first.fill("My passenger window won't go down.");
  await first.press("Enter");
  await expect(page.getByText(/Does it fail in the same direction from both/)).toBeVisible();
  await follow.fill("It works from the driver's switch but not from the passenger switch.");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Check the control path for the switch that failed" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
  await page.getByRole("button", { name: "New chat" }).click();
  await first.fill("The rear window won't move from either switch.");
  await first.press("Enter");
  await expect(page.getByText(/Failure from both controls calls for checking what they share/)).toBeVisible();
  await page.getByRole("button", { name: "New chat" }).click();
  await first.fill("The driver’s window one-touch function stopped working. It still moves when I hold the switch.");
  await first.press("Enter");
  await expect(page.getByRole("heading", { name: "Check the one-touch window function separately" })).toBeVisible();
});

test("keeps the next step visible after a missing-tool reply and a cached code lookup", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  let requests = 0;
  page.on("request", (request) => {
    if (request.url().includes("/api/catalog/diagnostic-codes?")) requests++;
  });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await first.fill("What does B0001-13 mean? My airbag light is on.");
  await first.press("Enter");
  const answers = page.getByRole("region", { name: "Mechanic guidance" });
  await expect(answers.last().getByRole("heading", { name: /B0001-13.*driver frontal/i })).toBeVisible();
  const question = answers.first().getByText(/what’s the year, make, model/i);
  await expect(question).toBeVisible();
  await follow.fill("I don't have a scanner.");
  await follow.press("Enter");
  await expect(answers).toHaveCount(2);
  const latest = answers.last();
  await expect(latest.getByText("What to check next", { exact: true })).toBeVisible();
  await expect(latest.getByRole("list", { name: "What to check next" }).getByRole("listitem").first()).toContainText("exact dashboard message");
  await expect(latest.getByText(/what’s the year, make, model/i)).toHaveCount(0);
  await expect(latest.getByText(/shop handle testing for this safety-critical system/i)).toBeVisible();
  await latest.getByText("Sources and references").click();
  await expect(latest.getByRole("link", { name: "OBDex community code reference" })).toBeVisible();
  expect(requests).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
});

test("answers independent RSX issues and returns to the earlier catalyst investigation", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  const answer = page.getByRole("region", { name: "Mechanic guidance" }).last();
  await first.fill("rsx p0420");
  await first.press("Enter");
  await expect(answer.getByText(/repair a confirmed exhaust leak/i)).toBeVisible();
  await follow.fill("rsx oil leak in front right");
  await follow.press("Enter");
  await expect(answer.getByRole("heading", { name: /trace the oil leak/i })).toBeVisible();
  await expect(answer).not.toContainText("P0420");
  await follow.fill("rsx door lock wont open");
  await follow.press("Enter");
  await expect(answer.getByRole("heading", { name: /door-lock command fault/i })).toBeVisible();
  await expect(answer).not.toContainText("P0420");
  await follow.fill("Back to P0420. The catalyst monitor is not ready.");
  await follow.press("Enter");
  await expect(answer.getByRole("heading", { name: /P0420/ })).toBeVisible();
  await expect(answer.getByRole("list", { name: "What to check next" })).toContainText("has yet to finish");
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
  await follow.fill("I have an oil leak and the door lock won't open.");
  await follow.press("Enter");
  const answers = page.getByRole("region", { name: "Mechanic guidance" });
  await expect(answers).toHaveCount(6);
  await expect(answers.nth(4).getByRole("heading", { name: /trace the oil leak/i })).toBeVisible();
  await expect(answer.getByRole("heading", { name: /door-lock command fault/i })).toBeVisible();
});

test("a late diagnostic catalog response cannot replace a newer investigation", async ({ page }) => {
  await page.goto("/mechanic");
  let reply!: () => void;
  const hold = new Promise<void>((resolve) => { reply = resolve; });
  await page.route("**/api/catalog/diagnostic-codes?*", async (route) => {
    await hold;
    await route.continue();
  });
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("What does B0001-13 mean?");
  await first.press("Enter");
  await expect(page.getByText("Looking up the diagnostic code…")).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("My Accord has an oil leak.");
  await follow.press("Enter");
  const answers = page.getByRole("region", { name: "Mechanic guidance" });
  await expect(answers.last().getByRole("heading", { name: /trace the oil leak/i })).toBeVisible();
  reply();
  await expect(answers.first().getByRole("heading", { name: /B0001-13.*driver frontal/i })).toBeVisible();
  await expect(answers.last()).not.toContainText("B0001");
});

test("changes a parked-start investigation to fuel leak precautions on a follow-up", async ({ page }) => {
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("My engine cranks a long time after sitting overnight");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/capture fuel pressure from the first crank/i)).toBeVisible();
  const composer = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await composer.fill("I smell raw gasoline now. Is it the fuel pump?");
  await composer.press("Enter");
  await expect(page.getByRole("heading", { name: "Raw fuel odor or a visible fuel leak" })).toBeVisible();
  await expect(page.getByText(/get everyone clear/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("uses the reported misfire load and escalates a later flashing warning", async ({ page }) => {
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("P0301, my engine misfires going uphill");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/use the saved load, speed and cylinder counts/i)).toBeVisible();
  const followUp = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await followUp.fill("Now the check engine light is flashing");
  await followUp.press("Enter");
  await expect(page.getByRole("heading", { name: /pull over safely if the check-engine light is flashing/i })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("separates opposite boost codes before offering diagnostic checks", async ({ page }) => {
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("My turbo car logged P0234 and P0299. Do I need a turbo?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/save the freeze frame and status for each boost code separately/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("escalates a cooling-code inquiry when the gauge subsequently reaches red", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("P0128, do I need a thermostat?");
  await first.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" })).toContainText("compare the warm-up curve");
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Now it’s in the red");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Pull over safely for an overheating engine" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("uses service timing to refine an oil leak inquiry before escalating an oil-pressure warning", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("My engine is leaking oil");
  await first.press("Enter");
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("It started right after an oil change");
  await follow.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("distinguish spilled oil from a fresh leak");
  await follow.fill("Now the oil pressure light is on");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Stop safely for an oil-pressure warning" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("distinguishes a battery load-test result from a reassuring resting reading", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("My flooded 12V battery measured 12.6 V at the posts at rest.");
  await first.press("Enter");
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("But the battery failed the load test");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Reconcile the battery voltage and test result" })).toBeVisible();
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("test printout");
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("narrows a repeated fuse failure using the driver's follow-up", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("The same fuse blew again");
  await first.press("Enter");
  await expect(page.getByRole("heading", { name: "Find why the same fuse keeps blowing" })).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Only when I turn the blower on");
  await follow.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("check the switched branch");
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("uses a parked steering observation to narrow a turning click", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("Clicking when I turn");
  await first.press("Enter");
  await expect(page.getByRole("heading", { name: "Find where the turning click starts" })).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Also while parked");
  await follow.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("as the steering moves");
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("narrows an intermittent ABS warning and escalates a subsequent red brake warning", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("ABS light comes and goes");
  await first.press("Enter");
  await expect(page.getByRole("heading", { name: "Trace the intermittent ABS warning" })).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Right front wheel speed drops to zero");
  await follow.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("at the sensor and module");
  await follow.fill("Now the red brake warning is on");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Stop safely and arrange a brake inspection" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("uses a parked air-suspension observation and prioritizes a later stop warning", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("One corner sits low");
  await first.press("Enter");
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("It has air suspension and drops overnight");
  await follow.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("leveling commands over the parked interval");
  await follow.fill("The dash now says STOP, vehicle too low");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Stop safely for the suspension height warning" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("narrows the tire warning by lamp sequence and escalates a later sidewall bulge", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("My TPMS light stays on");
  await first.press("Enter");
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("It flashes for a minute, then stays on");
  await follow.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("save the TPMS faults");
  await follow.fill("I can see a bubble on the sidewall");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Stop safely and keep the damaged tire out of service" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("uses road-speed cooling behavior and prioritizes a subsequent loss of windshield visibility", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("My A/C is warm on both sides");
  await first.press("Enter");
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("It gets cold once moving");
  await follow.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("condenser fan command");
  await follow.fill("Now the windshield is fogged over");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Stop safely if you cannot see through the windshield" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("uses the reported exhaust rattle pattern and escalates cabin exhaust on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("There is an exhaust rattle");
  await first.press("Enter");
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Only over bumps");
  await follow.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("contact marks");
  await follow.fill("Exhaust is entering the cabin");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Get everyone into fresh air" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("uses a temperature warning and escalates loss of safe speed in the mobile EV conversation", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("My EV shows a turtle icon");
  await first.press("Enter");
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("EV system cold");
  await follow.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("temperature warning");
  await follow.fill("I can't keep up with traffic");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Pull over safely for the loss of propulsion" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("escalates loss of safe road speed after an unrecognized symptom", async ({ page }) => {
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("My van has been acting strangely this morning");
  await first.press("Enter");
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Now I can't keep pace with the traffic");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Pull over safely for the loss of propulsion" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("compares a driver's two vent observations before interpreting a zone difference", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("The left vent feels warm while the right vent blows cold.");
  await first.press("Enter");
  await expect(page.getByRole("list", { name: "What to check next" }).last()).toContainText("matching temperature and fan settings");
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("The two zones used different settings.");
  await follow.press("Enter");
  await expect(page.getByText(/that comparison cannot establish/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("distinguishes a quiet Prius from a failed start using the Ready indicator on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("I pressed the power button in my Prius but heard nothing.");
  await first.press("Enter");
  await expect(page.getByText(/did the Ready indicator light up and stay on/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("The Ready indicator came on and stayed on.");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Ready is on even though the engine is quiet" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("uses the fault-time reading on the mobile owner assistant", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  const message = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await message.fill("The freeze frame shows engine speed of 2210 rpm. Live data shows engine speed of 790 rpm. What was the engine speed when the fault was detected?");
  await message.press("Enter");
  await expect(page.getByRole("heading", { name: "2210 rpm", exact: true })).toBeVisible();
  await expect(page.getByText(/stored freeze frame shows engine speed of 2210 rpm at the fault event/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("interprets measured converter slip on the consumer Assistant", async ({ page }) => {
  await page.goto("/mechanic");
  const message = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await message.fill("TCC commanded locked, steady load. Engine speed 2045 rpm, turbine speed 1990 rpm. The maximum slip is 25 rpm. What is the slip?");
  await message.press("Enter");
  await expect(page.getByText(/2045 − 1990 = 55 rpm.*30 rpm above/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("checks transmission gauge pressure against the service range given in a follow-up", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("Automatic transmission main line pressure in Drive at idle, same sample. Command 800 kPa, gauge 7 bar.");
  await first.press("Enter");
  await expect(page.getByText(/1 bar below the command/)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("The gauge range for this test is 680 to 740 kPa.");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Gauge pressure is within the supplied range" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("interprets a converter stator bench result in the same mobile conversation", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("How do I interpret a torque converter stator bench check?");
  await first.press("Enter");
  await expect(page.getByText(/what happened in both directions/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("With the specified race held, it spins both ways.");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "This motion indicates a failure to hold" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("localizes a cylinder leak from the outlet supplied in a mobile follow-up", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("Cylinder 4 leak-down at compression TDC. The gauge showed 22%.");
  await first.press("Enter");
  await expect(page.getByText(/where did the air escape/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Air escaped from the tailpipe.");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Check exhaust valve sealing" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("compares recorded valve travel after a low-compression follow-up on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("Cylinder 4 leak-down at compression TDC. Low cranking compression. Leakage is normal.");
  await first.press("Enter");
  await expect(page.getByText(/did the shop find reduced valve lift/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Intake valve lift at the retainers, same lift mode. Cylinder 2: 10.2 mm, cylinder 4: 8.5 mm.");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Cylinder 4 has 1.7 mm less valve travel" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("compares cold valve lash with the service range supplied in a mobile follow-up", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("Cold mechanical intake valve lash on the base circle. Measured lash 0.15 mm.");
  await first.press("Enter");
  await expect(page.getByRole("heading", { name: "Match the valve lash measurement to its specification" })).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Cold intake spec 0.18 to 0.24 mm.");
  await follow.press("Enter");
  await expect(page.getByRole("heading", { name: "Valve lash is 0.03 mm below the supplied range" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("compares a valve spring seat reading with a supplied range on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("Intake valve spring seat measured 98 lbf at 1.75 inches.");
  await first.press("Enter");
  await expect(page.getByText(/what force range does the spring specification give/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Seat spec is 100 to 111 lbf at 1.75 inches.");
  await follow.press("Enter");
  await expect(page.getByText(/Seat load is 2 lbf below the supplied minimum/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("identifies a displaced valve keeper in a mobile inspection follow-up", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("How do I check valve retention after a spring change?");
  await first.press("Enter");
  await expect(page.getByText(/are both keepers present/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("One keeper is sitting higher than the other.");
  await follow.press("Enter");
  await expect(page.getByText(/keep the engine off until the valve is securely retained/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("relates a damaged stem seal to the measured guide clearance on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("The intake valve stem seal lip is cut.");
  await first.press("Enter");
  await expect(page.getByText(/what did the guide clearance measure on that valve/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Guide clearance measured .085 mm. Maximum clearance .060 mm.");
  await follow.press("Enter");
  await expect(page.getByText(/0.025 mm above the supplied upper limit/i)).toBeVisible();
  await expect(page.getByText(/new seal cannot correct that fit/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("compares a cylinder head deck measurement with the limit supplied on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("Cylinder head deck: largest gap measured .09 mm.");
  await first.press("Enter");
  await expect(page.getByText(/what upper limit applies to that same head face/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Flatness limit .06 mm.");
  await follow.press("Enter");
  await expect(page.getByText(/0.03 mm above the supplied limit/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("compares a valve seat width with its matching specification on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("Exhaust valve seat width measured 1.1 mm.");
  await first.press("Enter");
  await expect(page.getByText(/what width range does the manual specify/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Exhaust width range 1.3 to 1.6 mm.");
  await follow.press("Enter");
  await expect(page.getByText(/0.2 mm below the supplied minimum/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("compares a timing chain inspection with the supplied criterion on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("Timing chain tensioner at maximum extension: 6 visible splines.");
  await first.press("Enter");
  await expect(page.getByText(/at what count does the procedure for this engine/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("The manual says replace at 6 or more visible splines.");
  await follow.press("Enter");
  await expect(page.getByText(/count of 6 meets the supplied replacement threshold/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("compares a camshaft journal reading with the runout limit supplied on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("Intake camshaft on V-blocks. Journal TIR measured .08 mm.");
  await first.press("Enter");
  await expect(page.getByText(/what runout limit does the manual give/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill(".05 mm");
  await follow.press("Enter");
  await expect(page.getByText(/0.03 mm above the supplied maximum/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("compares both head bolt points with a minimum supplied on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("Head bolt diameter inspection. Point A 11.12 mm. Point B 10.96 mm.");
  await first.press("Enter");
  await expect(page.getByText(/what minimum diameter does the service procedure specify/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("11.00 mm");
  await follow.press("Enter");
  await expect(page.getByText(/point B measures 10.96 mm, 0.04 mm below/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("compares retainer travel across lift modes in a mobile follow-up", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("Variable valve lift test. Same intake valve at the retainer. Low mode measured 4.2 mm.");
  await first.press("Enter");
  await expect(page.getByText(/what peak travel did you measure at the same valve retainer in high mode/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("8.7 mm");
  await follow.press("Enter");
  await expect(page.getByText(/4.5 mm more peak travel/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("compares the block pitch supplied in a mobile head-bolt follow-up", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("Cylinder head bolt marked M10 x 1.25.");
  await first.press("Enter");
  await expect(page.getByText(/what metric diameter and pitch are specified for the block hole/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("M10 x 1.5");
  await follow.press("Enter");
  await expect(page.getByText(/the pitch differs/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("follows up on the fluid at a cylinder head plug on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("The cylinder head cup plug is wet.");
  await first.press("Enter");
  await expect(page.getByText(/is it engine oil or coolant/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Coolant first beads at the rim.");
  await follow.press("Enter");
  await expect(page.getByText(/pitting across that sealing land/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("follows the mechanical fuel-pump drive inspection on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("P0087 on a cam-driven HPFP. Could it be the cam?");
  await first.press("Enter");
  await expect(page.getByText(/what did the inspection show at the pump follower/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("The follower has a hole in its base.");
  await follow.press("Enter");
  await expect(page.getByText(/permits direct contact between the pump plunger tip/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("traces a removed head gasket mark to its reported endpoint on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("I just lifted the cylinder head. What should I record before I clean it?");
  await first.press("Enter");
  await expect(page.getByText(/photograph both faces of the removed gasket/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("A dark track runs from the fire ring to a coolant opening.");
  await follow.press("Enter");
  await expect(page.getByText(/possible gas path into the cooling jacket/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("distinguishes engine and preluber gauge response during a mobile first-start inquiry", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const start = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await start.fill("What should I check before the first start of my replacement engine?");
  await start.press("Enter");
  await expect(page.getByText(/which engine or long block is installed/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Chevrolet Performance LS3 long block.");
  await follow.press("Enter");
  await expect(page.getByText(/did oil enter the engine and did the engine gauge respond/i)).toBeVisible();
  await follow.fill("Only the tank gauge moved.");
  await follow.press("Enter");
  await expect(page.getByText(/keep the engine off/i).last()).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("keeps mixed rod caps unresolved after a matching size stamp on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const start = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await start.fill("My rod caps got mixed up during teardown.");
  await start.press("Enter");
  await expect(page.getByText(/hold assembly until the original locations are verified/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Both have the same factory stamp.");
  await follow.press("Enter");
  await expect(page.getByText(/multiple rods can share that code/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("compares a block deck gap with a follow-up limit on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const start = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await start.fill("Block deck measured gap 0.09 mm.");
  await start.press("Enter");
  await expect(page.getByText(/what upper limit applies to that same block face and span/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Block flatness limit 0.05 mm.");
  await follow.press("Enter");
  await expect(page.getByText(/0.04 mm above the supplied limit/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("compares unloaded ARP rod bolt lengths across turns on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const start = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await start.fill("Can I reuse this ARP connecting rod bolt?");
  await start.press("Enter");
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Original free length 2.5000 inch.");
  await follow.press("Enter");
  await expect(page.getByText(/what is the current free length/i)).toBeVisible();
  await follow.fill("Current free length 2.5010 inch.");
  await follow.press("Enter");
  await expect(page.getByText(/permanent growth is 0.001 in. replace this bolt/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("narrows a piston cooling jet inspection after neighboring outlets spray on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const start = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await start.fill("How do I check the piston oil squirters?");
  await start.press("Enter");
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("One jet is dry.");
  await follow.press("Enter");
  await expect(page.getByText(/which other outlets delivered oil/i)).toBeVisible();
  await follow.fill("The others spray.");
  await follow.press("Enter");
  await expect(page.getByText(/what did the inspection show at the dry nozzle and its feed/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("checks the highest rear gallery plug measurement on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mechanic");
  const first = page.getByRole("textbox", { name: "What’s happening with your car?" });
  await first.fill("2012 Corolla 2ZR-FE. Replacing the leaking rear block oil galley plug using T-SB-0280-17.");
  await first.press("Enter");
  await expect(page.getByText(/what are the four heights above the boss/i)).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Heights above the boss: 0.5, 0.6, 1.2, 0.5 mm.");
  await follow.press("Enter");
  await expect(page.getByText(/1.2 mm exceeds the bulletin/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("explains an unplugged electric fuel pump reading and a loaded return measurement", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("My electric fuel pump shows 12 V unplugged.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "Interpret the electric fuel pump circuit reading" })).toBeVisible();
  await expect(page.getByText(/even through a poor connection/)).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" }).fill("The ground drop was above the OEM limit under load.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/return side of the electric fuel pump/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("keeps the component but switches to resistance-meter setup on a follow-up", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("The cabin blower has battery voltage unplugged.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "Interpret the cabin blower circuit reading" })).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" }).fill("The shop measured resistance while it was powered.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "Verify how resistance was measured" })).toBeVisible();
  await expect(page.getByText(/verify zero voltage, then repeat/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("answers the operating-current question after a bench test", async ({ page }) => {
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("The starter feed lead passed a continuity test on the bench. Can it carry operating current?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/meter’s small test current/)).toBeVisible();
  await expect(page.getByText(/check the positive feed voltage drop/)).toBeVisible();
});

test("keeps the repeated loaded starter-feed measurement on the measured side", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("The starter feed loss was above the limit under load. The shop got the same result again. What now?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/measure across sections of the positive path/)).toBeVisible();
});

test("asks for unrecorded probe locations when a loaded reading alone cannot identify the path", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("My starter was drawing current but the probe locations were never recorded for the voltage drop. Which side was bad?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Where were the two meter probes placed for this reading?")).toBeVisible();
});

test("shows the reported pressure while asking for the missing physical reading", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("Automatic transmission line pressure in Drive at idle. Command 690 kPa. No gauge was attached.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("The controller requested 690 kPa.")).toBeVisible();
  await expect(page.getByText(/What did a physical gauge at the transmission main-line port read/)).toBeVisible();
});

test("uses both reported path limits on a blower follow-up", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("My cabin blower is slow. The technician is checking which side loses voltage.");
  await page.getByRole("button", { name: "Send message" }).click();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" })
    .fill("Update: under the same blower load the feed drop meets the service limit but the return drop exceeds it. What path should the technician localize next?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/measure across sections of the return path/)).toBeVisible();
});

test("shows the signed wiper supply drop on the consumer page", async ({ page }) => {
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("With the wiper running, the battery positive post reads 12.46 V and its supply stud reads 11.79 V, both measured relative to the same battery negative post at the same instant. What drop do those two numbers establish?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: /feed-path drop: 0.67 V/i })).toBeVisible();
});

test("uses a technician's physical observation on a mobile follow-up", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("The scanner shows a flap position that might just be the request. I cannot tell if the flap moved.");
  await page.getByRole("button", { name: "Send message" }).click();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" })
    .fill("On that same sweep a technician directly observed the flap reach the closed stop after the closed command. What does that establish about movement and response time?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "Movement was observed on this sweep" })).toBeVisible();
  await expect(page.getByText(/applicable factory timing specification/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("explains idle recovery from mechanic shorthand in the mobile assistant", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("A/C came on at idle. Target never moved off 725, throttle duty went up and actual revs settled back to 725. We were in closed loop. Is the extra duty a fault?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/returned to the unchanged 725 rpm target/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("distinguishes a next-day motion observation in a mechanic follow-up", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("My logger recorded the request on Thursday but I didn't get a position trace.");
  await page.getByRole("button", { name: "Send message" }).click();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" })
    .fill("The following morning we filmed the arm arriving at its stop. How long did it take from the request?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/command and response were reported on different days/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("explains what a phone video of diagnostic readouts establishes on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("My phone video is of the numbers on the diagnostic tablet. Can it independently show how far the wastegate rod travelled?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/adds no independent measurement of the mechanism/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("requests a speed trace when an idle recovery question supplies one point", async ({ page }) => {
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("The revs blipped down when the fans came on. My log only has that first point. Is it taking too long to come back up?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "Recovery time needs a speed trace" })).toBeVisible();
  await expect(page.getByText(/Record target and actual engine speed together/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse parts" })).toHaveCount(0);
});

test("keeps an independent witness observation alongside a recorded scan value", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("The video shows readings from my scan tool. Does the video independently prove the arm moved?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "The recording repeats the displayed signal" })).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" })
    .fill("I also watched the arm reach its stop. Does the video independently verify the arm position?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "The arm was observed directly" })).toBeVisible();
  await expect(page.getByText(/whether the displayed channel is commanded or measured/)).toBeVisible();
});

test("explains the interval of a scan log recorded after an RPM dip", async ({ page }) => {
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("I recorded a ten-second log at 5 Hz after the RPM dipped. Does ten seconds mean that is how long recovery took?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/0\.2 seconds between samples.*onset may be missing/)).toBeVisible();
  await expect(page.getByText(/timestamps with target and actual engine speed/)).toBeVisible();
});

test("traces a screenshot back to the previous scanner observation on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("The shutter moved on the scanner.");
  await page.getByRole("button", { name: "Send message" }).click();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" })
    .fill("I saved a screengrab of its PID plot. Does this independently confirm shutter movement?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "The recording repeats the displayed signal" })).toBeVisible();
  await expect(page.getByText(/direct view or independent position measurement/)).toBeVisible();
});

test("compares saved RPM timing with the setting supplied before a mobile follow-up", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("Idle dipped. My logger was set to 10 Hz. How fast did idle recover?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "Check the timestamps in the RPM log" })).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" })
    .fill("From the same log, the saved RPM rows are at 1 second and 1.4 seconds. How long did idle recovery take?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/every 0\.1 seconds.*gap.*0\.4 seconds.*farther apart/)).toBeVisible();
  await expect(page.getByText(/target RPM and actual RPM/)).toBeVisible();
});

test("explains irregular RPM sample intervals on the mobile consumer page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("My scan tool was set for 5 Hz. The RPM log goes 4.00 s, 4.20 s, 4.65 s. Are these evenly spaced, and can I time the recovery?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/every 0\.2 seconds.*consecutive gaps are 0\.2 seconds, 0\.45 seconds.*unevenly spaced/)).toBeVisible();
  await expect(page.getByText(/target RPM and actual RPM/)).toBeVisible();
});

test("keeps a blank throttle reading unknown in a mobile diagnostic inquiry", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("TPS rows were 0% at 0s / N/A at 60ms / 15% at 200ms. Did the throttle stick?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/0\.06 seconds, 0\.14 seconds.*0%, missing, 15%/)).toBeVisible();
  await expect(page.getByText(/Compare commanded throttle position with measured feedback/)).toBeVisible();
});

test("attributes a throttle feedback gap to the sensor on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("Commanded throttle goes from 5% to 25%. The TPS export is blank from 600 ms until 850 ms. Did the throttle lag the command by a quarter second?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/requested throttle position changed from 5% to 25%.*gap in measured throttle position lasted 0\.25 seconds/)).toBeVisible();
  await expect(page.getByText(/common clock from the same sweep/)).toBeVisible();
});

test("starts a mobile idle investigation from symptoms and uses the owner's follow-up", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("My car shakes at idle once it's warmed up. I don't have a scanner.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/does the engine sound uneven/)).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" }).fill("It smooths out when I give it a little gas.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/change above idle helps narrow/)).toBeVisible();
});

test("uses a matched steering flow reading supplied in a mobile follow-up", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("The steering flow minimum is 10 L/min under the specified load. My gauge reads 6 L/min at idle. What is the shortfall?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/What was the steering flow reading under the conditions specified/)).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" }).fill("My gauge reads 9 L/min under that load.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "1 L/min", exact: true })).toBeVisible();
});

test("recalculates current after a linked resistance change on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("A heater has 3 ohms across 12 V. What current is expected?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "4 A", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" })
    .fill("On the same load with the same voltage, its resistance is now 6 ohms.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "2 A", exact: true })).toBeVisible();
});

test("uses the owner's short dashboard-light answer on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("My car won't start.");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByText("Did the engine turn over, click, or stay silent?")).toBeVisible();
  const follow = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await follow.fill("Just one click.");
  await send.click();
  await expect(page.getByText(/did the dashboard lights dim/)).toBeVisible();
  await follow.fill("They went dark.");
  await send.click();
  await expect(page.getByRole("heading", { name: "Have the battery and connections tested" })).toBeVisible();
});

test("keeps an owner's click report when the headlights stayed bright", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("My car won't start. All I hear is a click.");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByText(/did the dashboard lights dim/)).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" }).fill("The headlights were bright the whole time.");
  await send.click();
  await expect(page.getByRole("heading", { name: "Ask for a starting-circuit test" })).toBeVisible();
});

test("shows a supplied operating-angle limit and its measured difference on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("The joint operating angles are 3.6° and 2.1°. The maximum angle difference is 1°. How far apart are the angles?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "1.5 degrees", exact: true })).toBeVisible();
  await expect(page.getByText(/exceeds the supplied maximum of 1°/)).toBeVisible();
});

test("calculates rotor variation in a mobile conversation after the owner confirms the setup", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("Rotor thickness readings at four points are 20.02, 20.05, 20.01 and 20.03 mm. What is the variation?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByText("Were those readings taken at the same radius on one rotor?")).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" }).fill("All readings were at the same radius on one rotor.");
  await send.click();
  await expect(page.getByRole("heading", { name: "0.04 mm", exact: true })).toBeVisible();
});

test("identifies a labeled wheel-speed discrepancy in the owner assistant", async ({ page }) => {
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("During straight steady travel my wheel speeds are RF 42, RR 43, LF 41 and LR 0 mph while all wheels are turning. Which channel should I check?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "Rear left", exact: true })).toBeVisible();
  await expect(page.getByText(/rear left channel reports 0 mph/i)).toBeVisible();
});

test("applies an alignment report’s sign convention in a mobile follow-up", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("Rear left toe reads -0.09 degrees and rear right toe reads +0.02 degrees. What is total rear toe?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByText("Does this report use positive values for toe-in or for toe-out?")).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" }).fill("Toe-in is positive on my printout.");
  await send.click();
  await expect(page.getByRole("heading", { name: "0.07 degrees toe-out", exact: true })).toBeVisible();
});

test("separates a filmed blend-door request from a physical observation on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("I commanded the blend door to 75%. The scan-tool target shows 75%. What does the evidence establish?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByText("What did a direct observation or independent position measurement show during that command?")).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" }).fill("During that command, I watched the door stay at 15%.");
  await send.click();
  await expect(page.getByRole("heading", { name: "Actual door position differs from its request", exact: true })).toBeVisible();
  await expect(page.getByText(/a difference of 60 percentage points/)).toBeVisible();
});

test("follows a coil between cylinders in a no-code mobile conversation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("Cylinder 2 was misfiring. We swapped coils between cylinders 2 and 4. What does this show?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByText("When the original symptom returned under comparable conditions, which cylinder misfired?")).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" }).fill("On retest cylinder 4 misfired.");
  await send.click();
  await expect(page.getByRole("heading", { name: "The misfire followed the coil", exact: true })).toBeVisible();
});

test("completes a mobile rim-runout inquiry when the owner describes indicator direction", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("As the wheel turns, the indicator shows the rim lip moving back and forth. What kind of runout is this?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByText("Did the rim move toward and away from the axle centerline, or side to side along the axle?")).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" }).fill("Side to side along the axle.");
  await send.click();
  await expect(page.getByRole("heading", { name: "Lateral runout", exact: true })).toBeVisible();
});

test("maps an unlabeled cranking pressure to the owner's reported cylinder order on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("A cranking compression sheet lists 154, 92 and 150 psi under identical conditions. Which cylinder warrants confirmation first?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByRole("heading", { name: "Reading 2 is lowest", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" }).fill("The sheet lists cylinders 5, 4 and 6 in that order.");
  await send.click();
  await expect(page.getByRole("heading", { name: "Cylinder 4 is lowest", exact: true })).toBeVisible();
});

test("the mobile owner can confirm disputed cylinder labels in the same investigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("Compression check, same conditions, no cylinder labels. Cylinder 6: 110 psi, cylinder 4: 148 psi. Which cylinder is lowest?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByRole("heading", { name: "Confirm the cylinder labels" })).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" }).fill("The sheet lists cylinders 6 and 4 in that order.");
  await send.click();
  await expect(page.getByRole("heading", { name: "Cylinder 6 is lowest" })).toBeVisible();
});

test("a mobile owner can supply the missing turbine speed for the same scan frame", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("Same sample: engine speed 2300 rpm, OSS 1000 rpm. What is the gear ratio?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByText("What was the transmission input (turbine) shaft speed in the same scan frame?")).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" }).fill("In that same scan frame, turbine speed was 1750 rpm.");
  await send.click();
  await expect(page.getByRole("heading", { name: "Observed transmission ratio: 1.75:1" })).toBeVisible();
});

test("a mobile owner can supply the post-repair monitor outcome", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("After the repair, the shift solenoid monitor says complete. Did it pass?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByRole("heading", { name: "Check the recorded outcome" })).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" }).fill("For that same post-repair monitor, the result was failed.");
  await send.click();
  await expect(page.getByRole("heading", { name: "The shift solenoid monitor failed on this run" })).toBeVisible();
});

test("a mobile owner can supply both shift-solenoid scope traces in the same investigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("Shift solenoid B, PWM under load. Where is the loss?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByText("What did the two traces show during the same commanded pulse?")).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" })
    .fill("Same loaded capture, same ground: expected pulses at the TCM control pin, no pulses at the solenoid control pin.");
  await send.click();
  await expect(page.getByRole("heading", { name: "The pulses are lost between the two control pins" })).toBeVisible();
});

test("a mobile owner can supply clutch-port pressure for the shift that flared", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("During the 2-3 flare, main-line pressure was normal. The C3 apply range for that point is 6 to 8 bar. Did C3 apply pressure meet spec?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByRole("heading", { name: "Check the clutch pressure during the shift" })).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" }).fill("At that same shift point the C3 clutch port gauge read 510 kPa.");
  await send.click();
  await expect(page.getByRole("heading", { name: "C3 apply pressure is below the supplied specification" })).toBeVisible();
});

test("a mobile owner can clarify stop-start hardware then add the measured reserve", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("My automatic hesitates going into gear after an auto-stop. What should I check?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByRole("heading", { name: "Identify how the transmission supplies pressure at restart" })).toBeVisible();
  const message = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await message.fill("It uses an accumulator.");
  await send.click();
  await expect(page.getByRole("heading", { name: "Check the accumulator pressure during the stop" })).toBeVisible();
  await message.fill("During that same stop, at 20 seconds engine-off the accumulator gauge read 380 kPa. The accumulator minimum at 20 seconds engine-off is 5 bar.");
  await send.click();
  await expect(page.getByRole("heading", { name: "Engine-off reserve pressure is below the supplied minimum" })).toBeVisible();
});

test("a mobile owner can identify fluid then report the fresh leak trace", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("There is a red puddle under my transmission. Where is the leak?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByRole("heading", { name: "Identify the leaking fluid" })).toBeVisible();
  const message = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await message.fill("The shop confirmed it is ATF.");
  await send.click();
  await expect(page.getByRole("heading", { name: "Trace the first fresh transmission fluid" })).toBeVisible();
  await message.fill("The case was cleaned and dried. The first fresh fluid was at the axle seal.");
  await send.click();
  await expect(page.getByRole("heading", { name: "Fresh ATF was traced to the axle seal" })).toBeVisible();
});

test("a mobile owner can complete a loaded controller check without a fault code", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("My transmission controller drops offline. The feed reads 12.6 V with the connector unplugged. Is the power supply good?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByRole("heading", { name: "Check controller voltage while the fault occurs" })).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" })
    .fill("Under operating load: feed drop 0.4 V (max 0.2 V), ground drop 40 mV (max 0.1 V), pin-to-pin voltage 12 V (min 11 V).");
  await send.click();
  await expect(page.getByRole("heading", { name: "Excess voltage loss on the feed path" })).toBeVisible();
});

test("a mobile owner can narrow a missing controller to its own branch", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("The scan tool can't reach the TCM. What should I check?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByRole("heading", { name: "Compare module responses during the fault" })).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" })
    .fill("On that same scan, all other modules on the same bus responded.");
  await send.click();
  await expect(page.getByRole("heading", { name: "Start at the TCM and its network branch" })).toBeVisible();
});

test("a mobile owner can interpret a jolt without starting with a code", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("My automatic jerks like a hard shift. Is it the gearbox?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByRole("heading", { name: "Find out whether the gear actually changed" })).toBeVisible();
  const message = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await message.fill("It stayed in third.");
  await send.click();
  await expect(page.getByRole("heading", { name: "Compare what changed while the gear appeared steady" })).toBeVisible();
  await message.fill("During that same jolt, commanded gear stayed in third, the measured shaft ratio stayed steady, and the misfire counter increased.");
  await send.click();
  await expect(page.getByRole("heading", { name: "Check the misfire during the jolt" })).toBeVisible();
});

test("a mobile owner can qualify a pressure comparison after reporting a firmer shift", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("My 2-3 shift feels firmer after the shop raised the pressure command. Did the pressure actually rise?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByRole("heading", { name: "Check the measured pressure response" })).toBeVisible();
  const message = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await message.fill("The main-line gauge went from 500 kPa to 6.4 bar.");
  await send.click();
  await expect(page.getByRole("heading", { name: "Match the two shifts first" })).toBeVisible();
  await message.fill("Same shift phase, same load and same temperature.");
  await send.click();
  await expect(page.getByRole("heading", { name: "Measured main-line pressure rose" })).toBeVisible();
});

test("mobile owner can select converter testing and identify the independent reading", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill("Which bidirectional test should the shop run on my transmission?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByRole("heading", { name: "Choose the test by the response you need" })).toBeVisible();
  const message = page.getByRole("textbox", { name: "Message the Mechanic Assistant" });
  await message.fill("I want to check converter lockup.");
  await send.click();
  await expect(page.getByRole("heading", { name: "Compare converter-clutch commands with measured slip" })).toBeVisible();
  await message.fill("The TCC apply output test was accepted. Did the clutch respond?");
  await send.click();
  await expect(page.getByRole("heading", { name: "Verify the response independently" })).toBeVisible();
});

test("mobile owner can identify the parts replaced before choosing a TCM setup", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" })
    .fill("2018 Nissan Maxima CVT. My replacement TCM communicates. What setup is required?");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByRole("heading", { name: "Identify what was replaced with the controller" })).toBeVisible();
  await page.getByRole("textbox", { name: "Message the Mechanic Assistant" }).fill("Only the TCM was replaced.");
  await send.click();
  await expect(page.getByRole("heading", { name: "Use the saved calibration for the controller-only repair" })).toBeVisible();
});

test("owner applies a supplied channel mapping and cites the independence principle", async ({ page }) => {
  await page.goto("/mechanic");
  await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill(
    "Reference: For this vehicle, channels ECT_A and ECT_B both use the same coolant temperature sensor.\nECT_A and ECT_B agree. Does that independently verify coolant temperature?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "The two readings share one sensor" })).toBeVisible();
  await page.getByText("Sources and references").click();
  await expect(page.getByRole("link", { name: /Kuphaldt/ })).toBeVisible();
});

test("mobile owner replays a workshop correction, topic switch and urgent update in the same chat", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/mechanic");
  for (const [index, step] of workshopConversation.entries()) {
    const composer = page.getByRole("textbox", { name: index ? "Message the Mechanic Assistant" : "What’s happening with your car?" });
    await composer.fill(step.report);
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByRole("region", { name: "Mechanic guidance" }).last()).toContainText(step.expected);
  }
});
