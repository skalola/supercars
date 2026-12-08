// Offline retrieval experiment. Existing task labels are used only after ranking.
import { aseTaskCoverage } from "../../modules/benchmarking/domain/ase-foundation";
import { listEngineeringEvidenceForReview } from "../../modules/mechanic-intelligence/domain/engineering-assertions";
import { listSourceBackedMechanicFamilies, getMechanic100FamilySources } from "../../modules/mechanic-intelligence/domain/mechanic-100";

const stop = new Set("a an and are at by for from in of on or the to with determine identify verify compare".split(" "));
function terms(text: string) {
  return new Set((text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(word => !stop.has(word)));
}
type Entry = { id: string; concepts: Set<string>; words: Set<string>; passage: string; sources: string[] };
const tasks = aseTaskCoverage().topics.flatMap(topic => topic.tasks);
const entries = new Map<string, Entry>();
for (const concept of new Set(tasks.map(task => task.concept))) {
  for (const a of listEngineeringEvidenceForReview(concept)) {
    const passage = [a.id, a.relationship, ...a.assumptions].join(" ");
    if (!entries.has(a.id)) entries.set(a.id, {
      id: a.id, concepts: new Set(a.competencyIds), words: terms(passage), passage,
      sources: [a.source.url],
    });
  }
}
for (const { family: f, id } of listSourceBackedMechanicFamilies()) {
  const passage = [id, f.title, ...f.requirements, ...f.hypotheses.map(h => h.description)].join(" ");
  entries.set(id, { id, concepts: new Set(f.competencyIds),
    words: terms(passage), passage,
    sources: getMechanic100FamilySources(f).map(source => source.href),
  });
}
if (process.argv.includes("--corpus")) {
  console.log(JSON.stringify([...entries.values()].map(({ id, passage, sources }) => ({ id, passage, sources }))));
  process.exit(0);
}
const frequency = new Map<string, number>();
for (const { words } of entries.values()) for (const word of words) frequency.set(word, 1 + (frequency.get(word) ?? 0));
const methods = ["lexical", "hybrid"] as const;
const rows = tasks.map(task => {
  const query = terms(task.skill);
  const scored = [...entries.values()].map(entry => {
    const matched = [...query].filter(word => entry.words.has(word));
    const lexical = matched.reduce((sum, word) => sum + Math.log((1 + entries.size) / (frequency.get(word) ?? 1)), 0);
    return { id: entry.id, lexical, hybrid: lexical && lexical + (entry.concepts.has(task.concept) ? 5 : 0), matched };
  });
  const rank = (method: typeof methods[number]) => scored.filter(row => row[method] > 0)
    .sort((a, b) => b[method] - a[method] || a.id.localeCompare(b.id)).slice(0, 5).map(row => row.id);
  return { task: task.id, competency: task.concept, objective: task.skill,
    reference: [task.evidence, ...(task.supportingEvidence ?? [])].flatMap(e => e ? [e.id] : []),
    lexical: rank("lexical"), hybrid: rank("hybrid") };
});
const labeled = rows.filter(row => row.reference.length);
const metrics = methods.map(method => ({ method, labeled: labeled.length,
  top1: labeled.filter(row => row.reference.includes(row[method][0])).length,
  top5: labeled.filter(row => row[method].some(id => row.reference.includes(id))).length }));
console.log(JSON.stringify({ status: "OFFLINE_CANDIDATES_ONLY", metrics,
  sources: Object.fromEntries([...entries.values()].map(entry => [entry.id, entry.sources])), rows }));
