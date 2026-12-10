import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { loginHref, postSignInPath, sanitizeReturnTo, signedInDestination } from "../lib/auth/return-to";
import { proxy } from "../proxy";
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

test("developer OAuth return stays on the account host until the session is issued", () => {
  const returnTo = "/developers?plan=good#enterprise-signup";
  assert.equal(postSignInPath(returnTo), loginHref(returnTo));
  assert.equal(signedInDestination(returnTo, new Headers({ host: "supercardash.com" })), "https://developers.supercardash.com/?plan=good#enterprise-signup");
  assert.equal(signedInDestination("/developers/console?workflow=service-shop", new Headers({ host: "127.0.0.1:3000", "x-forwarded-host": "www.supercardash.com" })), "https://developers.supercardash.com/console?workflow=service-shop");
  assert.equal(signedInDestination(returnTo, new Headers({ host: "preview.vercel.app" })), returnTo);
  assert.equal(signedInDestination("/garage", new Headers({ host: "supercardash.com" })), "/garage");
  assert.equal(postSignInPath("/garage"), "/garage");
});

test("login returns reject external redirects and malformed URL paths", () => {
  for (const invalid of [["/garage"], "https://example.org/", "//example.org", "/\\example.org", "/%2fexample.org", "/garage/..//example.org"]) {
    assert.equal(sanitizeReturnTo(invalid), "");
  }
  assert.equal(postSignInPath("//example.org"), "/garage");
  assert.equal(sanitizeReturnTo("/developers/assistant?example=clarify#panel"), "/developers/assistant?example=clarify#panel");
});

test("developer sessions stay same-origin and interactive sign-in goes to the main host", () => {
  const developerOrigin = "https://developers.supercardash.com";
  const request = (path: string) => new NextRequest(developerOrigin + path, { headers: { host: "developers.supercardash.com" } });
  assert.equal(proxy(request("/api/auth/session")).headers.get("x-middleware-next"), "1");
  assert.equal(proxy(request("/console?workflow=service-shop")).headers.get("location"), developerOrigin + "/playground?mode=api&tab=service");
  assert.equal(proxy(request("/results?organizationId=example&mode=demo")).headers.get("location"), developerOrigin + "/playground?organizationId=example&mode=api&dataset=demo&tab=results");
  const mainConsole = new NextRequest("https://supercardash.com/developers/console");
  assert.equal(proxy(mainConsole).headers.get("location"), "https://supercardash.com/developers/playground?mode=api&tab=parts");

  assert.equal(proxy(request("/login")).headers.get("location"), "https://supercardash.com/login?returnTo=%2Fdevelopers");
  assert.equal(proxy(request(loginHref("/developers/console"))).headers.get("location"), "https://supercardash.com" + loginHref("/developers/console"));
  assert.equal(proxy(request("/api/auth/signin")).headers.get("location"), "https://supercardash.com/api/auth/signin");
  const behindProxy = new NextRequest("http://developers.supercardash.com:3053/login", { headers: { host: "developers.supercardash.com" } });
  assert.equal(proxy(behindProxy).headers.get("location"), "https://supercardash.com/login?returnTo=%2Fdevelopers");
});
