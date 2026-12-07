// Offline projection of the existing scoped source map. Empty evidence stays empty.
import { aseTaskCoverage } from "../../modules/benchmarking/domain/ase-foundation";
import { getEngineeringAssertion } from "../../modules/mechanic-intelligence/domain/engineering-assertions";
import { getMechanic100Family, getMechanic100FamilySources } from "../../modules/mechanic-intelligence/domain/mechanic-100";

const coverage = aseTaskCoverage();
const tasks = coverage.topics.flatMap(topic => topic.tasks.map(task => ({
  task: task.id, competency: task.concept, objective: task.skill, status: task.evidenceStatus,
  evidence: [task.evidence, ...(task.supportingEvidence ?? [])].flatMap(e => e ? [e.id] : []),
})));
const evidence = Object.fromEntries([...new Set(tasks.flatMap(t => t.evidence))].sort().map(id => {
  const a = getEngineeringAssertion(id);
  if (a) return [id, {kind: "engineering assertion", inputs: "inputs" in a ? a.inputs : undefined, output: "output" in a ? a.output : undefined,
    relationship: a.relationship, assumptions: a.assumptions, scope: a.applicability, source: a.source.url}];
  const entry = getMechanic100Family(id);
  if (!entry || entry.status !== "SOURCE_BACKED") throw Error("Missing diagnostic family " + id);
  const f = entry.family;
  return [id, {kind: "diagnostic family", review: entry.technicalReview, architectures: f.architectures,
    sources: getMechanic100FamilySources(f),
    requiredEvidence: f.requirements, hypotheses: f.hypotheses.map(h => h.id),
    checks: f.checks.map(c => ({id:c.id, actor:c.actor, prerequisite:c.prerequisite, safety:c.safety,
      distinguishes:c.distinguishes, engineeringAssertions:c.engineeringAssertionIds})), escalation:f.escalation}];
}));
console.log(JSON.stringify({guide:coverage.guide, tasks, evidence}, null, 2));
