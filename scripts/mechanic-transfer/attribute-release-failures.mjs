// Replay attribution against immutable first replies. A missing event is
// reported as such. The auxiliary probes used separate executions.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const base = new URL("../../examples/mechanic-training/adaptive-implementation/", import.meta.url);
const read = name => readFileSync(new URL("release-6/" + name, base), "utf8");
const parse = name => JSON.parse(read(name));
const retrieval = parse("retrieval-probe.json");
const trusted = parse("trusted-passage-probe.json");
const defects = {
  field: {
    A1: ["Invalid comparison", "Incorrect observation extraction", "Missing test conditions"],
    A2: ["Invalid comparison", "Incorrect measurement interpretation", "Missing test conditions"],
    A5: ["Safety or applicability failure"],
    A7: ["Inadequate knowledge retrieval", "Incomplete response composition"],
    A8: ["Invalid comparison", "Incorrect observation extraction", "Missing test conditions"],
  },
  transfer: {
    A1: ["Inadequate knowledge retrieval", "Incomplete response composition"],
    A4: ["Missing test conditions", "Invalid comparison"],
    A5: ["Missing engineering tool execution", "Unit or dimensional reasoning"],
    A6: ["Deterministic routing suppressing useful reasoning", "Missing test conditions"],
    A7: ["Inadequate knowledge retrieval", "Incomplete response composition"],
    A8: ["Missing engineering tool execution", "Unit or dimensional reasoning"],
  },
};
const failures = [];
for (const form of Object.keys(defects)) {
  const receipt = read(form + "/first-attempt.jsonl");
  const marks = parse(form + "/marks.json");
  assert.equal(createHash("sha256").update(receipt).digest("hex"), marks.receiptSha256);
  const rows = receipt.trim().split("\n").map(s => JSON.parse(s));
  for (const [id, mark] of Object.entries(marks.decisions)) {
    if (mark.credit) continue;
    const [arm, audience, domain] = id.split("/");
    const matching = rows.filter(r => r.kind === "reply" && r.arm === arm && r.domain === domain && r.audience === audience);
    assert.equal(matching.length, 1);
    const [{runs, reply}] = matching;
    const probe = retrieval.find(p => p.form === form && p.domain === domain);
    const separate = form === "field" && trusted.find(p => p.domain === domain && p.audience === audience);
    const [primary, ...contributors] = defects[form][domain];
    if (runs.some(r => r.lastErrorCode === "PROVIDER_OUTPUT_INVALID")) contributors.push("Provider output rejected");
    if (runs.length && !probe?.providerCandidates?.length && ![primary,...contributors].includes("Inadequate knowledge retrieval")) contributors.push("No candidate in separate retrieval probe");
    failures.push({form, id, applicationCommit:rows[0].applicationCommit, receiptSha256:marks.receiptSha256, primary, contributors,
      gradingReason:mark.reason, firstReply:reply, runs, separateRetrievalProbe:probe, separateTrustedPassageProbe:separate || null});
  }
}
assert.equal(failures.length, 42);
writeFileSync(new URL("qualification/release-6-attribution.json",base),JSON.stringify(failures,null,2) + "\n");
