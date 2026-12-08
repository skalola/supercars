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

// Check a legacy or learned pathway at the final publication boundary as well.
// Intermediate values remain available in the trace without becoming the headline.
export function incompatiblePublishedQuantity(
  turns: readonly string[],
  calculations: readonly unknown[],
) {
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
  const decision = projectedQuantityDecision(turns);
  if (decision) {
    const expected = decision.calculations[0];
    if (!expected || !("op" in terminal) || terminal.op !== expected.op ||
        !("args" in terminal) || !Array.isArray(terminal.args) ||
        terminal.args.length !== expected.args.length || terminal.args.some((arg,i)=>arg !== expected.args[i]) ||
        terminal.unit !== expected.unit || !("value" in terminal) || terminal.value !== expected.value) {
      const target = /compression ratio/i.test(turns.join(" ")) ? "ratio" : "finished thickness decision";
      return {target,returned:units[terminal.unit],detail:decision.status === "MISSING_EVIDENCE" ? decision.detail :
        "The reported calculation does not establish the requested " + target + " from its applicable measurements."};
    }
    return;
  }
  const p = describeProblem(turns);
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
