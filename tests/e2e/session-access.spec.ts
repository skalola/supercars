import { expect, test, type Page } from "@playwright/test";
import {
  CLUB_ID,
  fixtureDatabase,
  MEMBER_VIN,
  ONBOARDING_USERNAME,
  OWNER_VIN,
  PASSWORD,
  PRIVATE_DRAFT,
  PRIVATE_DOCUMENT_ID,
  USERS,
} from "./fixtures";

type LoginUser = { email: string; username: string | null };

async function signIn(page: Page, user: LoginUser, returnTo = user.username ? `/garage/${user.username}` : "/garage") {
  await page.goto(`/login?returnTo=${encodeURIComponent(returnTo)}`);
  await page.getByRole("textbox", { name: "Username or email" }).fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login(?:\?|$)/);
}

async function expectAccount(page: Page, username: string) {
  await expect(page.locator(".site-profile-name")).toHaveText(username);
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Open account menu" }).click();
  await page.getByRole("menuitem", { name: "Log out", exact: true }).click();
  await expect(page.getByRole("banner").getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
}

test.beforeEach(async ({ context, baseURL }) => {
  // The app under test may render analytics or external images. Never contact third
  // parties from this synthetic session suite (and never exercise live OAuth).
  const origin = new URL(baseURL!).origin;
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return url.origin === origin ? route.continue() : route.abort("blockedbyclient");
  });
});

test("normal credentials retain the session through reload/new tab and navigation renews the cookie", async ({ page, context }) => {
  await signIn(page, USERS.owner);
  await expectAccount(page, USERS.owner.username);

  const sessionCookies = (await context.cookies()).filter((cookie) => /session-token/.test(cookie.name));
  expect(sessionCookies.length).toBeGreaterThan(0);
  expect(sessionCookies.every((cookie) => cookie.httpOnly && cookie.sameSite === "Lax" && cookie.expires > Date.now() / 1_000)).toBe(true);

  const navigation = await page.request.get("/api/account/navigation");
  expect(navigation.ok()).toBe(true);
  expect(navigation.headers()["cache-control"]).toMatch(/private.*no-store/);
  expect((await navigation.json()).garageHref).toBe(`/garage/${USERS.owner.username}`);
  const renewedSession = navigation.headersArray().some((header) =>
    header.name.toLowerCase() === "set-cookie" && /session-token=/.test(header.value),
  );
  expect(renewedSession, "Account navigation must forward the Auth.js session renewal cookie").toBe(true);

  await page.reload();
  await expectAccount(page, USERS.owner.username);
  await expect(page.getByRole("link", { name: "Add Car", exact: true })).toBeVisible();

  const anotherTab = await context.newPage();
  await anotherTab.goto("/garage");
  await expect(anotherTab).toHaveURL(new RegExp(`/garage/${USERS.owner.username}$`));
  await expectAccount(anotherTab, USERS.owner.username);
  expect((await (await anotherTab.request.get("/api/auth/session")).json()).user.id).toBe(USERS.owner.id);
});

test("an incorrect password does not authenticate or unlock private endpoints", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Username or email" }).fill(USERS.member.email);
  await page.getByLabel("Password", { exact: true }).fill("incorrect-password-123");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("incorrect");
  expect((await page.request.get("/api/account/garage-cars")).status()).toBe(401);
  expect((await (await page.request.get("/api/account/navigation")).json()).isSignedIn).toBe(false);
});

test("a member without a username reaches onboarding and the saved handle updates the session", async ({ page, context }) => {
  await signIn(page, USERS.onboarding);
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByPlaceholder("Choose a username...").fill(ONBOARDING_USERNAME);
  await page.getByRole("button", { name: "Create Garage" }).click();
  await expect(page).toHaveURL(new RegExp(`/garage/${ONBOARDING_USERNAME}$`));
  await expectAccount(page, ONBOARDING_USERNAME);

  const session = await (await page.request.get("/api/auth/session")).json();
  expect(session.user.username).toBe(ONBOARDING_USERNAME);
  const navigation = await (await page.request.get("/api/account/navigation")).json();
  expect(navigation.garageHref).toBe(`/garage/${ONBOARDING_USERNAME}`);

  await page.reload();
  await expectAccount(page, ONBOARDING_USERNAME);
  const anotherTab = await context.newPage();
  await anotherTab.goto("/garage");
  await expect(anotherTab).toHaveURL(new RegExp(`/garage/${ONBOARDING_USERNAME}$`));
});

