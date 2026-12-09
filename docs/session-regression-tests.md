# Session and access browser regression tests

This suite uses ordinary username/password sign-in, a real Auth.js session cookie, Chromium, and a disposable local PostgreSQL database. It does not add an application authentication bypass or use any production account. The existing unit tests remain separate (`npm test`); browser files are under `tests/e2e/*.spec.ts`.

## What it checks

- A login cookie survives page reloads and a second tab.
- Account navigation forwards Auth.js session renewal cookies and is never publicly cached.
- Invalid passwords do not establish a session.
- A member without a handle reaches onboarding, and creating a handle updates both their JWT-backed session and navigation.
- Logging out or switching accounts clears owner controls in already-open garage and VIN tabs.
- Returning to a tab verifies the current cookie even if a manufacturer subdomain could not send a same-origin storage event.
- Opening `/garage` with an old account's display cache waits for the real session before choosing a destination.
- An in-flight response from the previous account cannot restore its owner controls after logout.
- A temporary navigation request failure does not display a false logout.
- Anonymous and other-member requests cannot retrieve owner-only drafts or open the vehicle editor.
- Revoked/deleted administrators cannot use a previously issued session to access server-protected admin routes.
- Model/VIN save controls wait for their initial private viewer response; completing a model removal refreshes its claimed-VIN link.

## Run locally

Create an empty PostgreSQL database named `supercardash_e2e` on your own computer. Use a dedicated local database/user. Keep production `.env` credentials out of this setup.

```bash
export E2E_DATABASE_URL='postgresql://YOUR_LOCAL_USER:YOUR_LOCAL_PASSWORD@127.0.0.1:5432/supercardash_e2e'
export E2E_BASE_URL='http://127.0.0.1:3100'
npm ci
npx playwright install chromium
npm run test:e2e:prepare
npm run test:e2e:build
npm run test:e2e
```

`test:e2e:prepare` refuses non-loopback PostgreSQL hosts and database names that do not end in `_e2e`. It applies the current schema without `--force-reset`/`--accept-data-loss`, then creates clearly named synthetic fixtures. All fixture reads and writes use `E2E_DATABASE_URL`, never the normal application database URL. The suite resets its own fixture users and credential-login rate limits in that isolated database at the start of each run.

`test:e2e:build` overrides the build's database, app origin, mail, and payment settings with isolated test values. The browser suite starts `next start` using the same safe settings. Use the production build because cookie configuration and caching behavior can differ from development mode.

If Chromium is already installed by your environment, set `E2E_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium` instead of downloading another browser. `E2E_REUSE_SERVER=1` is available for a manually started **loopback test server with exactly the same isolated settings**. CI never reuses another server.

Do not point this suite at Vercel, Neon, a shared preview branch, or a real customer account. Fixture passwords are intentionally public test constants. Do not reuse them anywhere else.

## CI and reports

GitHub Actions creates a temporary PostgreSQL service, seeds synthetic fixtures, builds with test settings, and runs the browser checks. Failing tests retain a trace/screenshot under `tests/e2e/.artifacts/`, which is ignored by Git. CI uploads these synthetic test reports for seven days. Do not attach production sessions or customer data to these artifacts.

## External checks still needed

This suite exercises the normal credentials provider and shared session/navigation behavior. It does **not** prove Google OAuth consent/callback configuration, real `.supercardash.com` cookie behavior across HTTPS manufacturer subdomains, third-party cookie policies, or persistence on mobile Safari. Before a production release, check Google sign-in, reload, sign-out, and manufacturer-subdomain navigation on a non-customer test account in the actual deployment. No external OAuth credentials are required by these automated tests.

## Runtime contracts and release scope

The session/access stabilization keeps the production JWT strategy, session lifetime, authentication secret, and official `__Secure-supercardash.session-token` cookie name with its `.supercardash.com` domain. Do not rotate the secret or rename that cookie as part of deployment; either would invalidate existing sessions. Preview and explicit localhost configurations use Auth.js host-only defaults rather than attempting to set a cookie for the production domain.

Account navigation uses JWT display claims and a `private, no-store` response. When the token claims admin status, the server verifies the current role before returning an admin avatar shortcut. The account menu checks current authority when opened, and cached display hints cannot restore the shortcut. Public page shells keep their existing cache policy. The browser shares concurrent navigation requests and concurrent private reads for the same user/resource. Completed private responses are not placed in shared storage or a cross-user cache. Login, logout, profile updates, and account changes invalidate the relevant client state; no periodic session polling is introduced.

Admin authority is checked against the current database user role at the server boundary. Only `id` and `role` are read, with request-scoped React memoization where available. This intentionally adds a small authoritative read to privileged paths so an old JWT cannot preserve revoked privileges. Normal public navigation does not gain a database lookup.

This batch includes the documented Next.js security patch and the narrow garage tab Suspense boundary required for production rendering. It does not change the Prisma schema, migrate production data, redesign pages, replace authentication providers, or activate supplier/payment/email operations. Separate audit work remains for meet visibility, ownership/document transfer policy, parts-refresh scheduling, and market-summary caching.

Release through a reviewed branch and preview first. The automated checks use synthetic accounts; the external checks above are the final verification of real OAuth settings and shared-domain behavior. A rollback of this batch must also retain the original production secret and cookie contract.
