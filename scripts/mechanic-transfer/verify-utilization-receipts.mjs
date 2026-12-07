import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const root = new URL("../../examples/mechanic-training/engine-utilization/", import.meta.url);
const read = (file) => readFileSync(new URL(file, root));
const load = (file) => JSON.parse(read(file));
const hash = (text) => createHash("sha256").update(text).digest("hex");
const captures = new Map();

function capture(file) {
  if (!captures.has(file)) {
    const records = gunzipSync(read(file)).toString().trim().split("\n").map(JSON.parse);
    assert.equal(records.at(-1).kind, "end", file);
    const replies = records.filter((row) => row.kind === "reply");
    assert.equal(replies.length, 16, file);
    captures.set(file, replies);
  }
  return captures.get(file);
}

function verify(file, role, slot, expectedHash) {
  const matches = capture(file).filter((row) => row.audience === role && row.domain === slot);
  assert.equal(matches.length, 1, file);
  const row = matches[0];
  const result = row.reply?.result;
  const text = row.answer ?? (row.reply?.text || [
    result?.answer, result?.explanation, ...(result?.nextChecks ?? []),
  ].filter(Boolean).join(" "));
  assert.equal(hash(text.replace(/\s+/gu, " ").trim()), expectedHash, file);
}

const transfer = load("transfer-scores.json");
for (const row of transfer.rows) {
  const dir = "receipts/" + [row.panel, row.group].join("/");
  assert.equal(hash(read(dir + "/questions.json")), load(dir + "/seal.json").questionsSha256);
  verify(dir + "/" + row.source + ".jsonl.gz", row.role, row.slot, row.answerSha256);
}
const replay = load("replay-scores.json");
assert.equal(replay.rows.length, 128);
for (const row of replay.rows) {
  verify("receipts/final64/" + row.group + ".jsonl.gz", row.role, row.slot, row.answerSha256);
}
for (const [role, total] of Object.entries(replay.totals)) {
  const correct = replay.rows.filter((row) => row.role === role && row.correct);
  assert.equal(correct.length, total.correct);
}
console.log("Verified", transfer.rows.length + replay.rows.length, "graded reply references.");
