import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

test("local qualification binds independent grades to every audience and the correct first-attempt receipt", (context) => {
  const source = "examples/mechanic-training/adaptive-implementation/qualification-2";
  const script = "scripts/mechanic-transfer/qualify-candidate.mjs";
  const temp = mkdtempSync(join(tmpdir(), "scd-receipt-binding-"));
  try {
    cpSync(source, temp, { recursive: true });
    // The offline checkout can be a clean archive. Use this integrity test only where the candidate Git object exists.
    const candidate = JSON.parse(readFileSync(join(temp, "field", "seal.json"), "utf8")).applicationCommit;
    const object = spawnSync("git", ["cat-file", "-e", candidate + "^{commit}"]);
    if (object.status !== 0) {
      context.skip("Requires the historical candidate Git object");
      return;
    }
    const args = [script, temp, source + "/commitment.json"];
    const baseline = spawnSync(process.execPath, args, { encoding: "utf8" });
    assert.equal(baseline.status, 1);
    const gate = JSON.parse(baseline.stdout);
    assert.equal(gate.matchesSemanticControls, false);
    assert.equal(gate.semanticOutcomes.D.SHOP.correct, 8);

    const path = join(temp, "panel-retrieval-independent-review.json");
    const review = JSON.parse(readFileSync(path, "utf8"));
    const corruptions = [
      { ...review, receiptSha256: "0".repeat(64) },
      { ...review, decisions: [...review.decisions.slice(1), review.decisions.at(-1)] },
      { ...review, decisions: review.decisions.map((mark: object, i: number) => i ? mark : { ...mark, semanticCredit: 2 }) },
    ];
    for (const corrupted of corruptions) {
      writeFileSync(path, JSON.stringify(corrupted));
      assert.throws(() => execFileSync(process.execPath, args, { stdio: "pipe" }), (error) =>
        error instanceof Error && "stdout" in error && String(error.stdout).length === 0 && error.message.includes("AssertionError"));
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
