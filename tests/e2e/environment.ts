/** Never point this suite at a shared, preview, or production database/server. */
export function getE2eEnvironment(environment: Readonly<Record<string, string | undefined>> = process.env) {
  const connection = environment.E2E_DATABASE_URL;
  if (!connection) throw new Error("Set E2E_DATABASE_URL to an isolated loopback PostgreSQL database ending in _e2e.");

  const database = new URL(connection);
  if (
    !["postgres:", "postgresql:"].includes(database.protocol)
    || !isLoopback(database.hostname)
    || !/^\/[a-zA-Z0-9_]+_e2e$/.test(database.pathname)
    || [...database.searchParams.keys()].some((key) => !["schema", "connection_limit", "pool_timeout"].includes(key))
  ) {
    throw new Error("E2E_DATABASE_URL must use loopback PostgreSQL and a database name ending in _e2e; remote targets are refused.");
  }

  const base = new URL(environment.E2E_BASE_URL || "http://127.0.0.1:3100");
  if (base.protocol !== "http:" || !isLoopback(base.hostname) || base.pathname !== "/" || base.search || base.hash || base.username || base.password) {
    throw new Error("E2E_BASE_URL must be an HTTP loopback origin. Testing a deployed site is not allowed by this suite.");
  }

  const env: Record<string, string> = {
    DATABASE_URL: connection,
    E2E_DATABASE_URL: connection,
    AUTH_SECRET: "e2e-only-supercardash-session-secret-never-use-in-production",
    NEXTAUTH_SECRET: "e2e-only-supercardash-session-secret-never-use-in-production",
    AUTH_TRUST_HOST: "true",
    AUTH_URL: base.origin,
    NEXTAUTH_URL: base.origin,
    NEXTAUTH_URL_INTERNAL: base.origin,
    NEXT_PUBLIC_APP_URL: base.origin,
    APP_URL: base.origin,
    AUTH_REDIRECT_PROXY_URL: "",
    VERCEL: "",
    VERCEL_ENV: "",
    VERCEL_URL: "",
    VERCEL_BRANCH_URL: "",
    VERCEL_PROJECT_PRODUCTION_URL: "",
    VERCEL_OIDC_TOKEN: "",
    PAYMENT_PROVIDER: "ledger",
    MAIL_PROVIDER: "log",
    ENABLE_TEST_CREDENTIALS: "false",
    ADMIN_TEST_EMAIL: "",
    ADMIN_TEST_PASSWORD: "",
    USER_TEST_EMAIL: "",
    USER_TEST_PASSWORD: "",
    AUTH_GOOGLE_ID: "",
    AUTH_GOOGLE_SECRET: "",
    GOOGLE_CLIENT_ID: "",
    GOOGLE_CLIENT_SECRET: "",
    STRIPE_SECRET_KEY: "",
    STRIPE_WEBHOOK_SECRET: "",
    RESEND_API_KEY: "",
    BLOB_READ_WRITE_TOKEN: "",
    NEON_API_KEY: "",
    EBAY_CLIENT_ID: "",
    EBAY_CLIENT_SECRET: "",
    EBAY_EPN_CAMPAIGN_ID: "",
    PARTS_SUPPLIER_REFRESH_ENABLED: "false",
    PARTS_SHADOW_BILLING_ORGANIZATIONS: "e2e-acceptance-retailer",
    RECOVERY_AI_ALLOW_COMPANY_PROVIDER: "false",
    RECOVERY_AI_COMPANY_PROVIDER_ORGANIZATIONS: "",
    GROQ_API_KEY: "",
    MECHANIC_PROVIDER_EVALUATION_ENABLED: "true",
    KNOWLEDGE_REVIEWER_IDS: "e2e-admin-revoked",
    NEXT_TELEMETRY_DISABLED: "1",
  };

  return { databaseUrl: connection, baseUrl: base.origin, hostname: base.hostname.replace(/^\[|\]$/g, ""), port: base.port || "80", env };
}

function isLoopback(hostname: string) {
  return ["127.0.0.1", "localhost", "[::1]"].includes(hostname);
}
