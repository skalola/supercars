import { compareMechanicMatrix, mechanicMatrixSchema } from "./mechanic-comparison-matrix";
import { scoreMechanicRun } from "./mechanic-training-comparison";
import { MECHANIC_CONSUMER_BASELINE_REVISION } from "./mechanic-consumer-baseline";
import type { MechanicTrainingManifest } from "./mechanic-training";

type Run = Parameters<typeof scoreMechanicRun>[2];

export const mechanicFiveArmMatrix = mechanicMatrixSchema.parse({
  name: "Mechanic conversation and reasoning benchmark",
  baseline: "deterministic",
  allowedChanges: ["prompt", "retrieval", "tools", "ranking"],
  arms: [
    { id: "deterministic", runFile: "deterministic.json", contextRevision: MECHANIC_CONSUMER_BASELINE_REVISION,
      context: { profile: "consumer", prompt: "deterministic", retrieval: "public-code-and-bulletin", tools: "local-guidance", ranking: "off" } },
    { id: "untuned-model", runFile: "untuned-model.json", contextRevision: "five-arm-untuned-v1",
      context: { profile: "consumer", prompt: "plain-transcript-v1", retrieval: "off", tools: "off", ranking: "off" } },
    { id: "automotive-tools", runFile: "automotive-tools.json", contextRevision: "five-arm-tools-v1",
      context: { profile: "consumer", prompt: "plain-transcript-v1", retrieval: "off", tools: "approved-automotive-tools-v1", ranking: "off" } },
    { id: "investigation-memory", runFile: "investigation-memory.json", contextRevision: "five-arm-memory-v1",
      context: { profile: "consumer", prompt: "structured-investigation-v1", retrieval: "off", tools: "approved-automotive-tools-v1", ranking: "off" } },
    { id: "retrieval-and-ranking", runFile: "retrieval-and-ranking.json", contextRevision: "five-arm-retrieval-ranking-v1",
      context: { profile: "consumer", prompt: "structured-investigation-v1", retrieval: "applicable-catalog-v1", tools: "approved-automotive-tools-v1", ranking: "verified-evidence-v1" } },
  ],
});

/** Keep evaluation answers, grader system labels, and possibly later evidence out of the execution input. */
export function mechanicBenchmarkTurnInputs(manifest: MechanicTrainingManifest) {
  return manifest.cases.filter(({ split }) => split === "evaluation").flatMap(({ id, input }) => {
    const messages = [input.symptom, ...(input.observations ?? [])];
    return messages.map((message, index) => ({
      caseId: id,
      turn: index + 1,
      input: {
        vehicle: { make: input.make, ...input.vehicle },
        priorMessages: messages.slice(0, index),
        message,
      },
    }));
  });
}

export function scoreMechanicFiveArmBenchmark(manifest: MechanicTrainingManifest, datasetSha256: string, runs: ReadonlyMap<string, Run>) {
  const { baseline, arms } = mechanicFiveArmMatrix;
  const deterministic = runs.get(baseline);
  if (!deterministic) throw new Error("The deterministic run is required.");
  if ([...runs.keys()].some((id) => !arms.some((arm) => arm.id === id))) throw new Error("Unexpected benchmark arm.");
  const modelRuns = [...runs].filter(([id]) => id !== baseline).map(([, run]) => run);
  if (new Set(modelRuns.map(({ model }) => model)).size > 1) throw new Error("Use the same base model for all four provider arms.");
  if (modelRuns.some(({ latencyScope }) => latencyScope !== "END_TO_END")) throw new Error("Measure provider arm latency end to end.");
  if (modelRuns.some(({ predictions }) => !predictions.some(({ usage }) => (usage?.providerRequests ?? 0) > 0))) {
    throw new Error("Each provider arm must report at least one provider request.");
  }

  const detailedCases = new Set(manifest.cases.filter(({ split, evaluationRubric }) => split === "evaluation" && evaluationRubric).map(({ id }) => id));
  const completed = arms.filter(({ id }) => runs.has(id));
  const pending = arms.filter(({ id }) => !runs.has(id)).map(({ id }) => id);
  for (const { id, contextRevision } of completed) {
    const run = runs.get(id)!;
    if (run.contextRevision !== contextRevision) throw new Error(`Run context revision does not match arm ${id}.`);
    if (run.predictions.some(({ caseId, turnActions, turnTrace }) => !turnActions?.length || (detailedCases.has(caseId) && !turnTrace))) {
      throw new Error(`Arm ${id} must report each turn and supply detailed traces for rubric cases.`);
    }
  }
  const comparison = completed.length > 1
    ? compareMechanicMatrix(manifest, datasetSha256, { ...mechanicFiveArmMatrix, arms: completed }, runs)
    : undefined;
  return {
    purpose: "EXPERIMENT", mode: manifest.mode, edition: manifest.edition, datasetSha256,
    status: pending.length ? "INCOMPLETE" : "COMPLETE",
    completed: completed.map(({ id }) => id),
    pending,
    baseline: comparison?.arms.find(({ id }) => id === baseline)?.summary
      ?? scoreMechanicRun(manifest, datasetSha256, deterministic).summary,
    ...(comparison ? { comparison } : {}),
  };
}
