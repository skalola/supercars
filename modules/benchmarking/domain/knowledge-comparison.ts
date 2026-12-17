import { z } from "zod";
import { mechanicRunSchema, scoreMechanicRun } from "./mechanic-training-comparison";
import type { MechanicTrainingManifest } from "./mechanic-training";
import { MECHANIC_CONSUMER_BASELINE_REVISION } from "./mechanic-consumer-baseline";

const areas = [
  "ENGINEERING",
  "DIAGNOSIS",
  "MULTI_TURN",
  "IDENTIFICATION",
  "REPAIR_PLANNING",
  "FITMENT",
  "INTERCHANGE",
] as const;
// Reviewer assigns areas before execution. The runner records assertion revisions separately from the grading key.
export const knowledgeTraceSchema = z.strictObject({
  datasetSha256: z.string().regex(/^[a-f0-9]{64}$/),
  graphRevision: z.string().trim().min(1).max(120),
  cases: z
    .array(
      z.strictObject({
        caseId: z.string(),
        areas: z.array(z.enum(areas)).min(1),
        assertionIds: z.array(z.uuid()).max(64),
      }),
    )
    .max(2000),
});
type Run = z.infer<typeof mechanicRunSchema>;
export function compareKnowledgePilot(
  manifest: MechanicTrainingManifest,
  digest: string,
  traces: z.infer<typeof knowledgeTraceSchema>,
  baseline: Run,
  plain: Run,
  grounded: Run,
) {
  if (manifest.mode !== "REVIEWED" || manifest.purpose !== "EVALUATION_ONLY")
    throw Error("A reviewed evaluation-only edition is required.");
  if (
    traces.datasetSha256 !== digest ||
    baseline.contextRevision !== MECHANIC_CONSUMER_BASELINE_REVISION ||
    plain.contextRevision !== "untuned-no-retrieval-v1" ||
    grounded.contextRevision !== "published-graph-" + traces.graphRevision
  )
    throw Error("The comparison inputs do not match the pinned edition or declared execution arms.");
  if (
    plain.model !== grounded.model ||
    [plain, grounded].some(
      (run) =>
        run.latencyScope !== "END_TO_END" ||
        run.predictions.some((p) => p.estimatedCostMicros === null || !p.usage || !p.turnActions?.length) ||
        !run.predictions.some((p) => p.usage!.providerRequests > 0),
    )
  )
    throw Error("Both provider arms require the same model, real calls, turn traces, latency and cost.");
  const expected = manifest.cases.filter((c) => c.split === "evaluation");
  const byId = new Map(traces.cases.map((c) => [c.caseId, c]));
  if (
    byId.size !== expected.length ||
    byId.size !== traces.cases.length ||
    expected.some((c) => !byId.has(c.id)) ||
    !traces.cases.some((c) => c.assertionIds.length)
  )
    throw Error("Supply the complete held-out case list and the actual graph retrieval traces.");
  return [baseline, plain, grounded].map((run, i) => {
    const score = scoreMechanicRun(manifest, digest, run);
    return {
      arm: ["deterministic", "untuned", "published-graph"][i],
      model: run.model,
      ...score.summary,
      areas: areas.map((area) => {
        const cases = score.cases.filter((c) => byId.get(c.id)!.areas.includes(area));
        return {
          area,
          cases: cases.length,
          exact: cases.filter((c) => c.exact).length,
          withGraphEvidence: i === 2 ? cases.filter((c) => byId.get(c.id)!.assertionIds.length).length : 0,
        };
      }),
    };
  });
}
