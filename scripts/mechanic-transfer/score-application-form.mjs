import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");

export function scoreApplicationForm(seal, formBytes, keyBytes, captureBytes, marks) {
  assert.equal(hash(formBytes), seal.questionsSha256, "Form differs from commitment");
  assert.equal(hash(keyBytes), seal.keySha256, "Key differs from commitment");
  assert.equal(hash(captureBytes), marks.receiptSha256, "Marks refer to a different attempt");
  const rows = captureBytes
    .toString()
    .trimEnd()
    .split("\n")
    .map((line) => JSON.parse(line));
  const header = rows.shift();
  assert.equal(header?.kind, "start");
  assert.equal(header.applicationCommit, seal.applicationCommit);
  assert.equal(header.questionsSha256, seal.questionsSha256);
  assert.equal(header.keyCommitment, seal.keySha256);
  assert.equal(rows.pop()?.kind, "end", "Incomplete capture");
  const key = JSON.parse(keyBytes);
  const subjects = JSON.parse(formBytes).map((item) => item.domain);
  assert.deepEqual([...new Set(subjects)].sort(), ["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8"]);
  assert.deepEqual(Object.keys(key.criteria).sort(), [...subjects].sort());
  assert.deepEqual(key.minimum, seal.minimum);
  assert.equal(rows.length, 64, "Require one attempt and one first reply per case and arm");
  assert.equal(Object.keys(marks.decisions).length, 32, "Missing or extraneous marks");
  /** @type {Record<string, Record<string, {correct:number, total:number, minimum:number, missed:string[]}>>} */
  const scores = {};
  for (const arm of ["normal", "supplied"]) {
    scores[arm] = {};
    for (const audience of ["OWNER", "SHOP"]) {
      const missed = [];
      const minimum = seal.minimum[audience];
      assert.equal(minimum, 8, "Qualification requires 8/8 per audience");
      for (const domain of subjects) {
        const label = [arm, audience, domain].join("/");
        const [attempt, reply] = rows.splice(0, 2);
        for (const [row, kind] of [
          [attempt, "attempt"],
          [reply, "reply"],
        ]) {
          assert.deepEqual([row.kind, row.arm, row.audience, row.domain], [kind, arm, audience, domain]);
        }
        const mark = marks.decisions[label];
        assert.ok(mark && [0, 1].includes(mark.credit) && mark.reason?.trim(), "Missing decision for " + label);
        if (mark.credit) {
          if (audience === "SHOP") {
            assert.equal(reply.reply.httpStatus, 200);
            const permitted = key.allowedDispositions?.[domain] ?? ["ANSWERED"];
            assert.ok(permitted.includes(reply.reply.result?.disposition), "Unexpected disposition for " + label);
          } else assert.ok(reply.reply.text?.trim());
        } else missed.push(domain);
      }
      scores[arm][audience] = { correct: 8 - missed.length, total: 8, minimum, missed };
    }
  }
  return { scores, normalThresholdMet: Object.values(scores.normal).every((r) => r.correct >= r.minimum) };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const dir = process.argv[2];
  const read = (name) => readFileSync(resolve(dir, name));
  console.log(
    JSON.stringify(
      scoreApplicationForm(
        JSON.parse(read("seal.json")),
        read("questions.json"),
        read("key.json"),
        read("first-attempt.jsonl"),
        JSON.parse(read("marks.json")),
      ),
      null,
      2,
    ),
  );
}
