import { measuredPath, type CircuitObservation } from "./circuit-observation";
import type { CircuitApplication, ReportedPathComparison } from "./circuit-principle";

const terminalPattern = /\b(?:battery (?:positive|negative)(?: (?:post|terminal))?|(?:positive|negative) battery (?:post|terminal)|(?:(?:electric fuel pump|fuel pump|blower|starter|motor|pump) )?(?:(?:supply|feed|ground|return) (?:terminal|pin)|housing|case))\b/gi;
function terminal(text: string): CircuitObservation["probeA"] {
  if (/battery/i.test(text)) return /positive/i.test(text) ? "BATTERY_POS" : "BATTERY_NEG";
  return /feed|supply/i.test(text) ? "LOAD_FEED" : "LOAD_RETURN";
}

export function reportedProbePair(id: CircuitApplication | undefined, placement: string) {
  if (!/\b(?:measured|tested|meter|voltmeter|ohmmeter|probes?|meter leads?|voltage drop)\b/i.test(placement)) return;
  const probes = [...placement.matchAll(terminalPattern)];
  if (probes.length !== 2) return;
  const [a, b] = probes;
  if (id !== "starter" && probes.some(([text]) => /\b(?:housing|case)\b/i.test(text))) return;
  if (!/\b(?:from|between) (?:the )?$/i.test(placement.slice(0, a.index))
    || !/^ (?:to|and) (?:the )?$/i.test(placement.slice(a.index + a[0].length, b.index))) return;
  return [terminal(a[0]), terminal(b[0])] as const;
}

// Only associate an adjacent, explicit comparison with one named pair of probes.
export function reportedProbeComparison(id: CircuitApplication, statements: readonly string[], hasLoad: (text: string) => boolean): ReportedPathComparison | undefined {
  if (statements.length !== 2 || !hasLoad(statements[0])) return;
  const [placement, result] = statements;
  const pair = reportedProbePair(id, placement);
  if (!pair) return;
  const side = measuredPath(...pair);
  const comparison = /^(?:the |its |that )?(?:loss|drop|reading) (?:was |is )?(above|within) (?:the )?(?:(?:vehicle|factory|specified|oem|maker['’]s|manufacturer['’]s) )?(?:(feed|return)[- ]side )?(?:limit|specification)(?: at the specified current)?[.!]?$/i.exec(result);
  if (!side || !comparison || (comparison[2] && comparison[2].toLowerCase() !== side)) return;
  return { side, result: comparison[1].toLowerCase() === "above" ? "ABOVE_LIMIT" : "WITHIN_LIMIT" };
}
