import { resolveEngineeringRequest } from "./engineering-request";
import type { PhysicalRelationship } from "./relationships";
import type { EngineeringStrategy } from "./strategy-memory";

// Public bench exercises carry independently calculated expectations. The solver
// must discover the operations with reuse disabled. Neither the inquiry nor its
// numeric answer becomes part of the executable strategy.
export function acquireVerifiedStrategy(registry:PhysicalRelationship[],
  exercises:readonly {inquiry:string;expected:number;unit:string}[]):EngineeringStrategy | undefined {
  if (exercises.length < 2 || exercises.length > 8 ||
      new Set(exercises.map(e=>e.inquiry)).size !== exercises.length ||
      new Set(exercises.map(e=>e.expected)).size < 2) return;
  let candidate:EngineeringStrategy | undefined;
  for (const exercise of exercises) {
    const answer = resolveEngineeringRequest([exercise.inquiry],"SHOP","G",[],registry);
    if (answer?.status !== "VALIDATED" || !("computation" in answer.request)) return;
    const request = answer.request;
    const result = answer.calculations.at(-1);
    if (!request.computation || !request.strategyShape || !result || !("value" in result) ||
        !("unit" in result) || result.unit !== exercise.unit || !Number.isFinite(exercise.expected) ||
        Math.abs(result.value-exercise.expected) > Math.max(1,Math.abs(exercise.expected))*1e-9) return;
    const steps = request.computation.map(step=>({relation:step.relation,target:step.target}));
    if (steps.length < 2 || steps.length > 5) return;
    const observed = {...request.strategyShape,steps};
    if (candidate && JSON.stringify(candidate)!==JSON.stringify(observed)) return;
    candidate=observed;
  }
  return candidate;
}
