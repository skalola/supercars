// Learn only from explicit observations. An omitted observation never counts
// as a negative result. Applicability and safety remain with the pathway.
export type VerifiedExperience = {
  event: string;
  evidence: string;
  observations: readonly string[];
  checks: readonly string[];
  hypothesis: string;
  disposition: "SUPPORTED" | "REJECTED";
};

type Outcome = Pick<VerifiedExperience, "hypothesis" | "disposition">;
export type ExperienceBranch = Outcome & {
  observation: string;
  alsoRequires?: string;
  check: string;
};

function matches(branch: ExperienceBranch, observations: readonly string[]) {
  return observations.includes(branch.observation) &&
    (branch.alsoRequires === undefined || observations.includes(branch.alsoRequires));
}

function consistent(branch: ExperienceBranch, episode: VerifiedExperience) {
  return episode.hypothesis === branch.hypothesis &&
    episode.disposition === branch.disposition && episode.checks.includes(branch.check);
}

export function acquireExperienceBranches(
  examples: readonly VerifiedExperience[],
  holdouts: readonly VerifiedExperience[],
) {
  const all = [...examples, ...holdouts];
  if (examples.length < 4 || holdouts.length < 2 || all.length > 250 ||
      new Set(all.map(row => row.event)).size !== all.length ||
      new Set(all.map(row => row.evidence)).size !== all.length ||
      all.some(row => row.observations.length > 16)) return [];

  const rules = new Map<string, { observations: string[]; examples: VerifiedExperience[] }>();
  for (const episode of examples) {
    const observations = [...new Set(episode.observations)].sort();
    const add = (required: string[]) => {
      const key = JSON.stringify(required);
      const rule = rules.get(key) ?? { observations: required, examples: [] };
      rule.examples.push(episode);
      rules.set(key, rule);
    };
    for (const [index, observation] of observations.entries()) {
      add([observation]);
      for (const second of observations.slice(index + 1)) add([observation, second]);
    }
  }

  // Select rules on training evidence alone. A failed independent check
  // withdraws the rule and cannot trigger a more specific replacement.
  const candidates: ExperienceBranch[] = [];
  for (const rule of rules.values()) {
    if (rule.examples.length < 2) continue;
    const [first] = rule.examples;
    const [observation, alsoRequires] = rule.observations;
    const commonChecks = [...new Set(first.checks)].filter(check =>
      rule.examples.every(episode => episode.checks.includes(check)));
    if (commonChecks.length !== 1) continue;
    const branch = { observation, ...(alsoRequires === undefined ? {} : { alsoRequires }),
      hypothesis: first.hypothesis, disposition: first.disposition, check: commonChecks[0] };
    if (rule.examples.every(episode => consistent(branch, episode))) candidates.push(branch);
  }

  const singleObservations = new Set(candidates.filter(branch => !branch.alsoRequires)
    .map(branch => branch.observation));
  const branches = candidates.filter(branch => {
    if (branch.alsoRequires &&
      (singleObservations.has(branch.observation) || singleObservations.has(branch.alsoRequires))) return false;
    const validation = holdouts.filter(episode => matches(branch, episode.observations));
    return validation.length > 0 && validation.every(episode => consistent(branch, episode));
  });
  if (new Set(branches.map(branch => JSON.stringify([branch.hypothesis, branch.disposition]))).size < 2) return [];
  return branches.sort((a, b) => a.observation.localeCompare(b.observation) ||
    (a.alsoRequires ?? "").localeCompare(b.alsoRequires ?? ""));
}

export function matchedExperienceBranch(
  branches: readonly ExperienceBranch[],
  observations: readonly string[],
) {
  const hits = branches.filter(branch => matches(branch, observations));
  const [first] = hits;
  if (!first || hits.some(branch => branch.hypothesis !== first.hypothesis ||
    branch.disposition !== first.disposition || branch.check !== first.check)) return;
  return first;
}
