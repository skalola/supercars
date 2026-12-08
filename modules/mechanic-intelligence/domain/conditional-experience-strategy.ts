// Learn associations over explicit observations. An unreported observation never
// counts as a negative result. The pathway still owns applicability and safety.
export type VerifiedExperience = {
  event:string; evidence:string; observations:readonly string[]; checks:readonly string[];
  hypothesis:string; disposition:"SUPPORTED"|"REJECTED";
};
type Outcome = Pick<VerifiedExperience,"hypothesis"|"disposition">;
export type ExperienceBranch = Outcome & {observation:string; check:string};
export function acquireExperienceBranches(examples:readonly VerifiedExperience[], holdouts:readonly VerifiedExperience[]) {
  if (examples.length<4 || holdouts.length<2 || examples.length+holdouts.length>250) return [];
  const all=[...examples,...holdouts];
  if (new Set(all.map(x=>x.event)).size!==all.length || new Set(all.map(x=>x.evidence)).size!==all.length) return [];
  const branches:ExperienceBranch[]=[];
  for (const observation of new Set(examples.flatMap(x=>x.observations))) {
    const training=examples.filter(x=>x.observations.includes(observation));
    if (training.length<2) continue;
    const {hypothesis,disposition}=training[0];
    if (!training.every(x=>x.hypothesis===hypothesis && x.disposition===disposition)) continue;
    const checks=training[0].checks.filter(c=>training.every(x=>x.checks.includes(c)));
    if (checks.length!==1) continue;
    const validation=holdouts.filter(x=>x.observations.includes(observation));
    if (!validation.length || !validation.every(x=>x.hypothesis===hypothesis && x.disposition===disposition && x.checks.includes(checks[0]))) continue;
    branches.push({observation,hypothesis,disposition,check:checks[0]});
  }
  if (new Set(branches.map(b=>b.hypothesis+"/"+b.disposition)).size<2) return [];
  return branches.sort((a,b)=>a.observation.localeCompare(b.observation));
}
export function matchedExperienceBranch(branches:readonly ExperienceBranch[],observations:readonly string[]) {
  const hits=branches.filter(branch=>observations.includes(branch.observation));
  if (!hits.length || hits.some(b=>b.hypothesis!==hits[0].hypothesis || b.disposition!==hits[0].disposition || b.check!==hits[0].check)) return;
  return hits[0];
}
