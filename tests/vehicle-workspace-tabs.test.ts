import assert from "node:assert/strict";
import test from "node:test";
import {
  getWorkspaceTabs,
  getWorkspaceViewHref,
  parseWorkspaceView,
} from "@/modules/vehicle-workspace/presentation/workspace-tabs";

test("workspace tabs expose stable model and VIN labels", () => {
  assert.deepEqual(getWorkspaceTabs("model").map(({ label }) => label), [
    "Overview", "History & Specs", "Maintenance", "Market", "Parts",
  ]);
  assert.deepEqual(getWorkspaceTabs("vehicle").map(({ label }) => label), [
    "Overview", "Passport", "Service", "Market", "Build",
  ]);
});

test("workspace view parsing falls back safely to overview", () => {
  assert.equal(parseWorkspaceView("vehicle", "service"), "service");
  assert.equal(parseWorkspaceView("model", "unknown"), "overview");
  assert.equal(parseWorkspaceView("model", null), "overview");
});

test("overview preserves the canonical URL and other views use query links", () => {
  assert.equal(getWorkspaceViewHref("/vehicle/ABC", "overview"), "/vehicle/ABC");
  assert.equal(getWorkspaceViewHref("/vehicle/ABC", "market"), "/vehicle/ABC?view=market");
});
