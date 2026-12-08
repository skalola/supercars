// Published entries store symbolic operations only. Rebind every input and
// validate the current registries, topology and evidence before restricting search.
import published from "./published-strategies.json";
import type { physicalRelationships } from "./relationships";

export type StrategyStep = { relation: string; target: string };
export type EngineeringStrategy = { target: string; inputs: string[]; revisions: string[]; steps: StrategyStep[]; verifiedMissing?: string[] };
export const publishedStrategies: EngineeringStrategy[] = published;
type Relation = (typeof physicalRelationships)[number];
export function strategyShape(target: string, inputs: string[], relations: Relation[]) {
  return {target, inputs: [...inputs].sort(), revisions: relations.map(r =>
    [r.id, r.edition, r.version, r.source.revision].join("/")).sort()};
}

// Only an acyclic two-equation chain with one shared intermediate has a unique
// derivation. Extra constraints and alternative paths need the full planner.
export function applicableStrategy(shape: ReturnType<typeof strategyShape>, relations: Relation[], strategies: readonly EngineeringStrategy[]) {
  if (relations.length !== 2) return;
  // Both equations may consume the same measured input (e.g. current in
  // V=IR and P=VI). Only a shared *unknown* introduces a dependency edge.
  const shared = Object.keys(relations[0].variables).filter(d =>
    d in relations[1].variables && !shape.inputs.includes(d));
  if (shared.length !== 1 || shared[0] === shape.target) return;
  const output = relations.find(r => shape.target in r.variables);
  if (!output) return;
  const first = relations.find(r => r !== output)!;
  const inputs = [...new Set(relations.flatMap(r => Object.keys(r.variables)))].filter(d => d !== shape.target && d !== shared[0]).sort();
  if (JSON.stringify(inputs) !== JSON.stringify(shape.inputs)) return;
  return strategies.find(s => s.target === shape.target && JSON.stringify(s.inputs) === JSON.stringify(inputs)
    && JSON.stringify(s.revisions) === JSON.stringify(shape.revisions) && s.steps.length === 2
    && s.steps[0].relation === first.id && s.steps[0].target === shared[0]
    && s.steps[1].relation === output.id && s.steps[1].target === shape.target);
}