test("logout in another tab clears open garage and VIN owner controls", async ({ page, context }) => {
  await signIn(page, USERS.owner);
  await expect(page.getByRole("link", { name: "Add Car", exact: true })).toBeVisible();

  const vehicleTab = await context.newPage();
  await vehicleTab.goto(`/vehicle/${OWNER_VIN}`);
  await expect(vehicleTab.getByRole("link", { name: "Edit Passport", exact: true })).toBeVisible();
  const logoutTab = await context.newPage();
  await logoutTab.goto("/");
  await expectAccount(logoutTab, USERS.owner.username);
  await signOut(logoutTab);

  await page.bringToFront();
  await expect(page.getByRole("link", { name: "Add Car", exact: true })).toBeHidden();
  await expect(page.getByRole("banner").getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
  await vehicleTab.bringToFront();
  await expect(vehicleTab.getByRole("link", { name: "Edit Passport", exact: true })).toBeHidden();
  expect((await vehicleTab.request.get(`/api/account/vehicle-state?vin=${OWNER_VIN}`)).status()).toBe(401);
});

test("switching accounts in another tab removes the previous member's owner state and private draft", async ({ page, context }) => {
  await signIn(page, USERS.owner);
  await expect(page.getByRole("link", { name: "Add Car", exact: true })).toBeVisible();
  const ownResponse = await page.request.get(`/api/account/garage-owner?username=${USERS.owner.username}`);
  expect(await ownResponse.text()).toContain(PRIVATE_DRAFT);

  const vehicleTab = await context.newPage();
  await vehicleTab.goto(`/vehicle/${OWNER_VIN}`);
  await expect(vehicleTab.getByRole("link", { name: "Edit Passport", exact: true })).toBeVisible();
  const switchTab = await context.newPage();
  await signIn(switchTab, USERS.member);
  await expectAccount(switchTab, USERS.member.username);

  await page.bringToFront();
  await expectAccount(page, USERS.member.username);
  await expect(page.getByRole("link", { name: "Add Car", exact: true })).toBeHidden();
  await expect(page.getByText(PRIVATE_DRAFT, { exact: true })).toBeHidden();
  const otherOwner = await page.request.get(`/api/account/garage-owner?username=${USERS.owner.username}`);
  const otherOwnerBody = await otherOwner.text();
  expect(otherOwnerBody).not.toContain(PRIVATE_DRAFT);
  expect(JSON.parse(otherOwnerBody).isOwner).toBe(false);

  await vehicleTab.bringToFront();
  await expectAccount(vehicleTab, USERS.member.username);
  await expect(vehicleTab.getByRole("link", { name: "Edit Passport", exact: true })).toBeHidden();
  const cars = await (await vehicleTab.request.get("/api/account/garage-cars")).text();
  expect(cars).toContain(MEMBER_VIN);
  expect(cars).not.toContain(OWNER_VIN);
});

test("a delayed owner response cannot restore private controls after logout", async ({ page, context }) => {
  await signIn(page, USERS.owner, "/");
  await expectAccount(page, USERS.owner.username);
  let release!: () => void;
  let captured!: () => void;
  let finished!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const requestCaptured = new Promise<void>((resolve) => { captured = resolve; });
  const requestFinished = new Promise<void>((resolve) => { finished = resolve; });
  await page.route("**/api/account/garage-owner?**", async (route) => {
    const response = await route.fetch();
    captured();
    await gate;
    try {
      await route.fulfill({ response });
    } catch {
      // An aborted old-account request is the expected safe behavior.
    } finally {
      finished();
    }
  });
  try {
    await page.goto(`/garage/${USERS.owner.username}`);
    await requestCaptured;
    const logoutTab = await context.newPage();
    await logoutTab.goto("/");
    await expectAccount(logoutTab, USERS.owner.username);
    await signOut(logoutTab);
    await page.bringToFront();
    await expect(page.getByRole("banner").getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
    release();
    await requestFinished;
    await expect(page.getByRole("link", { name: "Add Car", exact: true })).toBeHidden();
    await expect(page.getByText(PRIVATE_DRAFT, { exact: true })).toBeHidden();
  } finally {
    release();
  }
});

test("a temporary navigation network failure retains the last known signed-in display", async ({ page }) => {
  await signIn(page, USERS.owner, "/");
  await expectAccount(page, USERS.owner.username);
  let requests = 0;
  await page.route("**/api/account/navigation", (route) => {
    requests += 1;
    return route.abort("failed");
  });
  // Model an expired display cache, while the real HttpOnly login cookie remains valid.
  await page.evaluate(() => {
    const key = "supercar-dash:nav-session";
    const raw = sessionStorage.getItem(key);
    if (!raw) throw new Error("The signed-in navigation state was not persisted.");
    const value = JSON.parse(raw);
    value.cachedAt = Date.now() - 2 * 60 * 60 * 1_000;
    sessionStorage.setItem(key, JSON.stringify(value));
  });
  await page.reload();
  await expect.poll(() => requests).toBeGreaterThan(0);
  await expectAccount(page, USERS.owner.username);
  await expect(page.getByRole("banner").getByRole("link", { name: "Sign in", exact: true })).toBeHidden();

  await page.unroute("**/api/account/navigation");
  expect((await (await page.request.get("/api/auth/session")).json()).user.id).toBe(USERS.owner.id);
});

test("anonymous and other-member requests cannot read private owner data or open the owner editor", async ({ page }) => {
  expect((await page.request.get("/api/account/garage-cars")).status()).toBe(401);
  expect((await page.request.get(`/api/account/vehicle-state?vin=${OWNER_VIN}`)).status()).toBe(401);
  expect((await page.request.get(`/api/vehicle-documents/${PRIVATE_DOCUMENT_ID}`)).status()).toBe(401);
  const anonymous = await page.request.get(`/api/account/garage-owner?username=${USERS.owner.username}`);
  expect((await anonymous.json()).isOwner).toBe(false);

  await signIn(page, USERS.member);
  const state = await page.request.get(`/api/account/vehicle-state?vin=${OWNER_VIN}`);
  expect(state.headers()["cache-control"]).toMatch(/private.*no-store/);
  expect((await state.json()).isOwner).toBe(false);
  const other = await page.request.get(`/api/account/garage-owner?username=${USERS.owner.username}`);
  const body = await other.text();
  expect(JSON.parse(body).isOwner).toBe(false);
  expect(body).not.toContain(PRIVATE_DRAFT);
  expect((await page.request.get(`/api/vehicle-documents/${PRIVATE_DOCUMENT_ID}`)).status()).toBe(403);

  await page.goto(`/vehicle/${OWNER_VIN}/edit`);
  await expect(page).toHaveURL(new RegExp(`/vehicle/${OWNER_VIN}$`));
  await expect(page.getByRole("heading", { name: "Edit Passport", exact: true })).toBeHidden();
});

test("the Parts tab shows marketplace orders and their own summary counts", async ({ page }) => {
  const prisma = fixtureDatabase();
  const title = "E2E marketplace purchase";
  const orderId = "e2e-transactions-page-order";
  const listingId = "e2e-transactions-page-listing";
  const soldListingId = "e2e-transactions-sold-listing";

  try {
    await prisma.userPartOrder.create({
      data: {
        id: orderId,
        buyer: { connect: { id: USERS.member.id } },
        seller: { connect: { id: USERS.owner.id } },
        listing: {
          create: {
            id: listingId,
            sellerId: USERS.owner.id,
            componentTypeId: "e2e-brake-pads",
            title,
            description: "Synthetic marketplace listing.",
            condition: "USED",
            priceCents: 15_025,
            status: "SOLD",
          },
        },
        itemAmountCents: 15_025,
        platformFeeCents: 750,
        totalAmountCents: 15_025,
        connectedAccountId: "acct_e2e",
        checkoutKey: orderId,
        status: "PAID",
      },
    });
    await prisma.userPartListing.create({
      data: {
        id: soldListingId,
        sellerId: USERS.member.id,
        componentTypeId: "e2e-brake-pads",
        title: "E2E marketplace sale",
        description: "Synthetic marketplace listing.",
        condition: "USED",
        priceCents: 2_600,
        status: "SOLD",
      },
    });
    await prisma.userPartOrder.createMany({
      data: [
        { key: "completed", status: "COMPLETED", cents: 2_600, listingId: soldListingId, buyerId: USERS.owner.id, sellerId: USERS.member.id },
        { key: "checkout", status: "CHECKOUT_PENDING", cents: 5_500, listingId, buyerId: USERS.member.id, sellerId: USERS.owner.id },
        { key: "disputed", status: "DISPUTED", cents: 18_000, listingId, buyerId: USERS.member.id, sellerId: USERS.owner.id },
        { key: "refunded", status: "REFUNDED", cents: 5_200, listingId, buyerId: USERS.member.id, sellerId: USERS.owner.id },
        { key: "other-user", status: "PAID", cents: 100_000, listingId, buyerId: USERS.onboarding.id, sellerId: USERS.owner.id },
      ].map(({ key, cents, ...order }) => ({
        ...order,
        id: `${orderId}-${key}`,
        checkoutKey: `${orderId}-${key}`,
        connectedAccountId: "acct_e2e",
        itemAmountCents: cents,
        platformFeeCents: 0,
        totalAmountCents: cents,
      })),
    });

    await signIn(page, USERS.member, "/transactions");
    const banner = page.getByRole("banner");
    const body = page.getByRole("main");
    const heading = body.getByRole("heading", { level: 1 });
    const categories = body.getByRole("group", { name: "Transaction categories" });
    const partsTab = categories.getByRole("button", { name: "Parts 5", exact: true });
    const allTab = categories.getByRole("button", { name: /^All / });
    const parts = body.getByRole("region", { name: "Part Transactions" });
    const order = parts.locator(`a[href="/parts/orders/${orderId}"]`);
    const summary = body.getByRole("region", { name: "Transaction summary" });

    await expect(parts).toHaveCount(0);
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 850 });
      await partsTab.press("Enter");
      await expect(page).toHaveURL(/\/transactions\?tab=PARTS$/);
      await expect(partsTab).toHaveAttribute("aria-pressed", "true");
      await expect(order).toContainText(title);
      await expect(summary.locator(":scope > div")).toHaveText([
        /^Total\s*5$/, /^Active\s*2$/, /^Needs Review\s*1$/, /^Captured\s*\$176\.25$/,
      ]);
      const headerBounds = (await banner.boundingBox())!;
      const headingBounds = (await heading.boundingBox())!;
      const categoriesBounds = (await categories.boundingBox())!;
      const orderBounds = (await order.boundingBox())!;
      expect(headingBounds.y).toBeGreaterThanOrEqual(headerBounds.y + headerBounds.height);
      expect(orderBounds.y).toBeGreaterThan(categoriesBounds.y + categoriesBounds.height);
      await allTab.click();
      await expect(parts).toHaveCount(0);
    }

    await page.goto("/transactions?tab=PARTS");
    await expect(order).toBeVisible();
    const search = body.getByRole("searchbox", { name: "Search by part name" });
    await search.fill("unmatched title");
    await search.press("Enter");
    await expect(parts.getByText("No matching parts orders.")).toBeVisible();
    await expect(summary.locator(":scope > div").first()).toHaveText(/^Total\s*5$/);
    await body.getByRole("button", { name: "Clear", exact: true }).click();
    await expect(order).toBeVisible();
  } finally {
    const listings = [listingId, soldListingId];
    await prisma.userPartOrder.deleteMany({ where: { listingId: { in: listings } } });
    await prisma.userPartListing.deleteMany({ where: { id: { in: listings } } });
    await prisma.$disconnect();
  }
});

