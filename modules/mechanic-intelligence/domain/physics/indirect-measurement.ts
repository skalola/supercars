import type { PhysicsProblem } from "./problem";

// A reading on the input side cannot by itself establish the output of a
// conversion. Keep the measured quantity and the requested endpoint distinct.
const paths = [
  {
    input: "power", target: "pressure",
    endpoint: /\b(?:discharge|outlet|pump|delivery|output) pressure\b/i,
    source: /\bpump\b/i,
    inputContext: /\b(?:electrical|electric input|draws?|consumes?|input power)\b/i,
    detail: "Measure the pump outlet pressure at the operating point. To infer it, establish hydraulic output power (or electrical input power and overall efficiency) and simultaneous flow. Hydraulic power divided by flow gives the pressure rise. Add inlet pressure on the same reference to obtain outlet pressure.",
  },
  {
    input: "rotation", target: "speed",
    endpoint: /\b(?:road|vehicle|ground) speed\b/i,
    source: /\b(?:engine|crankshaft|tachometer)\b/i,
    inputContext: /\b(?:rpm|rev\/min)\b/i,
    detail: "Use a measured road speed, or establish the overall engine-to-wheel ratio in the selected gear (including final drive), effective tire rolling circumference, and whether the driveline is coupled without slip. Wheel slip also changes the relationship to ground speed.",
  },
] as const;

export function indirectMeasurementGap(problem: PhysicsProblem) {
  if (!problem.explicitRequest || !problem.asksCalculation || problem.unresolved.length ||
      problem.active.length !== 1) return;
  if (/\b(?:why|cause|noise|vibrat\w*|fluctuat\w*|troubleshoot|sensor fault)\b/i.test(problem.ask)) return;
  const requestedOutput = problem.ask.split(/\b(?:from|using|given|based on)\b/i)[0];
  const observation = problem.active[0];
  const text = problem.turns.join(" ");
  const path = paths.find(p => p.endpoint.test(problem.ask) &&
    (!problem.target || problem.target === p.target ||
      (problem.target === p.input && p.endpoint.test(requestedOutput) && requestedOutput !== problem.ask)) && p.source.test(text) &&
    p.inputContext.test(text) && observation.dimension === p.input);
  if (!path) return;
  return {
    title: `The requested ${path.target} cannot be inferred from this reading alone`,
    detail: path.detail,
    status: "MISSING_EVIDENCE" as const,
    request: { target: path.target, classification: "UNDERDETERMINED", inputObservation: observation.id },
    calculations: [],
  };
}
