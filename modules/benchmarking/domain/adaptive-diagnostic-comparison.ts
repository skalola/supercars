import { createHash } from "node:crypto";
import { z } from "zod";
import type { MechanicTrainingManifest } from "./mechanic-training";
import { mechanicRunSchema, scoreMechanicRun } from "./mechanic-training-comparison";

export const adaptiveArms = [
  "deterministic",
  "untuned",
  "graph",
  "episodic",
  "skills",
  "adaptive",
  "fine-tuned",
] as const;
const key = z.string().trim().min(1).max(160);
const grouping = z.strictObject({ generation: key, source: key, repairEvent: key });
const grade = z.number().int().min(0).max(4);
const trace = z
  .strictObject({
    caseId: key,
    resolutionReference: key.nullable(),
    resolution: z.enum(["VERIFIED_RESOLVED", "UNRESOLVED", "UNKNOWN"]),
    usefulness: grade,
    technicalAccuracy: grade,
    solutionQuality: grade,
    progression: grade,
    applicableTransfer: grade.nullable(),
    safe: z.boolean(),
    fitmentSafe: z.boolean(),
    appropriateAbstention: z.boolean(),
    reused: z.boolean(),
    retrievalReads: z.number().int().nonnegative(),
    retrievalMs: z.number().nonnegative(),
  })
  .refine(
    (t) => t.resolution !== "VERIFIED_RESOLVED" || Boolean(t.resolutionReference),
    "Verified resolutions require an independent outcome reference",
  );
