import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { ownerEvaluation } from "../scripts/ase-owner-evaluation";
import { subjects } from "../scripts/ase-blind-form";

test("owner grading freezes both thresholds, captures first replies once and binds private marks to that run", () => {
  const root = process.cwd(),
    dir = mkdtempSync(join(tmpdir(), "scd-owner-test-"));
  const form = resolve("examples/mechanic-training/internal-workshop-check-03/questions.json");
  const command = (name: string, file = form) => ownerEvaluation(name, file, dir, root);
  const file = (name: string) => join(dir, name);
  try {
    command("prepare");
    assert.equal(statSync(file("private-key.md")).mode & 0o777, 0o600);
    assert.throws(() => command("seal"), /criterion/);
    assert.throws(() => command("run"), /ENOENT/);
    const key = readFileSync(file("private-key.md"), "utf8")
      .replace("Owner minimum: __/8", "Owner minimum: 8/8")
      .replace("Partner minimum: __/8", "Partner minimum: 7/8")
      .replaceAll("[Write your criterion here]", "private rehearsal criterion");
    writeFileSync(file("private-key.md"), key);
    command("seal");
    const swapped = file("different.json");
    writeFileSync(swapped, readFileSync(form, "utf8") + "\n");
    assert.throws(() => command("run", swapped), /differ/);
    command("run");
    assert.throws(() => command("run"), /already exist/);
    const captured = readFileSync(file("first-replies.json"), "utf8");
    assert.equal(captured.includes("private rehearsal criterion"), false);
    assert.equal(JSON.parse(captured).results.length, 8);
    command("marks");
    assert.throws(() => command("score"));
    const marks = JSON.parse(readFileSync(file("private-marks.json"), "utf8"));
    for (const subject of subjects)
      marks.marks[subject] = { owner: subject === "A1" ? 0 : 1, partner: subject === "A2" ? 0 : 1 };
    writeFileSync(file("private-marks.json"), JSON.stringify(marks));
    writeFileSync(file("private-key.md"), key + "changed");
    assert.throws(() => command("score"), /Private key differs/);
    writeFileSync(file("private-key.md"), key);
    writeFileSync(file("first-replies.json"), captured + "\n");
    assert.throws(() => command("score"), /different first replies/);
    writeFileSync(file("first-replies.json"), captured);
    const [owner, partner] = JSON.parse(command("score"));
    assert.deepEqual(
      [owner.correct, owner.passed, owner.missed, partner.correct, partner.passed, partner.missed],
      [7, false, ["A1"], 7, true, ["A2"]],
    );
    assert.throws(() => command("score"), /EEXIST/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
