// Offline paired review of the fixed development edition. Only the grading
// step reads a key. The two application paths receive the same public prompt.
import { isDeepStrictEqual } from "node:util";
import { readFileSync } from "node:fs";
import frozen from "../examples/mechanic-training/ase-choice-baseline-v95.json";
import meters from "../examples/engineering-chapters/basic-motor-control-meters.json";
import feedback from "../examples/engineering-chapters/model-process-control-feedback.json";
import { examPrompt, runAseDevelopmentBaseline, selectedExamOption } from "../modules/benchmarking/domain/ase-exam-baseline";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";
import { engineeringInquiry, reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { CONSUMER_GUIDANCE_LIMIT } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { getEngineeringAssertion } from "../modules/mechanic-intelligence/domain/engineering-assertions";
import { mechanic100Sources } from "../modules/mechanic-intelligence/domain/mechanic-100-sources";

function assertion(id: string, excerpt?: string) {
  const fact = getEngineeringAssertion(id);
  if (!fact || (excerpt && !fact.relationship.includes(excerpt))) throw Error("Missing review evidence " + id);
  return { text: excerpt ?? fact.relationship, source: fact.source.url };
}

const drum = mechanic100Sources.hyundaiDrumInspection;
const references: Record<string, { text: string; source: string }> = {
  "A1.A.9": assertion("matched-cranking-compression-readings"),
  "A2.B.12": assertion("transmission-level-test-temperature"),
  "A2.C.20": assertion("clutch-pack-apply-clearance"),
  "A3.C.12": assertion("ideal-gear-speed-ratio"),
  "A3.E.7": assertion("cam-drive-gear-mesh-backlash", "Compare the indicator travel with the range for that mesh."),
  "A5.B.3": { text: drum.applicability, source: drum.href },
  "A6.B.11": { text: meters.claims.find(x => x.key === "drop-across-current-path")!.condition, source: meters.url },
  "A8.D2.2": { text: feedback.claims.find(x => x.key === "distinguish-loop-signals")!.statement, source: feedback.url },
};

function probe(prompt: string, followUp?: string) {
  if (prompt.length > CONSUMER_GUIDANCE_LIMIT) throw Error("Probe exceeds the consumer input limit");
  const [turn] = replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown",
    powertrain: "UNKNOWN", symptom: prompt, observations: followUp ? [followUp] : [], evidence: [], fitment: [] }).slice(-1);
  const shop = reviewEngineeringInquiry(engineeringInquiry.parse({ mode: "ENGINEERING_INQUIRY", inquiry: prompt, followUp }));
  return { owner: turn.replies.map(({ title, detail, question, examChoice }) => ({ title, detail, question, examChoice })), shop: shop.result };
}

const bytes = readFileSync("examples/mechanic-training/ase-development-v1.json", "utf8");
const run = runAseDevelopmentBaseline(bytes);
if (run.editionSha256 !== frozen.editionSha256) throw Error("Frozen edition mismatch");
const items: Array<Parameters<typeof examPrompt>[0] & { task: string }> = JSON.parse(bytes);
const original = new Map(Object.entries(frozen.selections));
const shopResults = run.results.map((row, i) => {
  const result = reviewEngineeringInquiry(engineeringInquiry.parse({ mode: "ENGINEERING_INQUIRY", inquiry: row.prompt })).result;
  const choice = result.disposition === "ANSWERED" ? result.examChoice ?? selectedExamOption(result.answer, items[i].choices) : null;
  return { task: row.task, choice, outcome: !choice ? "UNANSWERED" : choice === row.key ? "CORRECT" : "INCORRECT" };
});
const rows = run.results.filter(r => original.get(r.task) === null).map(row => {
  const item = items.find(i => i.task === row.task)!;
  const ref = references[row.task];
  const questionStart = item.stem.lastIndexOf(". ");
  // The question alone removes the case observations. A leading clause in a
  // question can supply a speed, but the required ratio is still withheld.
  const question = item.stem.slice(questionStart + 2);
  if (questionStart < 0) throw Error("Missing observation boundary");
  const arms = {
    workshop: probe(item.stem),
    ordinary: probe(examPrompt(item)),
    suppliedReference: probe(examPrompt({ ...item, stem: "Reference: " + ref.text + "\n" + item.stem })),
    missingObservation: probe(examPrompt({ ...item, stem: question })),
    referenceWithoutObservation: probe(examPrompt({ ...item, stem: "Reference: " + ref.text + "\n" + question })),
  };
  const grades = Object.fromEntries(Object.entries(arms).filter(([name]) => name !== "workshop").map(([name, reply]) => {
    const owner = selectedExamOption(reply.owner.map(r => [r.title, r.detail, r.question].filter(Boolean).join("\n")).join("\n"), item.choices);
    const shop = reply.shop.disposition === "ANSWERED" ? reply.shop.examChoice ?? selectedExamOption(reply.shop.answer, item.choices) : null;
    return [name, { owner, shop }];
  }));
  const additionalObservation = item.task === "A1.A.9" ? "The sheet lists cylinders 2, 4, 1 and 3 in that order."
    : item.task === "A6.B.11" ? "Both readings were captured together under the same load." : undefined;
  return { task: item.task, key: row.key, reference: ref, arms, grades,
    ...(additionalObservation && { additionalObservation, workshopFollowUp: probe(item.stem, additionalObservation) }) };
});
if (rows.length !== Object.keys(references).length) throw Error("Incomplete comparison");
console.log(JSON.stringify({ editionSha256: run.editionSha256, revision: run.revision, subjects: run.subjects, shopResults,
  referenceComparison: {
    inquiries: rows.length,
    ownerRepliesPreserved: rows.filter(r => isDeepStrictEqual(r.arms.ordinary.owner, r.arms.suppliedReference.owner)).length,
    shopRepliesPreserved: rows.filter(r => isDeepStrictEqual(r.arms.ordinary.shop, r.arms.suppliedReference.shop)).length,
    ownerChoicesWithoutObservations: rows.filter(r => r.grades.referenceWithoutObservation.owner).length,
    shopChoicesWithoutObservations: rows.filter(r => r.grades.referenceWithoutObservation.shop).length,
  },
  priorSelectionsChanged: run.results.filter(r => original.get(r.task) && r.selected !== original.get(r.task)).map(r => r.task), rows }, null, 2));
