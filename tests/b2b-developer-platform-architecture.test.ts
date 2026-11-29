import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const architecture = readFileSync(resolve("docs/b2b-developer-platform-sprint-0.md"), "utf8");

test("B2B platform reuses the modular monolith and shared intelligence services", () => {
  assert.match(architecture, /another delivery surface of the existing modular monolith/i);
  assert.match(architecture, /must call the same application services/i);
  assert.match(architecture, /Do not build a second intelligence engine, database, authentication system/i);
});

test("B2B platform requires scope, entitlement, quota, and a separate vehicle grant", () => {
  assert.match(architecture, /Scopes authorize an operation; entitlements authorize commercial availability; quotas authorize current consumption/i);
  assert.match(architecture, /vehicle:read` alone is insufficient/i);
  assert.match(architecture, /Public\/shared caches contain no tenant grants, owner identity, private history/i);
});

test("B2B platform protects cost, evidence, and licensing gates", () => {
  assert.match(architecture, /Do not create one database row for every cheap API request/i);
  assert.match(architecture, /AI explains an already-determined structured result/i);
  assert.match(architecture, /remain blocked until written rights permit storage, transformation, display, API delivery/i);
});

test("B2B delivery begins with benchmark contracts before schema changes", () => {
  assert.match(architecture, /Do not add schema during Sprint 0/i);
  assert.match(architecture, /Sprint 1 — Benchmark foundation/i);
  assert.match(architecture, /No production schema or secrets change in Sprint 0/i);
});
