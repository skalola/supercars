import assert from "node:assert/strict";
import test, { afterEach, beforeEach, mock } from "node:test";
import type { SessionNavigationContext } from "../lib/auth/session-context";
import {
  clearCachedNavigationSession,
  NAV_SESSION_KEY,
  getNavigationSessionSnapshot,
  listenForNavigationSessionChanges,
  notifyNavigationSession,
  refreshNavigationSession,
  runSessionMutation,
} from "../components/site/navigation-session-cache";

class MemoryStorage {
  values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}

let browser: EventTarget & { sessionStorage: MemoryStorage; localStorage: MemoryStorage; setTimeout: typeof setTimeout; clearTimeout: typeof clearTimeout };
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");

function member(userId: string): SessionNavigationContext {
  return {
    userId, isSignedIn: true, isAdmin: false,
    userLabel: userId, profileHref: `/garage/${userId}`, garageHref: `/garage/${userId}`,
    trackersHref: `/garage/${userId}/trackers`, profileImageUrl: null,
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

beforeEach(() => {
  browser = Object.assign(new EventTarget(), {
    sessionStorage: new MemoryStorage(), localStorage: new MemoryStorage(), setTimeout, clearTimeout,
  });
  Object.defineProperty(globalThis, "window", { configurable: true, value: browser });
  clearCachedNavigationSession();
});

afterEach(() => {
  clearCachedNavigationSession();
  mock.restoreAll();
  if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
  else Reflect.deleteProperty(globalThis, "window");
});

test("concurrent navigation checks share one request and fresh state avoids another call", async () => {
  const response = deferred<Response>();
  const fetchMock = mock.method(globalThis, "fetch", () => response.promise);
  const first = refreshNavigationSession({ force: true });
  const second = refreshNavigationSession({ force: true });
  assert.equal(first, second);
  response.resolve(Response.json(member("a")));
  await first;
  await refreshNavigationSession();
  assert.equal(fetchMock.mock.callCount(), 1);
  assert.equal(getNavigationSessionSnapshot()?.userId, "a");
});

test("admin shortcuts are not retained in browser storage", () => {
  notifyNavigationSession({ ...member("administrator"), isAdmin: true, profileHref: "/admin" });

  assert.equal(getNavigationSessionSnapshot()?.profileHref, "/admin");
  const cached = JSON.parse(browser.sessionStorage.getItem(NAV_SESSION_KEY) ?? "null");
  assert.equal(cached.state.isAdmin, false);
  assert.equal(cached.state.profileHref, "/garage/administrator");
});

test("invalidating an account ignores an old response even if its fetch ignores abort", async () => {
  const old = deferred<Response>();
  mock.method(globalThis, "fetch", () => old.promise);
  const pending = refreshNavigationSession({ force: true });
  await Promise.resolve();
  clearCachedNavigationSession();
  notifyNavigationSession(member("b"));
  old.resolve(Response.json(member("a")));
  await pending;
  assert.equal(getNavigationSessionSnapshot()?.userId, "b");
});

test("transport errors retain the last known identity while confirmed unauthorized responses clear it", async () => {
  notifyNavigationSession(member("a"));
  const fetchMock = mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  const failedVerification = await refreshNavigationSession({ force: true });
  assert.equal(failedVerification, null);
  assert.equal(getNavigationSessionSnapshot()?.userId, "a");
  fetchMock.mock.mockImplementation(async () => new Response(null, { status: 401 }));
  await refreshNavigationSession({ force: true });
  assert.equal(getNavigationSessionSnapshot()?.userId, null);
  assert.equal(getNavigationSessionSnapshot()?.isSignedIn, false);
});

test("a session mutation clears old hints immediately and refreshes only after the action settles", async () => {
  notifyNavigationSession(member("a"));
  const action = deferred<string>();
  const fetchMock = mock.method(globalThis, "fetch", async () => Response.json(member("b")));
  const pending = runSessionMutation(() => action.promise);
  assert.equal(getNavigationSessionSnapshot(), null);
  assert.equal(fetchMock.mock.callCount(), 0);
  assert.equal(browser.localStorage.values.size, 0);
  // Focus/navigation events can happen before the Server Action updates the cookie.
  await refreshNavigationSession();
  await refreshNavigationSession({ force: true });
  assert.equal(fetchMock.mock.callCount(), 0);
  action.resolve("done");
  assert.equal(await pending, "done");
  assert.equal(fetchMock.mock.callCount(), 1);
  assert.equal(getNavigationSessionSnapshot()?.userId, "b");
  const signal = browser.localStorage.values.get("supercar-dash:session-changed");
  assert.ok(signal);
  assert.doesNotMatch(signal, /userId|garage|token/);
});

test("a failed session action unlocks refresh and restores the actual remaining account", async () => {
  notifyNavigationSession(member("a"));
  const fetchMock = mock.method(globalThis, "fetch", async () => Response.json(member("a")));
  await assert.rejects(runSessionMutation(async () => { throw new Error("Login failed"); }), /Login failed/);
  assert.equal(fetchMock.mock.callCount(), 1);
  assert.equal(getNavigationSessionSnapshot()?.userId, "a");
});

test("finished session actions notify other tabs before waiting on a slow navigation check", async () => {
  notifyNavigationSession(member("a"));
  const navigation = deferred<Response>();
  const action = deferred<string>();
  mock.method(globalThis, "fetch", () => navigation.promise);
  const pending = runSessionMutation(() => action.promise);
  assert.equal(browser.localStorage.values.size, 0);

  action.resolve("done");
  await Promise.resolve();
  assert.ok(browser.localStorage.values.get("supercar-dash:session-changed"));
  assert.equal(getNavigationSessionSnapshot(), null);

  navigation.resolve(Response.json(member("b")));
  assert.equal(await pending, "done");
  assert.equal(getNavigationSessionSnapshot()?.userId, "b");
});

test("an invalidated boot verification never returns a different account's cached hint", async () => {
  const response = deferred<Response>();
  mock.method(globalThis, "fetch", () => response.promise);
  const verification = refreshNavigationSession({ force: true });
  await Promise.resolve();
  clearCachedNavigationSession();
  notifyNavigationSession(member("b"));

  response.resolve(Response.json(member("a")));
  assert.equal(await verification, null);
  assert.equal(getNavigationSessionSnapshot()?.userId, "b");
});

test("an auth change in another tab clears the display and checks this tab's cookie", async () => {
  notifyNavigationSession(member("a"));
  const response = deferred<Response>();
  const fetchMock = mock.method(globalThis, "fetch", () => response.promise);
  const stop = listenForNavigationSessionChanges();
  const event = new Event("storage");
  Object.defineProperty(event, "key", { value: "supercar-dash:session-changed" });
  browser.dispatchEvent(event);
  assert.equal(getNavigationSessionSnapshot(), null);
  response.resolve(Response.json(member("b")));
  await refreshNavigationSession({ force: true });
  stop();
  assert.equal(fetchMock.mock.callCount(), 1);
  assert.equal(getNavigationSessionSnapshot()?.userId, "b");
});

test("expired display claims cause a refresh instead of extending authentication in storage", async () => {
  notifyNavigationSession({ ...member("a"), expiresAt: "2020-01-01T00:00:00.000Z" });
  const fetchMock = mock.method(globalThis, "fetch", async () => Response.json(member("a")));
  await refreshNavigationSession();
  assert.equal(fetchMock.mock.callCount(), 1);
});

test("browser storage failure does not prevent login state from updating", async () => {
  browser.sessionStorage.setItem = () => { throw new Error("Storage disabled"); };
  mock.method(globalThis, "fetch", async () => Response.json(member("a")));
  await refreshNavigationSession({ force: true });
  assert.equal(getNavigationSessionSnapshot()?.userId, "a");
});
