import { incompatibleObjectiveOperands } from "./objective-operands";
import { resolveTransitionRequest } from "./transition-request";
import { incompatibleOperatingOperands, operatingEvidenceGap } from "./operating-conditions";
import { projectedQuantityDecision } from "../projected-quantity-decision";
import { units } from "../engineering-units";
import { describeProblem } from "./problem";

export function measuredMeanGap(p: ReturnType<typeof describeProblem>) {
  if (!p.explicitRequest || p.unresolved.length ||
      !/\b(?:(?:measured|recorded|observed|actual|time[- ]weighted) (?:mean|average)|(?:mean|average) (?:was |is )?(?:measured|recorded|observed))\b/i.test(p.ask)) return;
  const dimension = p.active[0]?.dimension;
  if (!dimension || !p.active.every(q => q.dimension === dimension &&
      ["SPECIFICATION", "DESIGN_LIMIT", "OPERATING_LIMIT"].includes(q.role))) return;
  return {target: "measured average", returned: dimension,
    detail: "The limits describe allowed values. Their midpoint or difference cannot establish a measured average. Use observed samples from the requested interval and account for the duration each represents when calculating a time average."};
}

export function linearWorkEvidenceGap(p: ReturnType<typeof describeProblem>) {
  if (!p.explicitRequest || !/\b(?:work|mechanical energy|energy transferred)\b/i.test(p.ask) ||
      /\b(?:rotational|angular|torque|which (?:units?|equation)|how (?:is|does))\b/i.test(p.ask)) return;
  if (!p.active.some(observation => observation.dimension === "length")) return;
  const initial = p.active.filter(observation => observation.dimension === "force" &&
    /\b(?:at (?:the )?(?:start|beginning|end)|initially|initial force|starting force|peak force|at one (?:point|position))\b/i.test(observation.sentence));
  if (!initial.length) return;
  const report = p.turns.join(" ");
  const unmeasured = /\b(?:unknown|unmeasured|not (?:measured|recorded|known)|missing|no (?:measurement|reading))\b/i;
  const coverage = /\b(?:rest of|remainder|thereafter|afterward|after that|between|across|throughout|entire|whole|full|force (?:trace|profile))\b/i;
  const incomplete = report.split(/[;!?]|\.(?!\d)/).some(clause => unmeasured.test(clause) && coverage.test(clause));
  const otherForceEvidence = p.active.some(observation => observation.dimension === "force" && !initial.includes(observation));
  const covered = /\b(?:constant|uniform|mean|average)\b[^.!?;]*\b(?:throughout|across|over|entire|whole|full|stroke|travel|path)\b/i.test(report);
  if (!incomplete && (covered || otherForceEvidence)) return;
  return {
    title: "Total linear work is undetermined",
    detail: "Obtain the component of force along the displacement over the full travel, a justified constant force, or the average along the path. A point force reading only describes its measurement location.",
    status: "MISSING_EVIDENCE" as const, calculations: [],
    request: {kind: "LINEAR_WORK_FORCE_COVERAGE", target: "energy", pointForceObservations: initial.map(observation => observation.id)},
  };
}

