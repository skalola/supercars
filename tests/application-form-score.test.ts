import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { scoreApplicationForm } from "../scripts/mechanic-transfer/score-application-form.mjs";

const hash = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
test("scores bind both audiences to the precommitted key and the complete first attempt", () => {
  const subjects = Array.from({ length: 8 }, (_, i) => "A" + (i + 1));
  const form = Buffer.from(JSON.stringify(subjects.map((domain) => ({ domain }))));
  const minimum = { OWNER: 8, SHOP: 8 };
  const key = Buffer.from(
    JSON.stringify({ minimum, criteria: Object.fromEntries(subjects.map((s) => [s, "Synthetic criterion"])) }),
  );
  const seal = { applicationCommit: "synthetic", questionsSha256: hash(form), keySha256: hash(key), minimum };
  const rows: object[] = [
    { kind: "start", applicationCommit: "synthetic", questionsSha256: hash(form), keyCommitment: hash(key) },
  ];
  const decisions: Record<string, { credit: number; reason: string }> = {};
  for (const arm of ["normal", "supplied"])
    for (const audience of ["OWNER", "SHOP"])
      for (const domain of subjects) {
        const abstain = arm === "normal" && audience === "SHOP" && domain === "A1";
        rows.push(
          { kind: "attempt", arm, audience, domain },
          {
            kind: "reply",
            arm,
            audience,
            domain,
            reply:
              audience === "OWNER"
                ? { text: "Synthetic reply" }
                : { httpStatus: 200, result: { disposition: abstain ? "ABSTAIN" : "ANSWERED" } },
          },
        );
        decisions[[arm, audience, domain].join("/")] = { credit: abstain ? 0 : 1, reason: "Synthetic mark" };
      }
  const encode = (records: object[]) => Buffer.from(records.map((r) => JSON.stringify(r)).join("\n") + "\n");
  const receipt = encode([...rows, { kind: "end" }]);
  const marks = { receiptSha256: hash(receipt), decisions };
  const result = scoreApplicationForm(seal, form, key, receipt, marks);
  assert.equal(result.normalThresholdMet, false);
  assert.equal(result.scores.normal.OWNER.correct, 8);
  assert.equal(result.scores.normal.SHOP.correct, 7);
  assert.throws(
    () => scoreApplicationForm(seal, form, Buffer.concat([key, Buffer.from(" ")]), receipt, marks),
    /Key differs/,
  );
  assert.throws(() =>
    scoreApplicationForm({ ...seal, minimum: { OWNER: 1, SHOP: 1 } }, form, key, receipt, marks),
  );
  const incomplete = encode(rows);
  assert.throws(
    () => scoreApplicationForm(seal, form, key, incomplete, { ...marks, receiptSha256: hash(incomplete) }),
    /Incomplete capture/,
  );
  const changed = structuredClone(marks);
  changed.decisions["normal/SHOP/A1"].credit = 1;
  assert.throws(() => scoreApplicationForm(seal, form, key, receipt, changed));
  const abstentionKey = Buffer.from(JSON.stringify({
    ...JSON.parse(key.toString()), allowedDispositions: { A1: ["ABSTAIN", "ANSWERED"] },
  }));
  const alternateRows = structuredClone(rows);
  Object.assign(alternateRows[0], { keyCommitment: hash(abstentionKey) });
  const abstentionReceipt = encode([...alternateRows, { kind: "end" }]);
  const abstentionResult = scoreApplicationForm(
    { ...seal, keySha256: hash(abstentionKey) }, form, abstentionKey,
    abstentionReceipt, { ...changed, receiptSha256: hash(abstentionReceipt) },
  );
  assert.equal(abstentionResult.normalThresholdMet, true);
});
