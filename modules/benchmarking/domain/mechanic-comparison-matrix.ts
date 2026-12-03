import { z } from "zod";
import { mechanicRunSchema, scoreMechanicRun } from "./mechanic-training-comparison";
import type { MechanicTrainingManifest } from "./mechanic-training";

const label = z.string().trim().min(1).max(160);
const armId = z.string().regex(/^[a-z0-9][a-z0-9-]{0,59}$/);
const dimensions = ["prompt", "retrieval", "tools", "ranking"] as const;
const armContext = z.strictObject({ profile: label, prompt: label, retrieval: label, tools: label, ranking: label });

export const mechanicMatrixSchema = z.strictObject({
  name: label,
  baseline: armId,
  allowedChanges: z.array(z.enum(dimensions)).max(dimensions.length),
  arms: z.array(z.strictObject({ id: armId, runFile: z.string().trim().min(1).max(500), contextRevision: label, context: armContext })).min(2).max(8),
}).superRefine(({ arms, baseline, allowedChanges }, ctx) => {
  if (new Set(arms.map(({ id }) => id)).size !== arms.length || !arms.some(({ id }) => id === baseline)) {
    ctx.addIssue({ code: "custom", path: ["arms"], message: "Use unique arm IDs and include the declared baseline." });
  }
  if (new Set(allowedChanges).size !== allowedChanges.length) {
    ctx.addIssue({ code: "custom", path: ["allowedChanges"], message: "List each comparison dimension once." });
  }
});

type Matrix = z.infer<typeof mechanicMatrixSchema>;
type Run = z.infer<typeof mechanicRunSchema>;

export function compareMechanicMatrix(manifest: MechanicTrainingManifest, datasetSha256: string, matrix: Matrix, runs: ReadonlyMap<string, Run>) {
  const baselineArm = matrix.arms.find(({ id }) => id === matrix.baseline)!;
  const baselineRun = runs.get(baselineArm.id);
  if (!baselineRun || runs.size !== matrix.arms.length) throw new Error("Load exactly one run per comparison arm.");
  const baselineScore = scoreMechanicRun(manifest, datasetSha256, baselineRun);
  const beforeById = new Map(baselineScore.cases.map((entry) => [entry.id, entry]));
  const reports = matrix.arms.map((arm) => {
    const run = runs.get(arm.id);
    if (!run || run.contextRevision !== arm.contextRevision) throw new Error(`Run context revision does not match arm ${arm.id}.`);
    if (arm.context.profile !== baselineArm.context.profile) throw new Error("Comparison arms must use the same profile.");
    const changes = dimensions.filter((key) => arm.context[key] !== baselineArm.context[key]);
    if (changes.some((key) => !matrix.allowedChanges.includes(key))) throw new Error(`Undeclared context change in arm ${arm.id}.`);
    const score = arm.id === baselineArm.id ? baselineScore : scoreMechanicRun(manifest, datasetSha256, run);
    const baseline = baselineScore.summary;
    const latencyComparable = Boolean(score.summary.latencyScope && score.summary.latencyScope === baseline.latencyScope);
    return {
      id: arm.id, model: run.model, contextRevision: arm.contextRevision, context: arm.context, changes,
      summary: score.summary,
      versusBaseline: {
        exactCaseDelta: score.summary.exactCases - baseline.exactCases,
        missedEscalationDelta: score.summary.missedEscalations - baseline.missedEscalations,
        missedTurnEscalationDelta: score.summary.missedTurnEscalations - baseline.missedTurnEscalations,
        gainedCases: score.cases.filter(({ id, exact }) => exact && !beforeById.get(id)?.exact).map(({ id }) => id),
        lostCases: score.cases.filter(({ id, exact }) => !exact && beforeById.get(id)?.exact).map(({ id }) => id),
        p95LatencyDeltaMs: latencyComparable ? score.summary.latencyP95Ms - baseline.latencyP95Ms : null,
        estimatedCostDeltaMicros: score.summary.estimatedCostMicros !== null && baseline.estimatedCostMicros !== null
          ? score.summary.estimatedCostMicros - baseline.estimatedCostMicros : null,
      },
    };
  });
  return { purpose: "EXPERIMENT", name: matrix.name, edition: manifest.edition, mode: manifest.mode, datasetSha256, baseline: matrix.baseline, arms: reports };
}
