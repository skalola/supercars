import assert from "node:assert/strict";
import test from "node:test";
import { getE2eEnvironment } from "./e2e/environment";

const local = "postgresql://test:local-only@127.0.0.1:55432/supercardash_e2e";

test("browser fixtures require an explicit isolated database instead of inheriting DATABASE_URL", () => {
  assert.throws(() => getE2eEnvironment({ DATABASE_URL: "postgresql://test:fake@remote.example/production" }), /Set E2E_DATABASE_URL/);
});

test("browser fixtures reject remote databases, non-test names, and host overrides", () => {
  for (const connection of [
    "postgresql://test:fake@remote.example/supercardash_e2e",
    "postgresql://test:fake@127.0.0.1/production",
    `${local}?host=remote.example`,
    "https://127.0.0.1/supercardash_e2e",
  ]) {
    assert.throws(() => getE2eEnvironment({ E2E_DATABASE_URL: connection }), /must use loopback PostgreSQL/);
  }
});

test("browser tests reject deployed sites and credential-bearing app URLs", () => {
  for (const base of ["https://supercardash.com", "https://preview.vercel.app", "http://127.0.0.1:3100/subpath", "http://user:secret@127.0.0.1:3100"]) {
    assert.throws(() => getE2eEnvironment({ E2E_DATABASE_URL: local, E2E_BASE_URL: base }), /HTTP loopback origin/);
  }
});

test("isolated server settings override inherited production database, OAuth, and Vercel values", () => {
  const inherited = {
    E2E_DATABASE_URL: local,
    DATABASE_URL: "postgresql://test:fake@remote.example/production",
    AUTH_URL: "https://supercardash.com",
    NEXTAUTH_URL_INTERNAL: "https://supercardash.com",
    AUTH_SECRET: "production-sentinel",
    AUTH_REDIRECT_PROXY_URL: "https://proxy.example/api/auth",
    VERCEL: "1",
    VERCEL_ENV: "production",
    VERCEL_URL: "preview.vercel.app",
    AUTH_GOOGLE_SECRET: "oauth-sentinel",
    STRIPE_SECRET_KEY: "stripe-sentinel",
    BLOB_READ_WRITE_TOKEN: "blob-sentinel",
    RESEND_API_KEY: "mail-sentinel",
  };
  const { env, baseUrl } = getE2eEnvironment(inherited);
  const child: Record<string, string> = { ...inherited, ...env };
  assert.equal(child.DATABASE_URL, local);
  assert.equal(child.AUTH_URL, baseUrl);
  assert.equal(child.NEXTAUTH_URL_INTERNAL, baseUrl);
  assert.notEqual(child.AUTH_SECRET, "production-sentinel");
  for (const key of ["AUTH_REDIRECT_PROXY_URL", "VERCEL", "VERCEL_ENV", "VERCEL_URL", "AUTH_GOOGLE_SECRET", "STRIPE_SECRET_KEY", "BLOB_READ_WRITE_TOKEN", "RESEND_API_KEY"]) {
    assert.equal(child[key], "");
  }
  assert.equal(child.PAYMENT_PROVIDER, "ledger");
  assert.equal(child.MAIL_PROVIDER, "log");
  assert.equal(child.ENABLE_TEST_CREDENTIALS, "false");
});
