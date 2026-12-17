import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PARTNER_EXPERIENCES, getPartnerExperience } from "../modules/enterprise/domain/partner-experiences";
import {
  canResolveSandboxVehicle,
  SANDBOX_MAX_REQUESTS_PER_WINDOW,
  SANDBOX_MIN_WINDOW_SECONDS,
  SANDBOX_VEHICLE_FIXTURES,
} from "../modules/enterprise/domain/sandbox-policy";
import { getCanonicalDeveloperPath, isDeveloperHostname } from "../proxy";

test("developer subdomain routing recognizes production and local hosts only", () => {
  assert.equal(isDeveloperHostname("developers.supercardash.com"), true);
  assert.equal(isDeveloperHostname("developers.localhost:3010"), true);
  assert.equal(isDeveloperHostname("ferrari.supercardash.com"), false);
  assert.equal(isDeveloperHostname("developers.supercardash.com.example.org"), false);
});

test("developer subdomain URLs remove the redundant developers prefix", () => {
  assert.equal(getCanonicalDeveloperPath("/developers"), "/");
  assert.equal(getCanonicalDeveloperPath("/developers/"), "/");
  assert.equal(getCanonicalDeveloperPath("/developers/docs"), "/docs");
  assert.equal(getCanonicalDeveloperPath("/developers/setup"), "/setup");
  assert.match(readFileSync(resolve("proxy.ts"), "utf8"), /matcher: \[[\s\S]*?"\/setup"/);
  assert.equal(getCanonicalDeveloperPath("/playground"), "/playground");
});

test("partner experiences are configurable definitions rather than separate applications", () => {
  assert.equal(PARTNER_EXPERIENCES.length, 5);
  assert.equal(new Set(PARTNER_EXPERIENCES.map((item) => item.slug)).size, 5);
  assert.equal(getPartnerExperience("parts-manufacturers").name, "Parts manufacturers");
  assert.equal(getPartnerExperience("unknown"), PARTNER_EXPERIENCES[0]);
});

test("test credentials are limited to documented sandbox vehicle fixtures", () => {
  assert.equal(canResolveSandboxVehicle("test", { mode: "VIN", vin: SANDBOX_VEHICLE_FIXTURES[0].vin.toLowerCase() }), true);
  assert.equal(canResolveSandboxVehicle("test", { mode: "MODEL", make: "Acura", model: "NSX" }), true);
  assert.equal(canResolveSandboxVehicle("test", { mode: "VIN", vin: "WP0ZZZ99ZTS392124" }), false);
  assert.equal(canResolveSandboxVehicle("live", { mode: "VIN", vin: "WP0ZZZ99ZTS392124" }), true);
});

test("sandbox policy has a low server-enforced quota ceiling", () => {
  assert.equal(SANDBOX_MAX_REQUESTS_PER_WINDOW, 25);
  assert.equal(SANDBOX_MIN_WINDOW_SECONDS, 3600);
  const source = readFileSync(resolve("lib/enterprise/commercial-api-access.ts"), "utf8");
  assert.match(source, /Math\.min\(quotaRow\.requestLimit, SANDBOX_MAX_REQUESTS_PER_WINDOW\)/);
  assert.match(source, /Math\.max\(quotaRow\.windowSeconds, SANDBOX_MIN_WINDOW_SECONDS\)/);
});

test("developer console projections never select credential hashes or owner data", () => {
  const source = readFileSync(resolve("lib/enterprise/developer-console.ts"), "utf8");
  assert.doesNotMatch(source, /secretHash:\s*true/);
  assert.doesNotMatch(source, /vehicleGrants|owner|documents/i);
  assert.match(source, /where: \{ userId, status: "ACTIVE"/);
  assert.match(source, /take: 24/);
});

test("playground calls the actual commercial endpoint without persisting the key", () => {
  const source = readFileSync(resolve("components/developers/IntelligencePlayground.tsx"), "utf8");
  const examples = readFileSync(resolve("components/developers/commerce/playground-examples.ts"), "utf8");
  assert.match(examples, /endpoint: "\/api\/v1\/vehicles\/resolve"/);
  assert.match(source, /fetch\(endpoint, \{ method: "POST"/);
  assert.doesNotMatch(source, /localStorage|sessionStorage|document\.cookie/);
});

test("pricing signup enters organization setup with an allowlisted client guide", async () => {
  const { findSetupProfile, workspaceSetupPath, workspaceSetupProfiles } =
    await import("../modules/enterprise/domain/workspace-setup");
  assert.equal(Object.keys(workspaceSetupProfiles).length, 5);
  assert.equal(findSetupProfile("service-platforms"), "service-platforms");
  assert.equal(findSetupProfile("constructor"), undefined);
  assert.equal(findSetupProfile(["parts-retailers"]), undefined);
  const path = workspaceSetupPath("org&other=value", "service-platforms");
  assert.equal(path, "/developers/setup?organizationId=org%26other%3Dvalue&partner=service-platforms");
  const { agentPilotPlans, enterprisePilotPath } = await import("../modules/enterprise-billing/domain/agent-pilot-plans");
  const { DEVELOPER_WORKSPACE_OFFERS } = await import("../modules/enterprise/domain/workspace-offers");
  assert.equal(DEVELOPER_WORKSPACE_OFFERS, agentPilotPlans);
  assert.equal(new Set(Object.values(workspaceSetupProfiles).map(profile => profile.partnerType)).size, 5);
  for (const {slug} of PARTNER_EXPERIENCES) {
    for (const plan of agentPilotPlans) {
      for (const base of ["/developers","/"]) {
        const url = new URL(enterprisePilotPath(plan,base,slug), "https://example.org");
        assert.equal(url.pathname,base);
        assert.equal(url.searchParams.get("plan"),plan.id);
        assert.equal(url.searchParams.get("partner"),slug);
        assert.equal(url.hash,"#enterprise-signup");
      }
    }
  }
  const page = readFileSync(resolve("app/developers/setup/page.tsx"), "utf8");
  assert.match(page, /activeWorkspaceMembership\(userId, query\.organizationId,/);
  const access = readFileSync(resolve("lib/enterprise/workspace-membership.ts"), "utf8");
  assert.match(access, /where: \{ userId, organizationId, status: "ACTIVE", organization: \{ status: "ACTIVE" \} \}/);
  assert.match(page, /if \(!member\) notFound\(\)/);
});
