// These measurements are records from an authorized investigation or controlled
// experiment. Selection cannot authorize disassembly, reversal or a new test.
const cells = ["matchedRetest", "changedConditionBaseline", "changedConditionRetest"] as const;
type Cell = typeof cells[number];
const hypotheses = [
  "persistent", "intervention-associated", "condition-associated", "either-sufficient", "jointly-required",
] as const;
type Hypothesis = typeof hypotheses[number];
type Measurements = Partial<Record<Cell, boolean>>;
type Observation = {
  evidence: string;
  subject: string;
  symptom: string;
  operatingPoint: string;
  intervention: string;
  phase: "BEFORE" | "AFTER";
  present: boolean;
};
type Investigation = {
  baseline: Observation & { phase: "BEFORE" };
  alternateOperatingPoint: string;
  design: "PUBLIC_CONTROLLED_TWO_FACTOR_BENCH";
  observations: readonly Observation[];
  // Existing records or capabilities approved by the caller. A failed match is
  // never permission to acquire a missing record by undoing an intervention.
  available: readonly Cell[];
};

// Synthetic acquisition sweeps the two independent inputs of a threshold
// system. Labels describe latent settings in this controlled family only.
export function acquireInterventionStrategy() {
  const setups = [
    { hypothesis: "persistent", intervention: 0, condition: 0 },
    { hypothesis: "intervention-associated", intervention: 2, condition: 0 },
    { hypothesis: "condition-associated", intervention: 0, condition: 2 },
    { hypothesis: "either-sufficient", intervention: 2, condition: 2 },
    { hypothesis: "jointly-required", intervention: 1, condition: 1 },
  ] as const;
  const episodes = setups.map(setup => ({
    hypothesis: setup.hypothesis,
    observed: {
      matchedRetest: setup.intervention < 2,
      changedConditionBaseline: setup.condition < 2,
      changedConditionRetest: setup.intervention + setup.condition < 2,
    },
  }));
  return { episodes };
}

type Program = ReturnType<typeof acquireInterventionStrategy>;

// Independent counterfactual contracts for the bounded model family. This
// verifier uses logical constraints rather than the training threshold.
function modelPrediction(hypothesis: Hypothesis, cell: Cell) {
  if (hypothesis === "persistent") return true;
  if (hypothesis === "jointly-required") return cell !== "changedConditionRetest";
  if (hypothesis === "either-sufficient") return false;
  return hypothesis === "intervention-associated" ? cell === "changedConditionBaseline" : cell === "matchedRetest";
}

export function applyInterventionStrategy(program: Program, investigation: Investigation) {
  const { baseline, alternateOperatingPoint, observations, available } = investigation;
  if (investigation.design !== "PUBLIC_CONTROLLED_TWO_FACTOR_BENCH" || baseline.phase !== "BEFORE" ||
      !baseline.present || !baseline.evidence || !baseline.subject || !baseline.symptom || !baseline.intervention ||
      !baseline.operatingPoint || !alternateOperatingPoint || alternateOperatingPoint === baseline.operatingPoint ||
      observations.length > cells.length) return;
  const measured: Measurements = {};
  const evidence = new Set([baseline.evidence]);
  for (const item of observations) {
    if (!item.evidence || evidence.has(item.evidence) || item.subject !== baseline.subject ||
        item.symptom !== baseline.symptom || item.intervention !== baseline.intervention) return;
    const atOriginalPoint = item.operatingPoint === baseline.operatingPoint;
    if (!atOriginalPoint && item.operatingPoint !== alternateOperatingPoint) return;
    if (atOriginalPoint && item.phase === "BEFORE") return;
    const cell = atOriginalPoint ? "matchedRetest" :
      item.phase === "BEFORE" ? "changedConditionBaseline" : "changedConditionRetest";
    if (measured[cell] !== undefined) return;
    measured[cell] = item.present;
    evidence.add(item.evidence);
  }

  // Reject a changed or incomplete receipt before it can select any evidence.
  if (program.episodes.length !== hypotheses.length ||
      new Set(program.episodes.map(episode => episode.hypothesis)).size !== hypotheses.length ||
      program.episodes.some(episode => !hypotheses.includes(episode.hypothesis) ||
        cells.some(cell => episode.observed[cell] !== modelPrediction(episode.hypothesis, cell)))) return;

  const compatible = hypotheses.filter(hypothesis => cells.every(cell =>
    measured[cell] === undefined || measured[cell] === modelPrediction(hypothesis, cell)));
  const outcome = measured.matchedRetest === undefined ? "NO_MATCHED_RETEST" :
    measured.matchedRetest ? "SYMPTOM_PERSISTED" : "SYMPTOM_ABSENT";
  const assessment = {
    outcome,
    compatible,
    evidence: [...evidence],
    attribution: "BOUNDED_MODEL_ONLY" as const,
  };
  if (!compatible.length) return { ...assessment, status: "MODEL_CONFLICT" } as const;
  if (compatible.length === 1) return { ...assessment, status: "MODEL_DISTINGUISHED" } as const;

  const choices = cells.filter(cell => measured[cell] === undefined && available.includes(cell)).flatMap(cell => {
    const predictions = program.episodes.filter(episode => compatible.includes(episode.hypothesis));
    const present = predictions.filter(episode => episode.observed[cell]).map(episode => episode.hypothesis);
    const absent = predictions.filter(episode => !episode.observed[cell]).map(episode => episode.hypothesis);
    if (!present.length || !absent.length) return [];
    return [{ cell, present, absent }];
  }).sort((a, b) => Math.max(a.present.length, a.absent.length) - Math.max(b.present.length, b.absent.length));
  const [next] = choices;
  return next ? { ...assessment, status: "DISCRIMINATING_RECORD", next } as const :
    { ...assessment, status: "NO_AUTHORIZED_DISCRIMINATOR" } as const;
}
