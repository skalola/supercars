import assert from "node:assert/strict";
import test from "node:test";
import {
  canAccessEnterpriseResource,
  PUBLIC_ENTERPRISE_SCOPES,
  requiredEnterpriseScope,
} from "../modules/enterprise/domain/access-scopes";

test("public enterprise access is limited to the manufacturer catalog", () => {
  assert.equal(canAccessEnterpriseResource(PUBLIC_ENTERPRISE_SCOPES, "PUBLIC_CATALOG"), true);
  assert.equal(canAccessEnterpriseResource(PUBLIC_ENTERPRISE_SCOPES, "MARKET_INTELLIGENCE"), false);
  assert.equal(canAccessEnterpriseResource(PUBLIC_ENTERPRISE_SCOPES, "VEHICLE_PASSPORT"), false);
  assert.equal(canAccessEnterpriseResource(PUBLIC_ENTERPRISE_SCOPES, "OWNER_DATA"), false);
});

test("vehicle access never implies owner access", () => {
  assert.equal(canAccessEnterpriseResource(["vehicle:read"], "VEHICLE_PASSPORT"), true);
  assert.equal(canAccessEnterpriseResource(["vehicle:read"], "OWNER_DATA"), false);
  assert.equal(requiredEnterpriseScope("OWNER_DATA"), "vehicle-owner:read");
});