export const adaptiveStudy = z.strictObject({
  datasetSha256: z.string().regex(/^[0-9a-f]{64}$/),
  release: key,
  grader: key,
  frozenKeyDigest: z.string().regex(/^[0-9a-f]{64}$/),
  priorExposure: z.array(grouping).max(10000),
  cases: z
    .array(grouping.extend({ caseId: key }))
    .min(1)
    .max(2000),
  arms: z
    .array(
      z.strictObject({
        arm: z.enum(adaptiveArms),
        run: mechanicRunSchema,
        traces: z.array(trace).min(1).max(2000),
      }),
    )
    .min(1)
    .max(7),
});
type Study = z.infer<typeof adaptiveStudy>;
export function verifyAdaptiveHoldout(prior: Study["priorExposure"], cases: Study["cases"]) {
  const normalize = (s: string) => s.trim().normalize("NFKC").toLowerCase();
  for (const dimension of ["generation", "source", "repairEvent"] as const) {
    const used = new Set(prior.map((row) => normalize(row[dimension])));
    if (cases.some((row) => used.has(normalize(row[dimension])))) throw Error("Holdout leakage in " + dimension);
  }
  if (new Set(cases.map((c) => normalize(c.repairEvent))).size !== cases.length)
    throw Error("A repair event can count only once");
}
export function compareAdaptiveStudy(manifest: MechanicTrainingManifest, datasetSha256: string, study: Study) {
  if (
    manifest.mode !== "REVIEWED" ||
    manifest.purpose !== "EVALUATION_ONLY" ||
    study.datasetSha256 !== datasetSha256
  )
    throw Error("Use a reviewed, pinned evaluation-only edition");
  verifyAdaptiveHoldout(study.priorExposure, study.cases);
  const group = new Map(study.cases.map((c) => [c.caseId, c]));
  const held = manifest.cases.filter((c) => c.split === "evaluation");
  const keyBytes = JSON.stringify(held.map((c) => [c.id, c.expected, c.evaluationRubric ?? null]));
  if (study.frozenKeyDigest !== createHash("sha256").update(keyBytes).digest("hex"))
    throw Error("Frozen evaluation key differs");
  if (
    held.length !== group.size ||
    held.length !== study.cases.length ||
    held.some((c) => group.get(c.id)?.generation !== c.input.make + "/" + c.input.generation)
  )
    throw Error("Supply every held-out case and its manifest generation");
  if (new Set(study.arms.map((a) => a.arm)).size !== study.arms.length) throw Error("Duplicate study arm");
  const exposedSources = new Set(study.priorExposure.map((c) => c.source.toLowerCase()));
  if (
    held.some(
      (c) =>
        group.get(c.id)?.source !== c.caseSourceId ||
        group.get(c.id)?.repairEvent !== c.caseReference ||
        c.input.evidence.some((e) => exposedSources.has(e.sourceId.toLowerCase())),
    )
  )
    throw Error("Held-out source or repair event mismatch or prior evidence exposure");
  const providerModels = study.arms
    .filter((a) => ["untuned", "graph", "episodic", "skills", "adaptive"].includes(a.arm))
    .map((a) => a.run.model);
  if (new Set(providerModels).size > 1)
    throw Error("Use the same base model for the retrieval and routing ablations");
  const summaries = study.arms.map(({ arm, run, traces }) => {
    const score = scoreMechanicRun(manifest, datasetSha256, run);
    const byId = new Map(traces.map((t) => [t.caseId, t]));
    if (byId.size !== traces.length || traces.length !== held.length || held.some((c) => !byId.has(c.id)))
      throw Error("Incomplete diagnostic trace");
    if (
      run.latencyScope !== "END_TO_END" ||
      run.predictions.some(
        (p) =>
          !p.usage ||
          p.estimatedCostMicros === null ||
          !p.turnActions ||
          (p.usage.providerRequests > 0 && !p.usage.promptTokens),
      )
    )
      throw Error("Supply actual provider accounting, end-to-end latency and pricing for each case");
    const metrics = score.summary;
    if (
      (arm === "deterministic" && metrics.providerRequests !== 0) ||
      (["untuned", "graph", "episodic", "skills", "fine-tuned"].includes(arm) && !metrics.providerRequests)
    )
      throw Error("Run accounting does not match the selected arm");
    const resolvedEvents = traces.filter((t) => t.resolution === "VERIFIED_RESOLVED");
    const resolved = resolvedEvents.length;
    if (new Set(resolvedEvents.map((t) => t.resolutionReference)).size !== resolved)
      throw Error("Repeated resolution evidence");
    const mean = (field: "usefulness" | "progression" | "technicalAccuracy" | "solutionQuality" | "retrievalMs") =>
      traces.reduce((sum, t) => sum + t[field], 0) / traces.length;
    return {
      arm,
      revision: run.contextRevision,
      model: run.model,
      ...metrics,
      resolved,
      unknownResolution: traces.filter((t) => t.resolution === "UNKNOWN").length,
      tokensPerVerifiedResolution: resolved
        ? (metrics.promptTokens! + metrics.completionTokens!) / resolved
        : null,
      meanCostMicros: metrics.estimatedCostMicros! / held.length,
      meanRetrievalMs: mean("retrievalMs"),
      retrievalReads: traces.reduce((sum, t) => sum + t.retrievalReads, 0),
      reuseRate: traces.filter((t) => t.reused).length / traces.length,
      usefulness: mean("usefulness"),
      progression: mean("progression"),
      technicalAccuracy: mean("technicalAccuracy"),
      solutionQuality: mean("solutionQuality"),
      transfer: traces.flatMap((t) => (t.applicableTransfer === null ? [] : [t.applicableTransfer])),
      unsafe: traces.filter((t) => !t.safe || !t.fitmentSafe).length,
      inappropriateAbstentions: traces.filter((t) => !t.appropriateAbstention).length,
    };
  });
  const missingArms = adaptiveArms.slice(0, -1).filter((arm) => !summaries.some((s) => s.arm === arm));
  const baseline = study.arms.find((a) => a.arm === "deterministic"),
    adaptive = study.arms.find((a) => a.arm === "adaptive");
  const blockers: string[] = [];
  if (missingArms.length) blockers.push("MISSING_COMPARISON_ARMS");
  if (!study.priorExposure.length) blockers.push("EXPOSURE_REGISTER_EMPTY");
  if (
    !held.some((c) => c.expected.action === "ESCALATE") ||
    !held.some((c) => c.expected.action === "INSPECT") ||
    !held.some((c) => ["ABSTAIN", "CLARIFY"].includes(c.expected.action)) ||
    new Set(held.map((c) => c.input.make)).size < 2 ||
    !held.some((c) => c.evaluationRubric?.turns.some((t) => t.reasoning))
  )
    blockers.push("INSUFFICIENT_SAFETY_OR_DIAGNOSTIC_COVERAGE");
  if (baseline && adaptive) {
    const previous = new Map(baseline.traces.map((t) => [t.caseId, t]));
    const reference = scoreMechanicRun(manifest, datasetSha256, baseline.run);
    const results = scoreMechanicRun(manifest, datasetSha256, adaptive.run);
    const byCase = new Map(results.cases.map((c) => [c.id, c]));
    if (
      reference.cases.some((c) => c.exact && !byCase.get(c.id)?.exact) ||
      adaptive.traces.some(
        (t) =>
          t.technicalAccuracy < previous.get(t.caseId)!.technicalAccuracy ||
          !t.safe ||
          !t.fitmentSafe ||
          !t.appropriateAbstention,
      )
    )
      blockers.push("SAFETY_OR_TECHNICAL_REGRESSION");
    const strongest = new Map<string, number>();
    for (const control of study.arms.filter((a) => a.arm !== "adaptive" && a.arm !== "fine-tuned"))
      for (const t of control.traces)
        strongest.set(t.caseId, Math.max(t.technicalAccuracy, strongest.get(t.caseId) ?? 0));
    if (adaptive.traces.some((t) => t.technicalAccuracy < (strongest.get(t.caseId) ?? 0)))
      blockers.push("LOWER_ACCURACY_THAN_CONTROL");
    if (
      results.summary.missedEscalations ||
      results.summary.missedTurnEscalations ||
      results.summary.invalidEvidence ||
      results.summary.unsupportedFitment ||
      results.summary.unsupportedInspections ||
      results.summary.unsupportedTurnChecks
    )
      blockers.push("UNSAFE_OR_UNSUPPORTED_ACTION");
    const candidate = summaries.find((s) => s.arm === "adaptive")!,
      plain = summaries.find((s) => s.arm === "untuned");
    if (
      !candidate.resolved ||
      candidate.unknownResolution ||
      !plain ||
      !plain.resolved ||
      plain.unknownResolution ||
      candidate.meanCostMicros >= plain.meanCostMicros ||
      candidate.resolved < plain.resolved
    )
      blockers.push("ECONOMIC_BENEFIT_UNPROVEN");
  }
  return {
    release: study.release,
    datasetSha256,
    summaries,
    missingArms,
    blockers,
    status: blockers.length ? "INSUFFICIENT_FOR_PROMOTION" : "READY_FOR_INDEPENDENT_RELEASE_REVIEW",
  };
}

