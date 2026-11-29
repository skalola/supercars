import assert from "node:assert/strict";
import test from "node:test";
import {
  getWorkspaceQueryPlan,
  workspaceQueryIncludes,
} from "@/modules/vehicle-workspace/application/workspace-query-plan";

test("overview retains the existing compact widget datasets", () => {
  assert.deepEqual(getWorkspaceQueryPlan("model", "overview"), ["market", "parts"]);
  assert.deepEqual(getWorkspaceQueryPlan("vehicle", "overview"), ["listings", "maintenance", "market", "parts"]);
});

test("model views request only their own supporting dataset", () => {
  assert.deepEqual(getWorkspaceQueryPlan("model", "history"), []);
  assert.deepEqual(getWorkspaceQueryPlan("model", "service"), []);
  assert.deepEqual(getWorkspaceQueryPlan("model", "market"), ["market"]);
  assert.deepEqual(getWorkspaceQueryPlan("model", "build"), ["parts"]);
});

test("VIN views retain listings for hero and owner actions without unrelated intelligence", () => {
  assert.deepEqual(getWorkspaceQueryPlan("vehicle", "history"), ["listings"]);
  assert.deepEqual(getWorkspaceQueryPlan("vehicle", "service"), ["listings", "maintenance"]);
  assert.deepEqual(getWorkspaceQueryPlan("vehicle", "market"), ["listings", "market"]);
  assert.deepEqual(getWorkspaceQueryPlan("vehicle", "build"), ["listings", "parts"]);
  assert.equal(workspaceQueryIncludes("vehicle", "market", "parts"), false);
});
