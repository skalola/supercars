import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { prepareInternalDraftQuote } from "../modules/demand-recovery/domain/internal-draft-quote";

const now = new Date("2026-11-30T12:00:00.000Z");
const action = { type: "PREPARE_DRAFT_QUOTE", approval: "REQUIRED", execution: "BLOCKED", quantity: 2, price: { amountMinor: 12900, currency: "USD" }, inventoryCheckedAt: "2026-11-30T10:00:00.000Z", deliveryDays: 3 };

test("internal drafts require explicit price, evidence, and fresh inventory", () => {
  const draft = prepareInternalDraftQuote("partner-product-1", ["reviewed-fitment-1"], action, now);
  assert.equal(draft?.unitPriceMinor, 12900);
  assert.equal(draft?.quantity, 2);
  assert.equal(draft?.expiresAt.toISOString(), "2026-12-01T10:00:00.000Z");
  assert.equal(prepareInternalDraftQuote("partner-product-1", ["reviewed-fitment-1"], { ...action, price: null }, now), null);
  assert.equal(prepareInternalDraftQuote("partner-product-1", ["reviewed-fitment-1"], { ...action, inventoryCheckedAt: "2026-11-29T09:59:59.000Z" }, now), null);
});

test("internal draft persistence verifies the approved action and blocks execution", () => {
  const source = readFileSync(join(import.meta.dirname, "../lib/enterprise/recovery-draft-quotes.ts"), "utf8");
  assert.match(source, /approval\.actionFingerprint !== fingerprint\(recoveryCase\.proposedAction\)/);
  assert.match(source, /executionStatus: "BLOCKED"/);
  assert.doesNotMatch(source, /fetch\(|webhook|message\.create|order\.create|reservation\.create/i);
});
