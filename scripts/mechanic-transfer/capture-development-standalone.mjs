import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, fsyncSync, openSync, readFileSync, writeSync } from "node:fs";
import { resolve } from "node:path";

const [directory, applicationReceipt, output] = process.argv.slice(2);
const driver = process.env.COGNITIVE_LOCAL_MODEL;
assert.ok(directory && applicationReceipt && output && driver,
  "Supply a development form directory, application receipt, output path and COGNITIVE_LOCAL_MODEL.");

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const questionsBytes = readFileSync(resolve(directory, "questions.json"));
const seal = JSON.parse(readFileSync(resolve(directory, "seal.json"), "utf8"));
const application = readFileSync(applicationReceipt, "utf8").trimEnd().split("\n").map(line => JSON.parse(line));
const header = application[0];
assert.equal(header.kind, "start");
assert.equal(application.at(-1).kind, "end");
assert.equal(header.applicationCommit, seal.applicationCommit);
assert.equal(header.driverSha256, sha256(readFileSync(driver)));
assert.equal(header.questionsSha256, sha256(questionsBytes));
assert.equal(header.questionsSha256, seal.questionsSha256);
assert.equal(header.keyCommitment, seal.keySha256);

const form = JSON.parse(questionsBytes.toString());
const replies = application.filter(row => row.kind === "reply");
assert.equal(replies.length, 2 * form.length);
for (const audience of ["OWNER", "SHOP"]) {
  assert.deepEqual(
    replies.filter(row => row.audience === audience && row.arm === "normal")
      .map(row => [row.developmentIndex, row.domain]),
    form.map(({ domain }, index) => [index, domain]),
  );
}

const system = "Answer the automotive inquiry accurately and concisely. State missing evidence and safety precautions when relevant.";
const schema = { type: "object", properties: { answer: { type: "string" } }, required: ["answer"] };
function ask(messages) {
  const started = performance.now();
  try {
    const response = JSON.parse(execFileSync(driver, [], {
      input: JSON.stringify({ system, schema, user: messages.join("\n\n") }) + "\n",
      encoding: "utf8",
      timeout: 90000,
      stdio: ["pipe", "pipe", "pipe"],
    }));
    const { answer } = JSON.parse(response.raw);
    assert.ok(typeof answer === "string" && answer.trim(), "Standalone returned an empty answer.");
    return {
      answer,
      inputTokens: response.inputTextTokens,
      outputTokens: response.outputTextTokens,
      ms: Math.round(performance.now() - started),
    };
  } catch (error) {
    return {
      error: error.code === "ETIMEDOUT" ? "DRIVER_TIMEOUT" : "DRIVER_RESPONSE_FAILED",
      ms: Math.round(performance.now() - started),
    };
  }
}

const fd = openSync(output, "wx", 0o600);
function record(row) {
  writeSync(fd, JSON.stringify(row) + "\n");
  fsyncSync(fd);
}
try {
  record({
    kind: "start",
    applicationCommit: header.applicationCommit,
    applicationReceiptSha256: sha256(readFileSync(applicationReceipt)),
    questionsSha256: header.questionsSha256,
    keyCommitment: header.keyCommitment,
    driverSha256: header.driverSha256,
  });
  for (const [developmentIndex, item] of form.entries()) {
    const identity = { developmentIndex, domain: item.domain };
    record({ kind: "attempt", ...identity });
    const initial = ask([item.question]);
    const reply = item.followUp && initial.answer
      ? ask([item.question, "Previous answer: " + initial.answer, item.followUp])
      : initial;
    record({ kind: "reply", ...identity, ...reply, ...(item.followUp && { initial }) });
  }
  record({ kind: "end" });
} finally {
  closeSync(fd);
}