test("a new vehicle owner cannot inherit the previous owner's private documents", async ({ page }) => {
  const prisma = fixtureDatabase();
  try {
    await prisma.vehicle.update({
      where: { vin: OWNER_VIN },
      data: { ownerId: USERS.member.id, status: "CLAIMED" },
    });
    await signIn(page, USERS.member);

    expect((await page.request.get(`/api/vehicle-documents/${PRIVATE_DOCUMENT_ID}`)).status()).toBe(403);
    await page.goto(`/vehicle/${OWNER_VIN}/edit`);
    await expect(page.getByRole("heading", { name: "Edit Passport", exact: true })).toBeVisible();
    await expect(page.getByText("E2E owner-only inspection", { exact: true })).toBeHidden();
  } finally {
    await prisma.vehicle.update({
      where: { vin: OWNER_VIN },
      data: { ownerId: USERS.owner.id, status: "CLAIMED" },
    });
    await prisma.$disconnect();
  }
});

test("a regular member has no Admin Portal link on the main site or developer portal", async ({ page }) => {
  await signIn(page, USERS.member);

  for (const path of [`/garage/${USERS.member.username}`, "/developers"]) {
    await page.goto(path);
    const checked = page.waitForResponse(response =>
      response.request().method() === "POST" && Boolean(response.request().headers()["next-action"])
    );
    await page.getByRole("button", { name: "Open account menu" }).click();
    expect((await checked).ok()).toBe(true);
    await expect(page.getByRole("menuitem", { name: "Transactions", exact: true })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Admin Portal", exact: true })).toHaveCount(0);
  }
});

test("a revoked admin loses the menu item and server access with the same session", async ({ page }) => {
  const prisma = fixtureDatabase();
  try {
    await signIn(page, USERS.revokedAdmin, "/admin/overview");
    await expect(page.getByRole("heading", { name: "Command Center", exact: true })).toBeVisible();
    expect((await page.request.get(`/api/account/admin-club-members?clubId=${CLUB_ID}`)).status()).toBe(200);
    await page.goto("/");
    const toggle = page.getByRole("button", { name: "Open account menu" });
    const menuItem = page.getByRole("menuitem", { name: "Admin Portal", exact: true });
    await toggle.click();
    await expect(menuItem).toHaveAttribute("href", "/admin");
    await page.getByRole("main").getByRole("heading", { level: 1 }).click();

    await prisma.user.update({ where: { id: USERS.revokedAdmin.id }, data: { role: "USER" } });

    const session = await (await page.request.get("/api/auth/session")).json();
    expect(session.user.id).toBe(USERS.revokedAdmin.id);
    const navigation = await (await page.request.get("/api/account/navigation")).json();
    expect(navigation.isAdmin).toBe(false);
    expect(navigation.profileHref).toBe(`/garage/${USERS.revokedAdmin.username}`);
    const checked = page.waitForResponse(response =>
      response.request().method() === "POST" && Boolean(response.request().headers()["next-action"])
    );
    await toggle.click();
    expect((await checked).ok()).toBe(true);
    await expect(page.getByRole("menuitem", { name: "Transactions", exact: true })).toBeVisible();
    await expect(menuItem).toHaveCount(0);
    expect((await page.request.get(`/api/account/admin-club-members?clubId=${CLUB_ID}`)).status()).toBe(401);
    expect((await page.request.get(`/api/vehicle-documents/${PRIVATE_DOCUMENT_ID}`)).status()).toBe(403);
    const vehicleState = await (await page.request.get(`/api/account/vehicle-state?vin=${OWNER_VIN}`)).json();
    expect(vehicleState.isAdmin).toBe(false);
    expect(vehicleState.isOwner).toBe(false);
    await page.goto("/admin/overview");
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
    await expect(page.getByRole("heading", { name: "Command Center", exact: true })).toBeHidden();
  } finally {
    await prisma.user.update({ where: { id: USERS.revokedAdmin.id }, data: { role: "ADMIN" } });
    await prisma.$disconnect();
  }
});

test("a deleted admin account cannot retain admin access using its existing session cookie", async ({ page }) => {
  const prisma = fixtureDatabase();
  try {
    await signIn(page, USERS.deletedAdmin, "/admin/overview");
    await expect(page.getByRole("heading", { name: "Command Center", exact: true })).toBeVisible();
    await prisma.user.delete({ where: { id: USERS.deletedAdmin.id } });
    expect((await page.request.get(`/api/account/admin-club-members?clubId=${CLUB_ID}`)).status()).toBe(401);
    expect((await page.request.get(`/api/vehicle-documents/${PRIVATE_DOCUMENT_ID}`)).status()).toBe(403);
    const vehicleState = await (await page.request.get(`/api/account/vehicle-state?vin=${OWNER_VIN}`)).json();
    expect(vehicleState.isAdmin).toBe(false);
    expect(vehicleState.isOwner).toBe(false);
    await page.goto("/admin/overview");
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
    await expect(page.getByRole("heading", { name: "Command Center", exact: true })).toBeHidden();
  } finally {
    await prisma.$disconnect();
  }
});

test("returning to a tab confirms a changed cookie when a cross-origin session signal was missed", async ({ page, context }) => {
  await signIn(page, USERS.owner);
  await expectAccount(page, USERS.owner.username);
  await expect(page.getByRole("link", { name: "Add Car", exact: true })).toBeVisible();

  const switchTab = await context.newPage();
  await switchTab.addInitScript(() => {
    // localStorage events do not cross manufacturer subdomains. Model that gap
    // without changing real auth cookies, responses, or application permissions.
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (this === localStorage && key === "supercar-dash:session-changed") return;
      write.call(this, key, value);
    };
  });
  await signIn(switchTab, USERS.member);
  await expectAccount(switchTab, USERS.member.username);

  await page.bringToFront();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expectAccount(page, USERS.member.username);
  await expect(page.getByRole("link", { name: "Add Car", exact: true })).toBeHidden();
  const privateResponse = await page.request.get(`/api/account/garage-owner?username=${USERS.owner.username}`);
  expect((await privateResponse.json()).isOwner).toBe(false);
});

