import { units } from "../engineering-units";
import { describeProblem } from "./problem";
import { evaluatePhysicalTransition } from "./physical-transition";

const quantityDimensions: Record<string, string> = {
  volume: "volume", capacity: "volume", pressure: "pressure", thickness: "length",
  height: "length", clearance: "length", length: "length", travel: "length",
  mass: "mass", force: "force", torque: "torque", resistance: "resistance", voltage: "voltage",
  current: "current", flow: "flow", speed: "speed", energy: "energy",
};

// A declared same-component change is distinct from a report of its outcome.
// Restrict extraction to labelled observation clauses and an explicit projected objective.
export function resolveTransitionRequest(turns: readonly string[]) {
  if (turns.length !== 1 || turns[0].length > 1800 ||
      /\b(?:safe|drive|tow|smoke|fire|injury|procedure|per (?:face|side)|each (?:face|side))\b/i.test(turns[0])) return;
  if (!/\b(?:projected|predicted|resulting|finished)\b/i.test(turns[0])) return;
  const problem = describeProblem(turns);
  if (/\band (?:(?:also |then )?(?:what|how|why|can|calculate|give|does|is|which|confirm|verify))\b|[?;].+\S/i.test(problem.ask)) return;
  const objective = /\b(?:projected|predicted|resulting|finished) ([a-z][a-z -]{1,55}?)(?:\s+(?:meet|stay|be|compare|after|against|in)\b|[?,.]|$)/i.exec(problem.ask);
  if (!objective || !problem.explicitRequest) return;
  const identity = objective[1].trim().toLowerCase();
  const labels = {
    initial: /^(?:initial|starting|current|measured) (.+?)(?:\s+(?:is|was|measured|measures|reads))?\s*$/i,
    change: /^proposed (addition|removal)(?: (?:to|from))? (?:the )?(.+?)(?:\s+is)?\s*$/i,
    limit: /^(minimum|maximum) (?:allowed |applicable |finished )?(.+?)(?:\s+is)?\s*$/i,
  };
  const roles = problem.active.flatMap(observation => {
    if (!observation.sentence || observation.sentence.endsWith("?")) return [];
    const offset = observation.sentence.indexOf(observation.quote);
    if (offset < 0 || !/^[.!]?\s*$/.test(observation.sentence.slice(offset + observation.quote.length))) return [];
    const prefix = observation.sentence.slice(0, offset).trim();
    return Object.entries(labels).flatMap(([role, pattern]) => {
      const match = pattern.exec(prefix);
      if (!match) return [];
      const name = match[role === "initial" ? 1 : 2].toLowerCase();
      if (name !== identity) return [];
      return [{ role, name, direction: match[1].toLowerCase(), observation }];
    });
  });
  if (roles.length < 2) return;
  const initial = roles.filter(item => item.role === "initial");
  const change = roles.filter(item => item.role === "change");
  const limit = roles.filter(item => item.role === "limit");
  const missing = [
    ...(initial.length === 1 ? [] : ["one initial measurement"]),
    ...(change.length === 1 ? [] : ["one proposed total change"]),
    ...(limit.length === 1 ? [] : ["one applicable limit for the resulting state"]),
  ];
  const missingFinding = (required: string) => ({
    title: "The projected " + identity + " decision is undetermined",
    detail: required,
    status: "MISSING_EVIDENCE" as const,
    calculations: [],
    request: { kind: "PHYSICAL_TRANSITION", identity, evidence: roles.map(item => item.observation.id) },
  });
  if (missing.length || problem.unresolved.length) return missingFinding(
    "For the " + identity + ", resolve " + (missing.join(", ") || "the conflicting observations") + ".",
  );
  const selected = [initial[0], change[0], limit[0]];
  if (selected.some(item => !problem.groups.some(group =>
      (group.shape === "SCALAR" || item.role === "limit" && group.shape === "BOUND") &&
      group.points.some(point => point.id === item.observation.id))) ||
      ["ESTIMATE", "UNKNOWN", "ASSUMPTION", "RATING", "NOMINAL"].includes(initial[0].observation.role))
    return missingFinding("Supply compatible scalar evidence for the starting measurement, total change, and applicable resulting-state limit.");
  // The final noun names the quantity and the remaining phrase identifies
  // the component or medium. Match the full label before decomposing it.
  const words = identity.split(/\s+/);
  const quantity = words.at(-1) ?? identity;
  const component = words.slice(0, -1).join(" ") || identity;
  if (!Object.hasOwn(quantityDimensions, quantity) ||
      selected.some(item => units[item.observation.unit] !== quantityDimensions[quantity]))
    return missingFinding("Confirm the physical units for " + identity + " and each of its inputs.");
  const operand = (item: typeof selected[number]) => ({
    quantity,
    component,
    reference: item.observation.id,
    value: item.observation.value,
    unit: item.observation.unit,
  });
  const result = evaluatePhysicalTransition({
    initial: { ...operand(initial[0]), role: "observed_initial" },
    change: { ...operand(change[0]), role: "proposed_change" },
    limit: { ...operand(limit[0]), role: "applicable_limit", direction: limit[0].direction === "minimum" ? "minimum" : "maximum" },
    operation: change[0].direction === "addition" ? "add" : "subtract",
  });
  const nonnegative = ["length", "volume", "mass", "resistance", "speed"].includes(quantityDimensions[quantity]);
  if (result.status !== "EVALUATED" || (nonnegative &&
      (result.value < 0 || initial[0].observation.value < 0 || limit[0].observation.value < 0))) return missingFinding(
    "Confirm compatible units and a physically possible resulting " + identity + ".",
  );
  const status = result.decision === "OVERLAPS" ? "MISSING_EVIDENCE" as const : "VALIDATED" as const;
  const threshold = "the supplied " + result.receipt.applicableLimit.direction + " of " +
    result.receipt.applicableLimit.value + " " + result.unit;
  const conclusion = {
    WITHIN: "The projected state meets " + threshold + ". Verify the resulting state by measurement after the change.",
    OUTSIDE: "The projected state fails " + threshold + ". The proposed change does not meet the service criterion.",
    OVERLAPS: "The projection overlaps " + threshold + ". Confirm the starting measurement and total change to resolve the threshold comparison.",
  }[result.decision];
  return {
    title: "Projected " + identity + " is " + Number(result.value.toPrecision(12)) + " " + result.unit,
    detail: conclusion,
    status,
    request: { kind: "PHYSICAL_TRANSITION", ...result.receipt, decision: result.decision,
      observations: selected.map(({role, observation}) => ({
        id: observation.id, role, value: observation.value, unit: observation.unit, source: observation.source,
      })) },
    calculations: [{ op: result.receipt.relationship, args: [initial[0].observation.id, change[0].observation.id], value: result.value, unit: result.unit }],
  };
}
