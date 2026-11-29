import assert from "node:assert/strict";
import test from "node:test";
import { getGoogleCredentials, getSharedSessionCookie } from "../lib/auth/session-config";

test("official production keeps its existing shared session cookie contract", () => {
  const cookie = getSharedSessionCookie({
    NODE_ENV: "production",
    VERCEL_ENV: "production",
    NEXT_PUBLIC_APP_URL: "https://supercardash.com",
  });

  assert.deepEqual(cookie, {
    name: "__Secure-supercardash.session-token",
    options: {
      domain: ".supercardash.com",
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: true,
    },
  });
});

test("trusted www and maker production origins share the same cookie", () => {
  for (const hostname of ["www.supercardash.com", "ferrari.supercardash.com"]) {
    assert.equal(getSharedSessionCookie({
      NODE_ENV: "production",
      AUTH_URL: `https://${hostname}`,
    })?.options.domain, ".supercardash.com");
  }
});

test("Vercel preview never inherits the official production cookie domain", () => {
  assert.equal(getSharedSessionCookie({
    NODE_ENV: "production",
    VERCEL_ENV: "preview",
    AUTH_URL: "https://supercardash.com",
    NEXT_PUBLIC_APP_URL: "https://supercardash.com",
  }), undefined);
});

test("local and unrelated production-build origins use Auth.js host-only defaults", () => {
  for (const origin of [
    "http://localhost:3000",
    "https://supercars-preview.vercel.app",
    "https://supercardash.com.example.net",
    "https://notsupercardash.com",
    "not-a-url",
  ]) {
    assert.equal(getSharedSessionCookie({ NODE_ENV: "production", AUTH_URL: origin }), undefined);
  }
  assert.equal(getSharedSessionCookie({ NODE_ENV: "development", AUTH_URL: "https://supercardash.com" }), undefined);
  assert.equal(getSharedSessionCookie({ NODE_ENV: "production", VERCEL_ENV: "development", AUTH_URL: "https://supercardash.com" }), undefined);
});

test("cookie scope only uses explicit configuration, never request Host values", () => {
  assert.deepEqual(getSharedSessionCookie({
    NODE_ENV: "production",
    HOST: "untrusted.example.net",
    HTTP_HOST: "localhost",
  }), getSharedSessionCookie({ NODE_ENV: "production" }));
});

test("legacy production without explicit origin preserves existing sessions", () => {
  assert.equal(getSharedSessionCookie({ NODE_ENV: "production" })?.name, "__Secure-supercardash.session-token");
  assert.equal(getSharedSessionCookie({ NODE_ENV: "production" })?.options.domain, ".supercardash.com");
});

test("Google runtime accepts the documented legacy pair without changing current AUTH credentials", () => {
  assert.deepEqual(getGoogleCredentials({
    GOOGLE_CLIENT_ID: "legacy-id",
    GOOGLE_CLIENT_SECRET: "legacy-secret",
  }), { clientId: "legacy-id", clientSecret: "legacy-secret" });

  assert.deepEqual(getGoogleCredentials({
    AUTH_GOOGLE_ID: "current-id",
    AUTH_GOOGLE_SECRET: "current-secret",
    GOOGLE_CLIENT_ID: "legacy-id",
    GOOGLE_CLIENT_SECRET: "legacy-secret",
  }), { clientId: "current-id", clientSecret: "current-secret" });

  assert.deepEqual(getGoogleCredentials({}), { clientId: undefined, clientSecret: undefined });
});