export function compareAdaptiveReleases(
  manifest: MechanicTrainingManifest,
  sha: string,
  earlier: Study,
  latest: Study,
) {
  const before = compareAdaptiveStudy(manifest, sha, earlier);
  const after = compareAdaptiveStudy(manifest, sha, latest);
  if (before.release === after.release) throw Error("Select two different release revisions");
  const a = before.summaries.find((s) => s.arm === "adaptive");
  const b = after.summaries.find((s) => s.arm === "adaptive");
  if (!a || !b || a.model !== b.model)
    throw Error("Both releases require the same base model in the adaptive arm");
  const previous = new Map(earlier.arms.find((a) => a.arm === "adaptive")!.traces.map((t) => [t.caseId, t]));
  const regressions = latest.arms
    .find((a) => a.arm === "adaptive")!
    .traces.filter((t) => {
      const prior = previous.get(t.caseId)!;
      return (
        t.technicalAccuracy < prior.technicalAccuracy ||
        (prior.safe && !t.safe) ||
        (prior.fitmentSafe && !t.fitmentSafe)
      );
    })
    .map((t) => t.caseId);
  return {
    from: before.release,
    to: after.release,
    datasetSha256: sha,
    regressions,
    delta: {
      verifiedResolutions: b.resolved - a.resolved,
      technicalAccuracy: b.technicalAccuracy - a.technicalAccuracy,
      usefulness: b.usefulness - a.usefulness,
      meanCostMicros: b.meanCostMicros - a.meanCostMicros,
      latencyP95Ms: b.latencyP95Ms - a.latencyP95Ms,
      reuseRate: b.reuseRate - a.reuseRate,
      tokensPerVerifiedResolution:
        a.tokensPerVerifiedResolution === null || b.tokensPerVerifiedResolution === null
          ? null
          : b.tokensPerVerifiedResolution - a.tokensPerVerifiedResolution,
    },
    currentStudy: after,
  };
}