// Check a legacy or learned pathway at the final publication boundary as well.
// Intermediate values remain available in the trace without becoming the headline.
export function incompatiblePublishedQuantity(
  turns: readonly string[],
  calculations: readonly unknown[],
): {target: string; returned: string; detail: string} | undefined {
  if (!calculations.length || !turns.length || turns.join("").length > 3500)
    return;
  const terminal = calculations.at(-1);
  if (
    !terminal ||
    typeof terminal !== "object" ||
    !("unit" in terminal) ||
    typeof terminal.unit !== "string" ||
    !units[terminal.unit]
  )
    return;
  const conditionGap = operatingEvidenceGap(turns);
  if (conditionGap) return {target: conditionGap.request.target, returned: units[terminal.unit], detail: conditionGap.detail};
  const transition = resolveTransitionRequest(turns);
  const decision = transition ?? projectedQuantityDecision(turns);
  if (decision) {
    const expected = decision.calculations[0];
    if (decision.status !== "VALIDATED" || !expected || !("op" in terminal) || terminal.op !== expected.op ||
        !("args" in terminal) || !Array.isArray(terminal.args) ||
        terminal.args.length !== expected.args.length || terminal.args.some((arg,i)=>arg !== expected.args[i]) ||
        terminal.unit !== expected.unit || !("value" in terminal) || terminal.value !== expected.value) {
      const target = transition ? "resulting-state decision" : /compression ratio/i.test(turns.join(" ")) ? "ratio" : "finished thickness decision";
      return {target,returned:units[terminal.unit],detail:decision.status === "MISSING_EVIDENCE" && decision.detail ? decision.detail :
        "The reported calculation does not establish the requested " + target + " from its applicable measurements."};
    }
    return;
  }
  const p = describeProblem(turns);
  const workGap = linearWorkEvidenceGap(p);
  if (workGap) return {target: "linear work", returned: units[terminal.unit], detail: workGap.detail};
  if (p.explicitRequest && p.target === "energy" && /\bwork\b/i.test(p.ask) &&
      (units[terminal.unit] === "torque" || ("op" in terminal && terminal.op === "torque")))
    return {target: "work", returned: "torque", detail: "Establish work from force along the displacement or torque over angular displacement, as applicable. A torque value alone does not establish transferred energy."};
  if ("args" in terminal && Array.isArray(terminal.args)) {
    const incompatible = incompatibleObjectiveOperands(p, terminal.args) ?? incompatibleOperatingOperands(p, terminal.args);
    if (incompatible) return {...incompatible, returned: units[terminal.unit]};
  }
  // A correct intermediate value cannot satisfy a request for multiple
  // different output dimensions. Read only the requested clauses here.
  let allRequestedDimensionsPresent = false;
  const clauses = p.ask.split(/,?\s+and\s+/i);
  if (p.explicitRequest && clauses.length >= 2 && clauses.length <= 3) {
    const named = clauses.map(clause => /^(?:(?:calculate|compute|find|determine|what (?:is|are)|how much)\s+)?(?:the |its )?(?:total |supply |branch )?(voltage|current|power|resistance|torque|pressure|force)\b/i.exec(clause.trim())?.[1].toLowerCase());
    if (named.every((name): name is string => !!name) && new Set(named).size === named.length) {
      const produced = new Set(calculations.flatMap(value =>
        value && typeof value === "object" && "unit" in value && typeof value.unit === "string" &&
        "value" in value && typeof value.value === "number" && Number.isFinite(value.value) ? [units[value.unit]] : []));
      const missing = named.filter(name => !produced.has(name));
      if (missing.length) return {target:missing.join(" and "),returned:units[terminal.unit],
        detail:"The available calculations do not establish the requested "+missing.join(" and ")+". Verify each output for its specified component and operating condition."};
      allRequestedDimensionsPresent = true;
    }
  }
  // A speed, pressure or volume can participate in a ratio without being the
  // requested ratio. Constrain only a directly requested output, never a ratio
  // mentioned as a given for some other calculation.
  const ratioRequest = /\b(?:compute|calculate|determine|find|report|give|what (?:is|was))\s+(?:(?:the|its|their|our|a|an|average|overall|geometric|input.to.output|output.to.input|speed|pressure|volume|compression|reduction|gear|angular|drive|pulley)\s+)*ratio\b/i;
  if (p.explicitRequest && !/\band\b|[?;].+\S/i.test(p.ask) && ratioRequest.test(p.ask) && units[terminal.unit] !== "ratio") {
    return {target: "ratio", returned: units[terminal.unit],
      detail: "The available result is a " + units[terminal.unit] + ". A ratio requires the applicable numerator and denominator on a common basis."};
  }
  const statisticGap = measuredMeanGap(p);
  if (statisticGap) return statisticGap;
  // Provider nominations and learned calculations must meet the same
  // operand eligibility rules as the physical planner.
  if ("args" in terminal && Array.isArray(terminal.args) && "op" in terminal &&
      ["power","current","resistance","voltage"].includes(String(terminal.op))) {
    const ids = terminal.args;
    const invalid = p.observations.find(q => ids.includes(q.id) && ["RATING","UNKNOWN"].includes(q.role));
    const explicitlyRated = /\b(?:calculate|find|report|determine)\s+(?:the )?(?:maximum|nominal|rated|nameplate)\b/i.test(p.ask);
    if (invalid && !explicitlyRated)
      return {target:p.target ?? "operating result", returned:units[terminal.unit],
        detail:`The supplied ${invalid.quote} does not establish operating ${invalid.dimension}. Obtain actual ${invalid.dimension} for the same component and operating point before calculating the result.`};
  }
  if (
    !p.explicitRequest ||
    !p.target ||
    !p.asksCalculation ||
    allRequestedDimensionsPresent ||
    /\b(?:why|fault|cause|diagnos\w*|which component|next test)\b/i.test(p.ask)
  )
    return;
  if (p.target === units[terminal.unit]) return;
  return {
    target: p.target,
    returned: units[terminal.unit],
    detail: `The available calculation yields ${units[terminal.unit]}, while the requested result is ${p.target}. Establish an applicable relationship and measurements for ${p.target} before reporting a value.`,
  };
}
