import { engineeringObservationState } from "./engineering-perception";
import { units } from "./engineering-units";
import { calculateEngineering, type EngineeringAudience } from "./engineering-tools";
import { measurementSample, separateSamples } from "./measurement-sample";
import { resistorConnections, asksForNetworkResistance } from "./resistor-topology";

export function resolveCircuitRequest(turns: readonly string[], audience: EngineeringAudience) {
  const latest = turns.at(-1) ?? "";
  const requestClause = latest.split(/[;!]\s*|\.(?!\d)\s*/).filter(Boolean).at(-1) ?? "";
  // A numerical relationship cannot authorize diagnosis, a repair, a physical test or a limit.
  if (/\b(?:should I (?:replace|drive|install)|safe|factory|OEM|tolerance|maximum|minimum|rated power|percent|voltage drop test)\b/i.test(requestClause)) return;
  const state = engineeringObservationState(turns);
  if (state.unresolved.size) return;
  const readings = state.active;
  const text = turns.join(" ");
  const network = asksForNetworkResistance(turns);
  const wantsPower = /\b(?:watts?|wattage|(?:electrical|actual|DC|input|absorbed) power|power (?:does|did|is|at))\b/i.test(requestClause);
  if (!network && !wantsPower) return;
  const request = {kind: network ? "EQUIVALENT_RESISTANCE" : "DC_POWER", audience,
    turn:turns.length - 1, operands:readings.map(q => q.id)};
  const missing = (reason: string, title: string, detail: string) => ({
    title, detail, request:{...request, missing:reason}, status:"MISSING_EVIDENCE" as const, calculations:[],
  });
  if (wantsPower && !network) {
    // An operating speed can accompany the electrical readings. It labels a
    // condition and is never an operand of the power calculation.
    if (!readings.length || readings.some(q => !["voltage","current","rotation"].includes(units[q.unit]))) return;
    const voltages = readings.filter(q => units[q.unit] === "voltage");
    const currents = readings.filter(q => units[q.unit] === "current");
    if (!voltages.length && !currents.length) return;
    const supplied = [...voltages, ...currents].map(q=>q.quote).join(" and ");
    if (/\b(?:AC|alternating current|power factor)\b/i.test(text)) {
      if (/\b(?:purely resistive|unity power factor)\b/i.test(text)) return;
      return missing("AC_POWER_BASIS","DC multiplication does not establish real AC power",
        `The supplied ${supplied} alone cannot establish average real power. For a single-phase load use matched RMS voltage and current and the applicable power factor, or a measured real-power value.`);
    }
    if (voltages.length === 1 && currents.length === 1 && separateSamples(measurementSample(turns,voltages[0]),measurementSample(turns,currents[0]))) {
      return missing("DIFFERENT_OPERATING_CONDITIONS","Actual power is undetermined across different operating points",
        `The reported ${supplied} belong to different conditions. DC power requires voltage across and current through the same load at the same time. Use a matched pair before multiplying them.`);
    }
    if (!voltages.length || !currents.length) {
      const absent = !voltages.length ? "voltage across" : "current through";
      return missing("MISSING_MEASUREMENT","The supplied measurement does not establish DC power",
        `You supplied ${supplied}. For P = V × I, the missing quantity is the ${absent} the same load under that operating condition.`);
    }
    return;
  }
  if (!readings.length || readings.some(q => units[q.unit] !== "resistance") || readings.length > 2 ||
      /\b(?:(?:three|four|3|4) resistors|third resistor)\b/i.test(text)) return;
  const duplicate = readings.length === 1 && /\b(?:two|both|pair of)\b/i.test(text) &&
    /\beach\b/i.test(text);
  if (readings.length !== 2 && !duplicate) return;
  const connection = resistorConnections(text);
  const selected = connection?.layout;
  const supplied = readings.map(q=>q.quote).join(" and ") + (duplicate ? " each" : "");
  if (!selected) return missing("UNKNOWN_TOPOLOGY","The equivalent resistance depends on the connections",
    `The individual resistance values (${supplied}) do not establish the resistance across the external terminals. Identify both endpoints of each resistor: a single unbranched current path adds their resistances; connections across the same two nodes are parallel.`);
  const operands = duplicate ? [readings[0],readings[0]] : readings;
  const result = calculateEngineering(selected, operands);
  if (!result.ok) return missing("INVALID_OPERANDS","The supplied resistances do not establish a valid total",`The ${selected} calculation rejected the supplied values (${supplied}). Check the resistance readings and their units.`);
  return {title:`Equivalent resistance: ${result.value} Ω`,
    detail:`The reported ${selected === "series" ? "single unbranched path carries the same current through both resistors" : "two branches connect across the same pair of nodes"}. With ${supplied}, ${result.formula} gives ${result.value} Ω.`,
    request:{...request, relationship:selected, basis:connection?.basis, nodePairs:connection?.edges ?? []}, status:"VALIDATED" as const,
    calculations:[{...result,op:selected,args:operands.map(q=>q.id)}]};
}
