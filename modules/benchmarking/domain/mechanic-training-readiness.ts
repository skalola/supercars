import type { MechanicTrainingManifest } from "./mechanic-training";

type Case = MechanicTrainingManifest["cases"][number];

function coverage(cases: readonly Case[]) {
  const counts = (values: readonly string[]) => {
    const result = new Map<string, number>();
    for (const value of values) result.set(value, (result.get(value) ?? 0) + 1);
    return Object.fromEntries([...result].sort(([a], [b]) => a.localeCompare(b)));
  };
  return {
    cases: cases.length,
    makes: counts(cases.map(({ input }) => input.make)),
    systems: counts(cases.map(({ input }) => input.system)),
    powertrains: counts(cases.map(({ input }) => input.powertrain)),
    actions: counts(cases.map(({ expected }) => expected.action)),
    multiTurnCases: cases.filter(({ input }) => input.observations?.length).length,
    detailedCases: cases.filter(({ evaluationRubric }) => evaluationRubric).length,
    reasoningCases: cases.filter(({ evaluationRubric }) => evaluationRubric?.turns.some(({ reasoning }) => reasoning)).length,
  };
}

function narrationKey({ input }: Case) {
  return JSON.stringify([input.symptom, ...(input.observations ?? [])].map((text) =>
    text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()));
}

export function assessMechanicTrainingEdition(manifest: MechanicTrainingManifest, datasetSha256: string) {
  const training = manifest.cases.filter(({ split }) => split === "train");
  const evaluation = manifest.cases.filter(({ split }) => split === "evaluation");
  const trainingNarrations = new Map<string, string[]>();
  for (const item of training) {
    const key = narrationKey(item);
    const ids = trainingNarrations.get(key);
    if (ids) ids.push(item.id);
    else trainingNarrations.set(key, [item.id]);
  }
  const crossSplitWording = evaluation.flatMap((item) => {
    const trainingCaseIds = trainingNarrations.get(narrationKey(item));
    return trainingCaseIds ? [{ evaluationCaseId: item.id, trainingCaseIds }] : [];
  });
  const reviewItems: string[] = [];
  if (manifest.mode === "SYNTHETIC") reviewItems.push("SYNTHETIC_ONLY");
  if (crossSplitWording.length) reviewItems.push("REVIEW_IDENTICAL_CROSS_SPLIT_WORDING");
  if (!evaluation.some(({ expected }) => expected.action === "ESCALATE")) reviewItems.push("NO_HELD_OUT_ESCALATION");
  if (!evaluation.some(({ input }) => input.observations?.length)) reviewItems.push("NO_HELD_OUT_MULTI_TURN_CASES");
  if (!evaluation.some(({ evaluationRubric }) => evaluationRubric?.turns.some(({ reasoning }) => reasoning))) reviewItems.push("NO_HELD_OUT_REASONING_RUBRIC");
  const purpose = manifest.purpose ?? "TRAINING_AND_EVALUATION";
  const status = manifest.mode === "SYNTHETIC" ? "FIXTURE_ONLY"
    : purpose === "EVALUATION_ONLY" ? "EVALUATION_ONLY" : "REVIEW_REQUIRED";
  return {
    edition: manifest.edition, mode: manifest.mode, datasetSha256, holdout: manifest.holdout, purpose, status,
    training: coverage(training), evaluation: coverage(evaluation), crossSplitWording, reviewItems,
  };
}

/** Model-facing evidence is identified by case-local IDs. The manifest retains source and review records. */
export function projectMechanicModelInput(input: Case["input"]) {
  const { evidence, ...caseContext } = input;
  return { ...caseContext, evidence: evidence.map(({ id, assertion }) => ({ id, assertion })) };
}
