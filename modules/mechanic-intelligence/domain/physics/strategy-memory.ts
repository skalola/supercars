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

// Rebind a published sequence against the current authorized equations. If
// there is a competing producer or an unused intermediate, use full search.
export function applicableStrategy(shape: ReturnType<typeof strategyShape>, relations: Relation[], strategies: readonly EngineeringStrategy[]) {
  if (shape.inputs.includes(shape.target)) return;
  return strategies.find(strategy => {
    if (strategy.target !== shape.target || strategy.steps.length !== relations.length ||
        !relations.length || strategy.steps.at(-1)?.target !== shape.target ||
        JSON.stringify(strategy.inputs) !== JSON.stringify(shape.inputs) ||
        JSON.stringify(strategy.revisions) !== JSON.stringify(shape.revisions)) return false;
    const pending = new Map(relations.map(relation => [relation.id, relation]));
    const known = new Set(shape.inputs);
    const used = new Set<string>();
    for (const step of strategy.steps) {
      const relation = pending.get(step.relation);
      if (!relation || known.has(step.target) || !(step.target in relation.variables)) return false;
      const operands = Object.keys(relation.variables).filter(dimension => dimension !== step.target);
      if (!operands.every(dimension => known.has(dimension))) return false;
      const competing = [...pending.values()].some(other => other !== relation && step.target in other.variables &&
        Object.keys(other.variables).every(dimension => dimension === step.target || known.has(dimension)));
      if (competing) return false;
      for (const operand of operands) used.add(operand);
      known.add(step.target);
      pending.delete(step.relation);
    }
    return !pending.size && [...known].every(dimension => dimension === shape.target || used.has(dimension));
  });
}
