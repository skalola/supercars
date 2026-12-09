import assert from "node:assert/strict";
import test from "node:test";
import type { Session } from "next-auth";
import {
  getSessionNavigationContext,
  signedOutSessionNavigation,
} from "../lib/auth/session-context";

test("returns signed-out navigation without a session", () => {
  assert.deepEqual(getSessionNavigationContext(null), signedOutSessionNavigation);
});

test("builds user navigation entirely from session claims", () => {
  const context = getSessionNavigationContext({
    user: {
      id: "user-1",
      role: "USER",
      username: "rsxshiv",
      name: "Shiv",
      email: "shiv@example.com",
      image: "https://example.com/shiv.jpg",
    },
    expires: "2099-01-01T00:00:00.000Z",
  } satisfies Session);

  assert.deepEqual(context, {
    userId: "user-1",
    expiresAt: "2099-01-01T00:00:00.000Z",
    isSignedIn: true,
    isAdmin: false,
    userLabel: "rsxshiv",
    profileHref: "/garage/rsxshiv",
    garageHref: "/garage/rsxshiv",
    trackersHref: "/garage/rsxshiv/trackers",
    profileImageUrl: "https://example.com/shiv.jpg",
  });
});

test("requires a verified role to route the account avatar to the command center", () => {
  const session = {
    user: {
      id: "admin-1",
      role: "ADMIN",
      username: "admin",
      name: "Admin",
      email: "admin@example.com",
      image: "https://example.com/admin.jpg",
    },
    expires: "2099-01-01T00:00:00.000Z",
  } satisfies Session;
  const context = getSessionNavigationContext(session, true);

  assert.equal(getSessionNavigationContext(session).profileHref, "/garage/admin");
  assert.equal(getSessionNavigationContext(session).isAdmin, false);
  assert.equal(context.profileHref, "/admin");
  assert.equal(context.garageHref, "/garage/admin");
  assert.equal(context.trackersHref, null);
  assert.equal(context.profileImageUrl, null);
});

test("signed-in users without a username enter onboarding instead of seeing the signed-out garage", () => {
  const context = getSessionNavigationContext({
    user: {
      id: "user-2",
      role: "USER",
      name: "Existing User",
      email: "existing@example.com",
    },
    expires: "2099-01-01T00:00:00.000Z",
  } satisfies Session);

  assert.equal(context.userLabel, "Existing User");
  assert.equal(context.userId, "user-2");
  assert.equal(context.profileHref, "/onboarding");
  assert.equal(context.garageHref, "/onboarding");
  assert.equal(context.trackersHref, null);
});

test("anonymous navigation cannot retain an old identity or session expiry", () => {
  assert.equal(signedOutSessionNavigation.userId, null);
  assert.equal(signedOutSessionNavigation.expiresAt, null);
  assert.equal(signedOutSessionNavigation.isSignedIn, false);
});

test("administrators retain dashboard access while their personal garage needs onboarding", () => {
  const context = getSessionNavigationContext({
    user: { id: "admin-new", role: "ADMIN", username: null, name: "Admin" },
    expires: "2099-01-01T00:00:00.000Z",
  } satisfies Session, true);

  assert.equal(context.profileHref, "/admin");
  assert.equal(context.garageHref, "/onboarding");
  assert.equal(context.userId, "admin-new");
});

test("a malformed session without a user identity is treated as signed out", () => {
  assert.deepEqual(getSessionNavigationContext({ expires: "2099-01-01T00:00:00.000Z" } as Session), signedOutSessionNavigation);
});
