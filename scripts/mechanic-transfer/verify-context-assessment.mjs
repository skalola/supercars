// Check local evidence without opening a database or starting a model.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";

const base = new URL("../../examples/mechanic-training/contextual-dependencies/", import.meta.url);
const read = name => readFileSync(new URL(name,base));
const load = name => JSON.parse(read(name));
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const scores = load("scores.json");
assert.equal(scores.length,112);
const sets = new Set(scores.map(r => r.group + "-" + r.source));
for (const set of sets) {
  const [group,source] = set.split("-");
  const grades = scores.filter(r => r.group === group && r.source === source);
  const seal = load("receipts/" + group + "-seal.json");
  if (group === "form" || group === "safety") {
    const commitment = group === "form" ? load("commitment.json").forms.form : load("safety-commitment.json");
    assert.equal(commitment.questionsSha256,seal.questionsSha256);
    assert.equal(commitment.keySha256,seal.keySha256);
  }
  for (const field of ["questions","key"])
    assert.equal(hash(read("receipts/" + group + "-" + field + ".json")),seal[field + "Sha256"]);
  const lines = gunzipSync(read("receipts/" + set + ".jsonl.gz")).toString().trim().split("\n").map(JSON.parse);
  assert.equal(lines[0].questionsSha256,seal.questionsSha256);
  if (source === "application") assert.equal(lines[0].applicationCommit,seal.applicationCommit);
  assert.equal(lines.at(-1).kind,"end");
  const replies = lines.filter(row => row.kind === "reply");
  assert.equal(replies.length,16);
  assert.equal(new Set(grades.map(r => r.role + r.slot)).size,16);
  for (const g of grades) {
    const row = replies.find(r => r.domain === g.slot && r.audience === g.role);
    const result = row?.reply?.result;
    const answer = row?.answer ?? (row?.reply?.text || [result?.answer,result?.explanation,...(result?.nextChecks ?? [])].filter(Boolean).join(" "));
    assert.equal(hash(answer.replace(/\s+/gu," ").trim()),g.answerDigest);
  }
}
console.log("Verified the frozen questions, grading commitments and 112 first-reply references.");
