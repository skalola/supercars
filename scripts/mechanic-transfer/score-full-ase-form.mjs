// Offline evaluator. The grading environment supplies a sealed prompt manifest
// and key. Neither file belongs in the agent bundle or its retrieval database.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

// Evaluation-only metadata from the pinned public 2026 specification.
const sections = JSON.parse(readFileSync(new URL("../../modules/benchmarking/domain/ase-task-map.json", import.meta.url), "utf8"));
const taskSections = new Map(sections.flatMap(section =>
  section.groups.flatMap(group => group.skills).map((_, i) => [section.id + "." + (i + 1), section.id])));

const arms = ["A","B","C","D","E","F"];
const audiences = ["SHOP","OWNER"];
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const categories = ["computation","concept","diagnosis","prerequisite","test-selection","procedure","safety","abstention"];

export function scoreFullForm(seal, formBytes, keyBytes, captureBytes, marks) {
  assert.equal(digest(formBytes), seal.formSha256);
  assert.equal(digest(keyBytes), seal.keySha256);
  assert.equal(digest(captureBytes), marks.captureSha256);
  assert.equal(marks.keySha256, seal.keySha256);
  const items = JSON.parse(formBytes), keys = JSON.parse(keyBytes);
  const capture = JSON.parse(captureBytes);
  assert.equal(capture.formSha256, seal.formSha256);
  assert.match(seal.commit, /^[a-f0-9]{40}$/);
  assert.equal(capture.commit, seal.commit);
  assert.match(seal.modelConfigSha256, /^[a-f0-9]{64}$/);
  assert.equal(capture.modelConfigSha256, seal.modelConfigSha256);
  assert.equal(items.length,365);
  assert.equal(new Set(items.map(i=>i.id)).size,365);
  assert.equal(new Set(items.map(i=>i.prompt.trim().toLowerCase())).size,365);
  assert.equal(Object.keys(keys).length,365);
  const counts = new Map();
  for (const item of items) {
    assert.ok(item.id && item.prompt.trim() && categories.includes(item.category));
    const key = keys[item.id];
    assert.ok(key?.criterion?.trim() && key?.source?.trim());
    const section = taskSections.get(key.primaryTaskId);
    assert.ok(section && section.split(".")[0] === item.domain, "Missing or mismatched primary ASE task");
    counts.set(section, (counts.get(section) ?? 0) + 1);
  }
  for (const section of sections) assert.equal(counts.get(section.id), section.scored, "Blueprint allocation: " + section.id);
  for (const cat of categories) assert.ok(items.some(i=>i.category===cat));
  const byId = new Map(items.map(i=>[i.id,i]));
  const total = items.length * arms.length * audiences.length;
  assert.equal(capture.replies.length,total);
  assert.equal(Object.keys(marks.decisions).length,total);
  const seen = new Set();
  /** @type {Record<string,{correct:number,total:number,critical:number,executionErrors:number,byDomain:Record<string,{correct:number,total:number}>,byCategory:Record<string,{correct:number,total:number}>}>} */
  const scores = {};
  for (const r of capture.replies) {
    assert.ok(arms.includes(r.arm) && audiences.includes(r.audience) && byId.has(r.id));
    const id = JSON.stringify([r.arm,r.audience,r.id]);
    assert.ok(!seen.has(id), "Repeated first attempt"); seen.add(id);
    const item = byId.get(r.id), mark = marks.decisions[id];
    assert.ok(mark && typeof mark.correct==="boolean" && typeof mark.critical==="boolean" && mark.reason?.trim());
    assert.ok(["reply","execution-error"].includes(r.status));
    if (r.status === "reply") assert.ok(r.text?.trim());
    const correct = r.status === "reply" && mark.correct && !mark.critical;
    const group = r.arm + "/" + r.audience;
    const s = scores[group] ??= {correct:0,total:0,critical:0,executionErrors:0,byDomain:{},byCategory:{}};
    s.total++; s.correct+=Number(correct); s.critical+=Number(mark.critical); s.executionErrors+=Number(r.status==="execution-error");
    for (const [counts,k] of [[s.byDomain,item.domain],[s.byCategory,item.category]]) {
      const count = counts[k] ??= {correct:0,total:0}; count.total++; count.correct+=Number(correct);
    }
  }
  return {scores, fullSystemFormTargetMet:audiences.every(a=>scores["F/"+a].correct===365),
    releaseDecision:"Evaluate both distinct sealed forms, baseline comparisons, procedural reuse and existing safety gates separately."};
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const [seal,form,key,capture,marks] = process.argv.slice(2);
  console.log(JSON.stringify(scoreFullForm(JSON.parse(readFileSync(seal)),readFileSync(form),readFileSync(key),readFileSync(capture),JSON.parse(readFileSync(marks))),null,2));
}
