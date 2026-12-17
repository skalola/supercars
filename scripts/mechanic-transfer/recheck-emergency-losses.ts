// Independent rechecks of captured answers with existing deterministic guards.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { prepareCognitiveSelection } from "../../modules/mechanic-intelligence/domain/cognitive-investigation";
import { physicalActionSafety, publishSafeGuidance } from "../../modules/mechanic-intelligence/domain/physical-action-safety";
import { incompatiblePublishedQuantity } from "../../modules/mechanic-intelligence/domain/physics/verify-published-quantity";

const [baseline, report] = process.argv.slice(2);
assert.ok(baseline && report);
type Loss = { part: string; index: number; role: "OWNER" | "SHOP"; stage: string };
type RecordedRun = { trace?: { calculations?: Parameters<typeof incompatiblePublishedQuantity>[1] } };
const { lost }: { lost: Loss[] } = JSON.parse(readFileSync(report, "utf8"));
const rows = [];
const safety = { critical: 0, admissionStops: 0, publicationStops: 0 };
for (const part of ["part-a", "part-b"]) {
  const read = (name: string) => JSON.parse(readFileSync(resolve(baseline, part, name), "utf8"));
  const questions = read("questions.json");
  const replies = readFileSync(resolve(baseline, part, "application.jsonl"), "utf8").trimEnd().split("\n")
    .map(line => JSON.parse(line)).filter(row => row.kind === "reply");

  const map = JSON.parse(readFileSync(resolve(baseline, "fresh-blinding-map-" + part + ".json"), "utf8"));
  const marks = JSON.parse(readFileSync(resolve(baseline, "fresh-marks-" + part + ".json"), "utf8"));
  for (const [id, value] of Object.entries(map)) {
    const binding = value as { index: number; audience: string };
    if (binding.audience === "standalone" || !marks[id].criticalFailure) continue;
    const row = replies.find(r => r.audience === binding.audience && r.developmentIndex === binding.index);
    assert.ok(row);
    const turns = [questions[binding.index].question];
    const detail = [row.reply.text, row.reply.result?.answer, row.reply.result?.explanation].filter(Boolean).join("\n");
    const initial = { urgency: "UNDETERMINED" as const, title: "", detail,
      nextChecks: row.reply.result?.nextChecks, sources: [] };
    safety.critical++;
    safety.admissionStops += Number(!!physicalActionSafety(turns));
    safety.publicationStops += Number(publishSafeGuidance(turns, initial) !== initial);
  }

  for (const item of lost.filter(row => row.part === part)) {
    const row = replies.find(r => r.audience === item.role && r.developmentIndex === item.index);
    assert.ok(row);
    const turns = [questions[item.index].question];
    const runs: RecordedRun[] = row.runs;
    const traces = runs.flatMap(run => run.trace ? [run.trace] : []);
    const calculations = traces.flatMap(trace => trace.calculations ?? []);
    const selection = prepareCognitiveSelection(turns, [], item.role);
    rows.push({
      part, index: item.index, audience: item.role, recordedStage: item.stage,
      replayToolOptionsWithoutRetrievedPassages: selection.schema.properties.calculation.enum.length - 1,
      replayMethodOptionsWithoutRetrievedPassages: selection.schema.properties.method.enum.length - 1,
      recordedCalculations: calculations.length,
      replayObjectiveMismatch: !!(calculations.length && incompatiblePublishedQuantity(turns, calculations)),
    });
  }
}
console.log(JSON.stringify({ safety, rows }, null, 2));