test("a fresh document confirms the cookie before routing from an old account's cached garage", async ({ page, context }) => {
  await signIn(page, USERS.owner, "/");
  await expectAccount(page, USERS.owner.username);
  const oldNavigation = await page.evaluate(() => sessionStorage.getItem("supercar-dash:nav-session"));
  expect(oldNavigation).not.toBeNull();

  const switchTab = await context.newPage();
  await signIn(switchTab, USERS.member);
  await expectAccount(switchTab, USERS.member.username);

  const staleTab = await context.newPage();
  await staleTab.addInitScript((value: string) => {
    sessionStorage.setItem("supercar-dash:nav-session", value);
  }, oldNavigation!);
  const destinations: string[] = [];
  staleTab.on("framenavigated", (frame) => {
    if (frame === staleTab.mainFrame()) destinations.push(new URL(frame.url()).pathname);
  });

  let release!: () => void;
  let captured!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const requestCaptured = new Promise<void>((resolve) => { captured = resolve; });
  await staleTab.route("**/api/account/navigation", async (route) => {
    const response = await route.fetch();
    captured();
    await gate;
    await route.fulfill({ response });
  });
  try {
    await staleTab.goto("/garage");
    await requestCaptured;
    await expect(staleTab).toHaveURL(/\/garage$/);
    release();
    await expect(staleTab).toHaveURL(new RegExp(`/garage/${USERS.member.username}$`));
    await expectAccount(staleTab, USERS.member.username);
    expect(destinations).not.toContain(`/garage/${USERS.owner.username}`);
  } finally {
    release();
  }
});
