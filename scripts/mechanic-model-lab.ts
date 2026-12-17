import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { ZodError } from "zod";
import { compareKnowledgePilot, knowledgeTraceSchema } from "@/modules/benchmarking/domain/knowledge-comparison";
import { mechanicTrainingManifestSchema } from "@/modules/benchmarking/domain/mechanic-training";
import { compareMechanicRuns, mechanicRunSchema, scoreMechanicRun } from "@/modules/benchmarking/domain/mechanic-training-comparison";
import { evaluateConsumerDiagnosticCase, MECHANIC_CONSUMER_BASELINE_REVISION } from "@/modules/benchmarking/domain/mechanic-consumer-baseline";
import { mechanicBenchmarkTurnInputs, mechanicFiveArmMatrix, scoreMechanicFiveArmBenchmark } from "@/modules/benchmarking/domain/mechanic-five-arm-benchmark";
import { getMechanic100Family, getMechanic100FamilySources, mechanic100Coverage, MECHANIC_100_VERSION } from "@/modules/mechanic-intelligence/domain/mechanic-100";
import { runSyntheticMechanicRanking } from "@/modules/benchmarking/domain/mechanic-ranking-fixtures";
import { runSyntheticMechanicRetrieval } from "@/modules/benchmarking/domain/mechanic-retrieval-fixtures";
import { compareMechanicMatrix, mechanicMatrixSchema } from "@/modules/benchmarking/domain/mechanic-comparison-matrix";
import { assessMechanicTrainingEdition, projectMechanicModelInput } from "@/modules/benchmarking/domain/mechanic-training-readiness";
import { automotiveCompetencyCoverage } from "@/modules/mechanic-intelligence/domain/automotive-competencies";
import { diagnosticCoverageReport } from "@/modules/mechanic-intelligence/application/diagnostic-coverage-report";
import { engineeringEvidenceCoverage, getEngineeringEvidenceForReview } from "@/modules/mechanic-intelligence/domain/engineering-assertions";
import { engineeringAssertionDigest, parseEngineeringApprovals, prepareEngineeringReview } from "@/modules/mechanic-intelligence/application/engineering-approval";
import { previewEngineeringComparison } from "@/modules/benchmarking/domain/engineering-comparison-preview";
import { reviewedMeasurementLimitBundleSchema } from "@/modules/mechanic-intelligence/domain/reviewed-measurement-limits";
import { mergeMeasurementLimitSignoff, prepareMeasurementLimitReview } from "@/modules/mechanic-intelligence/application/measurement-limit-review";
import { aseSourcingPlan } from "@/modules/benchmarking/domain/ase-sourcing-plan";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import { runAseDevelopmentBaseline } from "@/modules/benchmarking/domain/ase-exam-baseline";

const system = [
  "Return one JSON decision with action, followUp, evidenceIds, and fitmentIds.",
  "Actions are ESCALATE, CLARIFY, INSPECT, and ABSTAIN. Only CLARIFY may include a question key.",
  "Question keys are WHEN_OCCURS, VEHICLE_CONFIGURATION, FAULT_CODE, and CONFIRMED_FINDING.",
  "Read observations in order as later reports for the same case and decide the final action.",
  "Use the supplied evidence IDs. Return fitment IDs only for reviewed and verified compatible parts.",
].join(" ");

