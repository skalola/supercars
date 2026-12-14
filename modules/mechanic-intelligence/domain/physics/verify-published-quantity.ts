import { incompatibleObjectiveOperands } from "./objective-operands";
import { resolveTransitionRequest } from "./transition-request";
import { incompatibleOperatingOperands, operatingEvidenceGap } from "./operating-conditions";
import { projectedQuantityDecision } from "../projected-quantity-decision";
import { units } from "../engineering-units";
import { describeProblem } from "./problem";

const electricalDimensions = new Set(["voltage", "current", "resistance", "power"]);
const ratingObjective = /\b(?:calculate|find|report|determine)\s+(?:the )?(?:maximum|nominal|rated|nameplate)\b/i;
const unsignedEvidence = /\b(?:unsigned|magnitudes?\s+only|only\s+(?:(?:the|absolute|recorded)\s+)*magnitudes?|(?:polarity|signs?)\s+(?:(?:was|were|is|are)\s+)?(?:unknown|not\s+(?:recorded|reported|known|captured)))\b/i;
const voltageObjective = "\\b(?:voltage(?: drops?)?|potential differences?)\\b";
const namedBranch = "R[0-9]+";
const nodeLabel = "(?:[A-Z][A-Z0-9_]{0,7}|[0-9]{1,2})";
const roleLabel = "(?:(?:node|terminal|pin|point)\\s+)?";
const directedPair = `(?:from ${roleLabel}(${nodeLabel}) to ${roleLabel}(${nodeLabel})|between ${roleLabel}(${nodeLabel}) and ${roleLabel}(${nodeLabel}))`;

function missingVoltageObjectives(problem: ReturnType<typeof describeProblem>, calculations: readonly unknown[]) {
  if (!problem.explicitRequest || !new RegExp(voltageObjective, "i").test(problem.ask)) return;
  if (/\b(?:combined|aggregate)\b|\btotal (?:voltage(?: drop)?|potential difference)\b/i.test(problem.ask) &&
      !/\b(?:each|separately|respectively|individual|individuals)\b/i.test(problem.ask)) return;
  const requested = new Map<string, string>();
  const branchLists = new RegExp(`${voltageObjective}\\s+across\\s+(?:the )?(?:resistors? )?(${namedBranch}(?:(?:,\\s*(?:and\\s+)?|\\s+and\\s+)(?:resistor )?${namedBranch})*)`, "gi");
  for (const [, list] of problem.ask.matchAll(branchLists)) {
    for (const id of list.toUpperCase().match(new RegExp(namedBranch, "g")) ?? []) {
      requested.set(`branch:${id}`, `across ${id}`);
    }
  }
  // An endpoint qualifier on one branch, such as "across R2 from A to B",
  // describes the same output and must not be counted a second time.
  for (const [, from, to, first, second] of problem.ask.matchAll(new RegExp(
    `(?:${voltageObjective}\\s+|,\\s*|\\band\\s+)${directedPair}`, "gi",
  ))) {
    if (from && to && from.toUpperCase() !== to.toUpperCase()) {
      requested.set(`directed:${from.toUpperCase()}:${to.toUpperCase()}`, `from ${from} to ${to}`);
    } else if (first && second && first.toUpperCase() !== second.toUpperCase()) {
      const [a, b] = [first.toUpperCase(), second.toUpperCase()].sort();
      requested.set(`between:${a}:${b}`, `between ${first} and ${second}`);
    }
  }
  const multipleDrops = /\b(?:both|each|all|the two) (?:the )?(?:voltage )?drops\b|\b(?:voltage drops|potential differences)\b/i.test(problem.ask);
  if (requested.size < 2) return multipleDrops ? {
    target: "voltage drops", detail: "Identify each requested branch or pair of terminals before reporting multiple voltage drops.",
  } : undefined;

  const proved = new Set<string>();
  for (const row of calculations) {
    if (!row || typeof row !== "object" || !("unit" in row) || typeof row.unit !== "string" || units[row.unit] !== "voltage" ||
        !("value" in row) || typeof row.value !== "number" || !Number.isFinite(row.value) ||
        !("voltageTarget" in row) || !row.voltageTarget || typeof row.voltageTarget !== "object") continue;
    const target = row.voltageTarget;
    if ("branch" in target && typeof target.branch === "string") proved.add(`branch:${target.branch.toUpperCase()}`);
    else if ("from" in target && "to" in target && typeof target.from === "string" && typeof target.to === "string") {
      const [from, to] = [target.from.toUpperCase(), target.to.toUpperCase()];
      if ("basis" in target && target.basis === "SIGNED") proved.add(`directed:${from}:${to}`);
      if ("basis" in target && target.basis === "MAGNITUDE") proved.add(`between:${[from, to].sort().join(":")}`);
    }
  }
  const missing = [...requested].filter(([key]) => !proved.has(key)).map(([, label]) => label);
  if (missing.length) return {
    target: "voltage drops", detail: `The available calculations do not establish the voltage ${missing.join(" and ")}. Verify each named branch or pair of terminals separately.`,
  };
}

function invalidElectricalEvidence(problem: ReturnType<typeof describeProblem>, references: readonly unknown[], dimension: string) {
  if (!electricalDimensions.has(dimension)) return;
  const used = problem.observations.filter(observation => references.includes(observation.id));
  const invalid = used.find(observation => ["RATING", "UNKNOWN"].includes(observation.role) &&
    electricalDimensions.has(observation.dimension));
  if (invalid && !ratingObjective.test(problem.ask)) return {
    target: problem.target ?? "operating result",
    detail: `The supplied ${invalid.quote} does not establish operating ${invalid.dimension}. Obtain actual ${invalid.dimension} for the same component and operating point before calculating the result.`,
  };
  if (problem.explicitRequest && /\bsigned\b/i.test(problem.ask) &&
      used.some(observation => observation.dimension === dimension && unsignedEvidence.test(observation.sentence))) {
    return {
      target: problem.target ?? dimension,
      detail: "Magnitudes alone cannot establish a signed result. Obtain readings with their polarity and the orientation or common reference for each measurement.",
    };
  }
}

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
  const missingVoltages = missingVoltageObjectives(p, calculations);
  if (missingVoltages) return { ...missingVoltages, returned: units[terminal.unit] };
  const workGap = linearWorkEvidenceGap(p);
  if (workGap) return {target: "linear work", returned: units[terminal.unit], detail: workGap.detail};
  if (p.explicitRequest && p.target === "energy" && /\bwork\b/i.test(p.ask) &&
      (units[terminal.unit] === "torque" || ("op" in terminal && terminal.op === "torque")))
    return {target: "work", returned: "torque", detail: "Establish work from force along the displacement or torque over angular displacement, as applicable. A torque value alone does not establish transferred energy."};
  if ("args" in terminal && Array.isArray(terminal.args)) {
    const incompatible = incompatibleObjectiveOperands(p, terminal.args) ?? incompatibleOperatingOperands(p, terminal.args) ??
      invalidElectricalEvidence(p, terminal.args, units[terminal.unit]);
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
