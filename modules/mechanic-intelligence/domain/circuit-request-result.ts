import { engineeringObservationState, isRatedObservation } from "./engineering-perception";
import { units } from "./engineering-units";
import { calculateEngineering, type EngineeringAudience } from "./engineering-tools";
import { measurementSample, separateSamples } from "./measurement-sample";
import { resistorConnections, asksForNetworkResistance } from "./resistor-topology";

export function resolveCircuitRequest(turns: readonly string[], audience: EngineeringAudience) {
  const latest = turns.at(-1) ?? "";
  const lastClause = latest.split(/[;!]\s*|\.(?!\d)\s*/).filter(Boolean).at(-1) ?? "";
  // A short request for the missing premise can follow the substantive question.
  const requestClause = /^\s*(?:what (?:would|is missing|else)|why(?: not)?)\s*\?\s*$/i.test(lastClause)
    ? latest.split("?").slice(-3, -2)[0]?.split(/[;!]\s*|\.(?!\d)\s*/).at(-1) ?? lastClause : lastClause;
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
    const rated = [...voltages, ...currents].filter(q => isRatedObservation(turns, q));
    const measuredVoltages = voltages.filter(q => !rated.includes(q));
    const measuredCurrents = currents.filter(q => !rated.includes(q));
    if (rated.length && (!measuredVoltages.length || !measuredCurrents.length) && !/\b(?:rated|nameplate|nominal) (?:power|wattage)\b/i.test(requestClause)) {
      const required = !measuredCurrents.length ? "current through" : "voltage across";
      return missing("RATING_IS_NOT_MEASUREMENT", "The rating does not establish actual power",
        `The supplied ${rated.map(q => q.quote).join(" and ")} is a rating. For actual DC power, obtain the operating ${required} the same load, paired with its other electrical measurement at the same operating point.`);
    }
    if (/\b(?:AC|alternating current|power factor)\b/i.test(text)) {
      if (/\b(?:purely resistive|unity power factor)\b/i.test(text)) return;
      return missing("AC_POWER_BASIS","DC multiplication does not establish real AC power",
        `The supplied ${supplied} alone cannot establish average real power. For a single-phase load use matched RMS voltage and current and the applicable power factor, or a measured real-power value.`);
    }
    if (measuredVoltages.length === 1 && measuredCurrents.length === 1 && separateSamples(measurementSample(turns,measuredVoltages[0]),measurementSample(turns,measuredCurrents[0]))) {
      return missing("DIFFERENT_OPERATING_CONDITIONS","Actual power is undetermined across different operating points",
        `The reported ${supplied} belong to different conditions. DC power requires voltage across and current through the same load at the same time. Use a matched pair before multiplying them.`);
    }
    if (measuredVoltages.length > 1 || measuredCurrents.length > 1) {
      const originalRequested = turns.length > 1 &&
        /\b(?:original|first|initial)\b[^.?!]{0,30}\b(?:run|test|sample|reading)\b/i.test(latest) &&
        !/\b(?:wrong|correction|mistyped|instead|discard|ignore)\b/i.test(latest);
      const firstV = measuredVoltages.filter(q => q.turn === 0), firstI = measuredCurrents.filter(q => q.turn === 0);
      const paired = /\b(?:same (?:sample|frame|load|run)|(?:one|single|cool|cold|hot|steady) (?:test )?run)\b/i.test(turns[0]);
      const sameLoad = /\b(?:across|through) (?:it|that same (?:load|component))\b/i.test(turns[0])
        && !/\b(?:another|different|separate|not|never|hypothetical)\b/i.test(turns[0]);
      if (originalRequested && paired && sameLoad && firstV.length === 1 && firstI.length === 1 &&
          !separateSamples(measurementSample(turns, firstV[0]), measurementSample(turns, firstI[0]))) {
        const result = calculateEngineering("power", [firstV[0], firstI[0]]);
        if (result.ok) return { title:`Original operating power: ${result.value} ${result.unit}`,
          detail:`The original sample pairs ${firstV[0].quote} and ${firstI[0].quote}. ${result.formula} gives ${result.value} ${result.unit}. The later reading belongs to a separate sample.`,
          request, status:"VALIDATED" as const, calculations:[{...result, op:"power", args:[firstV[0].id,firstI[0].id]}] };
      }
      return missing("AMBIGUOUS_POWER_PAIR", "Identify the matched voltage and current",
        `The report contains ${supplied}. Which voltage and current apply to the same load at the requested operating point?`);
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
