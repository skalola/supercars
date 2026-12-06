// Held-out local control. Receipts are append-only and opened exclusively.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { closeSync, fsyncSync, openSync, readFileSync, writeSync } from "node:fs";
import { join } from "node:path";

const [directory, group] = process.argv.slice(2);
const binary = process.env.COGNITIVE_LOCAL_MODEL;
assert.ok(directory && group && binary, "Supply the assessment directory, group, and local driver path");
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const load = p => readFileSync(join(directory,p));
const commitments = JSON.parse(load("commitment.json")).forms;
const extra = JSON.parse(load("supplement.json"));
const commitment = group === extra.form ? extra : commitments[group];
assert.ok(commitment, "Unknown sealed group");
const questions = load(group + "/questions.json");
assert.equal(hash(questions),commitment.questionsSha256);
const file = openSync(join(directory,group,"standalone.jsonl"),"wx",0o600);
function record(row) {
  writeSync(file,JSON.stringify(row) + "\n");
  fsyncSync(file);
}
const system = "Answer the vehicle question concisely.";
try {
  record({kind:"start",driverSha256:hash(readFileSync(binary)),questionsSha256:commitment.questionsSha256,system,startedAt:new Date().toISOString()});
  for (const audience of ["OWNER","SHOP"]) {
    for (const {domain,question,followUp} of JSON.parse(questions)) {
      const user = [question,followUp].filter(Boolean).join("\n");
      const start = performance.now();
      try {
        const response = JSON.parse(execFileSync(binary,[],{input:JSON.stringify({
          schema:{type:"object",required:["answer"],properties:{answer:{type:"string"}}},system,user
        }) + "\n",encoding:"utf8",timeout:90000}));
        const answer = JSON.parse(response.raw).answer;
        assert.ok(typeof answer === "string" && answer.trim());
        record({kind:"reply",audience,domain,answer,input:response.inputTextTokens,output:response.outputTextTokens,ms:Math.round(performance.now()-start)});
      } catch(error) {
        record({kind:"error",audience,domain,message:error.message.slice(0,300),ms:Math.round(performance.now()-start)});
      }
    }
  }
  record({kind:"end",at:new Date().toISOString()});
} finally {
  closeSync(file);
}
