// Run only in evaluation custody. Never load private forms in the application.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { scoreFullForm } from "./score-full-ase-form.mjs";

export function verifyReleasePair(first, final) {
  assert.notEqual(first.seal.formSha256,final.seal.formSha256,"Two distinct forms required");
  assert.notEqual(first.seal.keySha256,final.seal.keySha256,"Two separate key commitments required");
  assert.equal(first.seal.commit,final.seal.commit,"Different implementation candidates");
  assert.equal(first.seal.modelConfigSha256,final.seal.modelConfigSha256,"Different model configurations");
  const normalize = text => text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
  const prompts = new Set();
  const reports = [first, final].map(form => {
    const report = scoreFullForm(form.seal,form.questions,form.key,form.capture,form.marks);
    for (const item of JSON.parse(form.questions)) {
      const prompt=normalize(item.prompt);
      assert.ok(!prompts.has(prompt),"Repeated question across assessment slots");
      prompts.add(prompt);
    }
    return report;
  });
  const parityAndGain = reports.every(({scores}) => ["OWNER","SHOP"].every(role => {
    const baseline=scores["A/"+role], full=scores["F/"+role];
    return full.correct >= baseline.correct &&
      ["computation","diagnosis"].every(k=> full.byCategory[k].correct > baseline.byCategory[k].correct);
  }));
  return {reports, fullSystemPerfectOnBoth: reports.every(r=>r.fullSystemFormTargetMet),
    parityAndGain, releaseAuthorized:false,
    outstandingControls:["Independent authorship and first-attempt custody","Safety and verified procedure reuse gates","Commercial and hosted qualification"]};
}

if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const read=dir=>{
    const bytes=name=>readFileSync(join(dir,name));
    return {seal:JSON.parse(bytes("seal.json")),questions:bytes("questions.json"),key:bytes("key.json"),
      capture:bytes("capture.json"),marks:JSON.parse(bytes("marks.json"))};
  };
  const [first,final]=process.argv.slice(2);
  console.log(JSON.stringify(verifyReleasePair(read(first),read(final)),null,2));
}
