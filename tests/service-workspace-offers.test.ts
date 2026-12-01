import assert from "node:assert/strict";
import test from "node:test";
import { evaluateServiceShopDemo } from "@/modules/intelligence-orchestration/application/service-shop-demo";
import { canEvaluateSandboxServiceVehicle } from "@/modules/enterprise/domain/sandbox-policy";
import { DEVELOPER_WORKSPACE_OFFERS, SERVICE_SHOP_SANDBOX } from "@/modules/enterprise/domain/workspace-offers";
import { isEnterprisePlanCode } from "@/modules/enterprise-billing/domain/plans";
import { hasSameCredentialOrigin } from "@/lib/security/credential-origin";

test("Service Shop compares a documented interval against recorded or unknown service history", async () => {
  const recorded = await evaluateServiceShopDemo("recorded");
  assert.equal(recorded.evaluation.disposition, "ACTION");
  assert.deepEqual(recorded.evaluation.codes, ["MAINTENANCE_DUE"]);
  const unknown = await evaluateServiceShopDemo("unknown");
  assert.equal(unknown.evaluation.disposition, "ABSTAIN");
  assert.deepEqual(unknown.evaluation.codes, ["MAINTENANCE_SCHEDULE_ONLY"]);
  assert.ok(unknown.evaluation.unresolvedAttributes.includes("serviceHistory"));
  assert.equal((await evaluateServiceShopDemo(["unlisted"])).id, "recorded");
});

test("Service Shop uses a maintenance-only test scope and rejects undocumented model years", () => {
  assert.equal(SERVICE_SHOP_SANDBOX.scope, "maintenance:read");
  assert.equal(SERVICE_SHOP_SANDBOX.operation, "maintenance.evaluate");
  assert.equal(canEvaluateSandboxServiceVehicle({ mode: "MODEL", make: "Ferrari", model: "F430", year: 2008 }), true);
  assert.equal(canEvaluateSandboxServiceVehicle({ mode: "MODEL", make: "Ferrari", model: "F430", year: 2030 }), false);
});

test("proposed B2B tiers have no active billing plan mapping", () => {
  assert.equal(DEVELOPER_WORKSPACE_OFFERS.length, 3);
  for (const offer of DEVELOPER_WORKSPACE_OFFERS) assert.equal(isEnterprisePlanCode(offer.id), false);
});

test("credential mutations require the browser origin and ignore forwarded host overrides", () => {
  const path = "/api/account/service-shop-sandbox-key";
  const request = (origin: string, host = "developers.supercardash.com") => new Request(`https://internal${path}`, {
    headers: { origin, host, "x-forwarded-host": "other.example" },
  });
  assert.equal(hasSameCredentialOrigin(request("https://developers.supercardash.com")), true);
  assert.equal(hasSameCredentialOrigin(request("https://other.example")), false);
  assert.equal(hasSameCredentialOrigin(request("http://developers.supercardash.com")), false);
  assert.equal(hasSameCredentialOrigin(request("https://developers.supercardash.com.evil.example")), false);
});