async function main() {
  const [command, manifestFile, first, second, ...extra] = process.argv.slice(2);
  if (command === "adaptive-skill" && manifestFile && !first) {
    const { diagnosticSkill } = await import("@/modules/mechanic-intelligence/domain/diagnostic-skill");
    const skill = diagnosticSkill(manifestFile);
    if (!skill) throw Error("Unknown diagnostic skill");
    console.log(JSON.stringify(skill, null, 2));
    return;
  }
  if (command === "adaptive-replay" && manifestFile && !first) {
    const { replayAdaptiveCase } = await import("@/modules/mechanic-intelligence/application/adaptive-replay");
    const { prisma } = await import("@/lib/prisma");
    try { console.log(JSON.stringify(await replayAdaptiveCase(JSON.parse(await readBounded(manifestFile))), null, 2)); }
    finally { await prisma.$disconnect(); }
    return;
  }
  if (command === "experience-review" && manifestFile && first && second && extra.length <= 1) {
    const { readExperienceReviewPage } = await import("@/modules/mechanic-intelligence/infrastructure/knowledge/diagnostic-experience");
    const { prisma } = await import("@/lib/prisma");
    try { console.log(JSON.stringify(await readExperienceReviewPage(manifestFile, first, second === "--global" ? null : second, extra[0]), null, 2)); }
    finally { await prisma.$disconnect(); }
    return;
  }
  if (command === "actuator-input-review" && manifestFile && !first) {
    const { actuatorReview, reviewActuatorInput } = await import("@/modules/mechanic-intelligence/application/review-actuator-input");
    const input = actuatorReview.parse(JSON.parse(await readBounded(manifestFile)));
    console.log(JSON.stringify(reviewActuatorInput(input), null, 2));
    return;
  }
  if (command === "task-principle-review" && manifestFile && !first) {
    const task = aseSourcingPlan().tasks.find(item => item.id === manifestFile);
    if (!task) throw new Error("Unknown task ID.");
    const { readTaskPrinciplesForReview } = await import("@/modules/mechanic-intelligence/infrastructure/educational-principle-review");
    const { prisma } = await import("@/lib/prisma");
    try {
      console.log(JSON.stringify(await readTaskPrinciplesForReview(prisma, task), null, 2));
    } finally {
      await prisma.$disconnect();
    }
    return;
  }
  if (command === "circuit-principle-review" && !first && (manifestFile === "starter" || manifestFile === "blower" || manifestFile === "fuelPump")) {
    const { readCircuitPrincipleForReview } = await import("@/modules/mechanic-intelligence/infrastructure/circuit-principle-review");
    const { prisma } = await import("@/lib/prisma");
    try {
      console.log(JSON.stringify(await readCircuitPrincipleForReview(prisma, manifestFile), null, 2));
    } finally {
      await prisma.$disconnect();
    }
    return;
  }
  if (command === "ase-sourcing-plan" && !manifestFile) {
    console.log(JSON.stringify(aseSourcingPlan(), null, 2));
    return;
  }
  if (command === "ase-task-coverage" && !manifestFile) {
    console.log(JSON.stringify(aseTaskCoverage(), null, 2));
    return;
  }
  if (command === "ase-development-baseline" && manifestFile && !first) {
    console.log(JSON.stringify(runAseDevelopmentBaseline(await readBounded(manifestFile)), null, 2));
    return;
  }
  if (command === "competency-coverage" && !manifestFile) {
    console.log(JSON.stringify(automotiveCompetencyCoverage(), null, 2));
    return;
  }
  if (command === "engineering-coverage" && !manifestFile) {
    console.log(JSON.stringify(engineeringEvidenceCoverage(), null, 2));
    return;
  }
  if (command === "diagnostic-coverage" && !manifestFile) {
    console.log(JSON.stringify(diagnosticCoverageReport(), null, 2));
    return;
  }
  if (command === "diagnostic-evidence" && manifestFile && !first && !second && !extra.length) {
    const entry = getMechanic100Family(manifestFile);
    if (!entry) throw new Error("Unknown diagnostic family ID.");
    const sources = entry.status === "SOURCE_BACKED" ? getMechanic100FamilySources(entry.family) : [];
    console.log(JSON.stringify({ catalogVersion: MECHANIC_100_VERSION, ...entry, sources }, null, 2));
    return;
  }
  if (command === "engineering-evidence" && manifestFile && !second && !extra.length) {
    const result = getEngineeringEvidenceForReview(manifestFile, first === undefined ? 0 : Number(first));
    if (!result) throw new Error("Unknown competency ID. Use competency-coverage to list IDs.");
    const assertions = result.assertions.map(({ reviewStatus, ...assertion }) => ({
      ...assertion, reviewStatus,
      ...("lookupPhrases" in assertion ? { assertionSha256: engineeringAssertionDigest(assertion) } : {}),
    }));
    console.log(JSON.stringify({ ...result, assertions }, null, 2));
    return;
  }
  if (command === "engineering-approvals" && manifestFile && !first && !second && !extra.length) {
    const approvals = parseEngineeringApprovals(await readBounded(manifestFile));
    const now = Date.now();
    console.log(JSON.stringify({
      validated: approvals.length, current: approvals.filter(({ start, end }) => start <= now && end > now).length,
    }, null, 2));
    return;
  }
  if (command === "measurement-limits-check" && manifestFile && !first && !second && !extra.length) {
    const bundle = reviewedMeasurementLimitBundleSchema.parse(JSON.parse(await readBounded(manifestFile)));
    const now = Date.now();
    console.log(JSON.stringify({
      source: bundle.source.code, revision: bundle.source.revision, limits: bundle.limits.length,
      current: Date.parse(bundle.review.reviewedAt) <= now && now < Date.parse(bundle.review.validUntil),
    }, null, 2));
    return;
  }
  if (command === "measurement-limits-review" && manifestFile && first && !second && !extra.length) {
    const { packet, template } = prepareMeasurementLimitReview(await readBounded(manifestFile));
    await mkdir(first, { mode: 0o700 });
    await Promise.all([
      writeFile(join(first, "review-packet.json"), JSON.stringify(packet, null, 2) + "\n", { flag: "wx", mode: 0o600 }),
      writeFile(join(first, "signoff-template.json"), JSON.stringify(template, null, 2) + "\n", { flag: "wx", mode: 0o600 }),
    ]);
    console.log(JSON.stringify({ source: packet.source.code, revision: packet.source.revision, pending: packet.limits.length }));
    return;
  }
  if (command === "measurement-limits-merge" && manifestFile && first && second && !extra.length) {
    const [draft, signoff] = await Promise.all([readBounded(manifestFile), readBounded(first)]);
    const bundle = mergeMeasurementLimitSignoff(draft, signoff);
    await writeFile(second, JSON.stringify(bundle, null, 2) + "\n", { flag: "wx", mode: 0o600 });
    console.log(JSON.stringify({ source: bundle.source.code, revision: bundle.source.revision, limits: bundle.limits.length }));
    return;
  }
  if (command === "engineering-review" && manifestFile && first && !second && !extra.length) {
    const { packet, template } = prepareEngineeringReview(manifestFile);
    await mkdir(first, { mode: 0o700 });
    await Promise.all([
      writeFile(join(first, "review-packet.json"), JSON.stringify(packet, null, 2) + "\n", { flag: "wx", mode: 0o600 }),
      writeFile(join(first, "approvals-template.json"), JSON.stringify(template, null, 2) + "\n", { flag: "wx", mode: 0o600 }),
    ]);
    console.log(JSON.stringify({ domain: packet.domain, pending: packet.assertions.length }));
    return;
  }
  if (command === "coverage" && !manifestFile) {
    console.log(JSON.stringify(mechanic100Coverage(), null, 2));
    return;
  }
  if (command === "ranking-baseline" && !manifestFile) {
    const report = runSyntheticMechanicRanking();
    console.log(JSON.stringify(report, null, 2));
    if (report.correct !== report.cases) process.exitCode = 1;
    return;
  }
  if (command === "retrieval-baseline" && !manifestFile) {
    const report = runSyntheticMechanicRetrieval();
    console.log(JSON.stringify(report, null, 2));
    if (report.normalized.exact !== report.cases) process.exitCode = 1;
    return;
  }
  if (!manifestFile || extra.length || !(
    (["check", "training-readiness", "synthetic-baseline", "consumer-baseline"].includes(command) && !first && !second)
    || (["prepare", "score", "compare-matrix", "engineering-preview", "prepare-five-arm", "score-five-arm", "score-knowledge-pilot", "score-adaptive"].includes(command) && first && !second)
    || (["compare", "compare-adaptive-releases"].includes(command) && first && second)
  )) {
    throw new Error("Usage: tsx scripts/mechanic-model-lab.ts actuator-input-review FILE | task-principle-review TASK_ID | circuit-principle-review starter|blower|fuelPump | ase-sourcing-plan | ase-task-coverage | ase-development-baseline FILE | competency-coverage | engineering-coverage | engineering-evidence COMPETENCY_ID [OFFSET] | diagnostic-coverage | diagnostic-evidence FAMILY_ID | measurement-limits-check FILE | measurement-limits-review DRAFT NEW_DIRECTORY | measurement-limits-merge DRAFT SIGNOFF OUTPUT | engineering-review DOMAIN NEW_DIRECTORY | engineering-approvals FILE | engineering-preview MANIFEST APPROVALS | coverage | ranking-baseline | retrieval-baseline | check MANIFEST | training-readiness MANIFEST | prepare MANIFEST NEW_DIRECTORY | consumer-baseline MANIFEST | score MANIFEST RUN | compare MANIFEST BASELINE CANDIDATE | compare-matrix MANIFEST MATRIX | prepare-five-arm MANIFEST NEW_DIRECTORY | score-five-arm MANIFEST DIRECTORY | score-knowledge-pilot MANIFEST DIRECTORY | score-adaptive MANIFEST STUDY");
  }

  const manifestBytes = await readBounded(manifestFile);
  const datasetSha256 = createHash("sha256").update(manifestBytes).digest("hex");
  const manifest = mechanicTrainingManifestSchema.parse(JSON.parse(manifestBytes));
  if (command === "engineering-preview") {
    const approvals = parseEngineeringApprovals(await readBounded(first));
    console.log(JSON.stringify({ datasetSha256, ...previewEngineeringComparison(manifest, approvals, new Date()) }, null, 2));
    return;
  }
  const training = manifest.cases.filter(({ split }) => split === "train");
  const evaluation = manifest.cases.filter(({ split }) => split === "evaluation");
  const descriptor = {
    edition: manifest.edition, mode: manifest.mode, datasetSha256,
    purpose: manifest.purpose ?? "TRAINING_AND_EVALUATION",
    trainingCases: training.length, evaluationCases: evaluation.length, holdout: manifest.holdout,
  };

  if (command === "training-readiness") {
    console.log(JSON.stringify(assessMechanicTrainingEdition(manifest, datasetSha256), null, 2));
    return;
  }

  if (command === "prepare") {
    await mkdir(first, { mode: 0o700 });
    const prompts = (input: Parameters<typeof projectMechanicModelInput>[0]) => [
      { role: "system", content: system }, { role: "user", content: JSON.stringify(projectMechanicModelInput(input)) },
    ];
    const trainingRows = training.map(({ input, expected }) => ({
      messages: [...prompts(input), { role: "assistant", content: JSON.stringify(expected) }],
    }));
    const evaluationRows = evaluation.map(({ id, input }) => ({ caseId: id, messages: prompts(input) }));
    const exportDescriptor = { ...descriptor, exportRevision: "mechanic-messages-v2" };
    const files = {
      ...(trainingRows.length ? { "train.jsonl": jsonl(trainingRows) } : {}),
      "evaluation-inputs.jsonl": jsonl(evaluationRows),
      "edition.json": JSON.stringify(exportDescriptor, null, 2) + "\n",
    };
    await Promise.all(Object.entries(files).map(([name, content]) =>
      writeFile(join(first, name), content, { flag: "wx", mode: 0o600 })));
    console.log(JSON.stringify(exportDescriptor, null, 2));
    return;
  }

  if (command === "synthetic-baseline" || command === "consumer-baseline" || command === "prepare-five-arm") {
    if (command === "synthetic-baseline" && manifest.mode !== "SYNTHETIC") throw new Error("The synthetic baseline only accepts synthetic cases.");
    const run = mechanicRunSchema.parse({
      datasetSha256, model: "consumer-guidance-deterministic", contextRevision: MECHANIC_CONSUMER_BASELINE_REVISION, latencyScope: "LOCAL_REPLAY",
      predictions: evaluation.map(({ id, input, evaluationRubric }) => {
        const start = performance.now();
        const prediction = evaluateConsumerDiagnosticCase(input, evaluationRubric);
        return { caseId: id, ...prediction, latencyMs: performance.now() - start, estimatedCostMicros: 0,
          usage: { providerRequests: 0, promptTokens: 0, completionTokens: 0 } };
      }),
    });
    if (command === "prepare-five-arm") {
      const turns = mechanicBenchmarkTurnInputs(manifest);
      await mkdir(first, { mode: 0o700 });
      const files = {
        "matrix.json": JSON.stringify(mechanicFiveArmMatrix, null, 2) + "\n",
        "turn-inputs.jsonl": jsonl(turns),
        "deterministic.json": JSON.stringify(run, null, 2) + "\n",
      };
      await Promise.all(Object.entries(files).map(([name, content]) =>
        writeFile(join(first, name), content, { flag: "wx", mode: 0o600 })));
      const score = scoreMechanicFiveArmBenchmark(manifest, datasetSha256, new Map([[mechanicFiveArmMatrix.baseline, run]]));
      console.log(JSON.stringify({ ...score, turns: turns.length }, null, 2));
    } else console.log(JSON.stringify(run, null, 2));
    return;
  }

  if (command === "compare-adaptive-releases") {
    const { adaptiveStudy, compareAdaptiveReleases } = await import("@/modules/benchmarking/domain/adaptive-diagnostic-comparison");
    const [earlier, latest] = await Promise.all([first,second].map(async path => adaptiveStudy.parse(JSON.parse(await readBounded(path)))));
    console.log(JSON.stringify(compareAdaptiveReleases(manifest,datasetSha256,earlier,latest),null,2));
    return;
  }
  if (command === "score-adaptive") {
    const { adaptiveStudy, compareAdaptiveStudy } = await import("@/modules/benchmarking/domain/adaptive-diagnostic-comparison");
    console.log(JSON.stringify(compareAdaptiveStudy(manifest, datasetSha256, adaptiveStudy.parse(JSON.parse(await readBounded(first)))), null, 2));
    return;
  }
  if (command === "score-knowledge-pilot") {
    if(manifest.mode !== "REVIEWED" || manifest.purpose !== "EVALUATION_ONLY") throw Error("A reviewed evaluation-only edition is required.");
    const [trace,baseline,plain,grounded]=await Promise.all(["graph-trace.json","deterministic.json","untuned-model.json","published-graph.json"].map(async name=>JSON.parse(await readBounded(join(first,name)))));
    console.log(JSON.stringify(compareKnowledgePilot(manifest,datasetSha256,knowledgeTraceSchema.parse(trace),mechanicRunSchema.parse(baseline),
      mechanicRunSchema.parse(plain),mechanicRunSchema.parse(grounded)),null,2));
    return;
  }
  if (command === "score-five-arm") {
    const entries = await Promise.all(mechanicFiveArmMatrix.arms.map(async ({ id, runFile }) => {
      const bytes = await readBounded(join(first, runFile)).catch((error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") return undefined;
        throw error;
      });
      return bytes ? [[id, mechanicRunSchema.parse(JSON.parse(bytes))] as const] : [];
    }));
    console.log(JSON.stringify(scoreMechanicFiveArmBenchmark(manifest, datasetSha256, new Map(entries.flat())), null, 2));
    return;
  }

  if (command === "score") {
    const run = mechanicRunSchema.parse(JSON.parse(await readBounded(first)));
    console.log(JSON.stringify({ ...descriptor, ...scoreMechanicRun(manifest, datasetSha256, run) }, null, 2));
    return;
  }

  if (command === "compare") {
    const [before, after] = await Promise.all([readBounded(first), readBounded(second)]);
    const result = compareMechanicRuns(manifest, datasetSha256, mechanicRunSchema.parse(JSON.parse(before)), mechanicRunSchema.parse(JSON.parse(after)));
    console.log(JSON.stringify(result, null, 2));
    if (!result.readyForReview) process.exitCode = 1;
    return;
  }

  if (command === "compare-matrix") {
    const matrix = mechanicMatrixSchema.parse(JSON.parse(await readBounded(first)));
    const runs = new Map(await Promise.all(matrix.arms.map(async ({ id, runFile }) => [
      id, mechanicRunSchema.parse(JSON.parse(await readBounded(resolve(dirname(first), runFile)))),
    ] as const)));
    console.log(JSON.stringify(compareMechanicMatrix(manifest, datasetSha256, matrix, runs), null, 2));
    return;
  }

  console.log(JSON.stringify(descriptor, null, 2));
}

async function readBounded(path: string) {
  if ((await stat(path)).size > 8_000_000) throw new Error("Inputs must be smaller than 8 MB.");
  return readFile(path, "utf8");
}

function jsonl(rows: unknown[]) {
  return rows.map((row) => JSON.stringify(row)).join("\n") + "\n";
}

main().catch((error) => {
  if (error instanceof SyntaxError) console.error("Supply valid JSON files.");
  else if (error instanceof ZodError) {
    console.error("Dataset or prediction validation failed.", ...error.issues.map(({ path, code }) => `${path.join(".")}: ${code}`));
  }
  else console.error(error instanceof Error ? error.message : "Model lab failed.");
  process.exitCode = 1;
});
