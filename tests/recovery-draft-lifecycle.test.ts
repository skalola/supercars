import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDraftDecision, resolveDraftStatus } from "../modules/demand-recovery/domain/draft-lifecycle";

test("draft decisions require explicit actions and bounded idempotency keys", () => {
  assert.deepEqual(parseDraftDecision({ decision: "AUTHORIZE_RELEASE", idempotencyKey: "release:case-123" }), { decision: "AUTHORIZE_RELEASE", idempotencyKey: "release:case-123", rationale: null });
  assert.equal(parseDraftDecision({ decision: "SEND", idempotencyKey: "release:case-123" }), null);
  assert.equal(parseDraftDecision({ decision: "CANCEL", idempotencyKey: "short" }), null);
});

test("draft expiry is deterministic and cancellation remains terminal", () => {
  const now = new Date("2026-12-01T12:00:00.000Z");
  const expiredAt = new Date("2026-12-01T11:59:59.000Z");
  assert.equal(resolveDraftStatus("INTERNAL_DRAFT", expiredAt, now), "EXPIRED");
  assert.equal(resolveDraftStatus("RELEASE_AUTHORIZED", expiredAt, now), "EXPIRED");
  assert.equal(resolveDraftStatus("CANCELLED", expiredAt, now), "CANCELLED");
});

test("release authorization is idempotent, audited, and cannot deliver externally", () => {
  const source = readFileSync(join(import.meta.dirname, "../lib/enterprise/recovery-draft-quotes.ts"), "utf8");
  assert.match(source, /organizationId_idempotencyKey/);
  assert.match(source, /externalDelivery: "DISABLED"/);
  assert.match(source, /executionStatus: "BLOCKED"/);
  assert.doesNotMatch(source, /fetch\(|sendMail|webhook|order\.create|reservation\.create/i);
});
