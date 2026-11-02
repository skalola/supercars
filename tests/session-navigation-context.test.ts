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
    isSignedIn: true,
    isAdmin: false,
    userLabel: "rsxshiv",
    profileHref: "/garage/rsxshiv",
    garageHref: "/garage/rsxshiv",
    trackersHref: "/garage/rsxshiv/trackers",
    profileImageUrl: "https://example.com/shiv.jpg",
  });
});

test("routes administrators to the command center without exposing an avatar", () => {
  const context = getSessionNavigationContext({
    user: {
      id: "admin-1",
      role: "ADMIN",
      username: "admin",
      name: "Admin",
      email: "admin@example.com",
      image: "https://example.com/admin.jpg",
    },
    expires: "2099-01-01T00:00:00.000Z",
  } satisfies Session);

  assert.equal(context.profileHref, "/admin");
  assert.equal(context.garageHref, "/garage/admin");
  assert.equal(context.trackersHref, null);
  assert.equal(context.profileImageUrl, null);
});

test("uses the unified garage when an existing session has no username claim", () => {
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
  assert.equal(context.profileHref, "/garage");
  assert.equal(context.garageHref, "/garage");
  assert.equal(context.trackersHref, null);
});
