import { engineeringObservationState, isRatedObservation, originalMeasurement, type NumericObservation } from "./engineering-perception";
import { units } from "./engineering-units";
import { calculateEngineering, type EngineeringAudience } from "./engineering-tools";
import { measurementSample, separateSamples } from "./measurement-sample";
import { resistorConnections, asksForNetworkResistance } from "./resistor-topology";

function originalPowerPair(turns: readonly string[], state: ReturnType<typeof engineeringObservationState>,
  voltages: NumericObservation[], currents: NumericObservation[]) {
  const latest = turns.at(-1) ?? "";
  const target = /\b(?:original|first|initial)\b(?:[ -]+[\w-]+){0,3}?[ -]+(run|test|sample|frame|reading|load|motor|pump|fan|lamp|heater|coil|solenoid)\b/i.exec(latest);
  if (turns.length < 2 || !target || /\b(?:ignore|discard|disregard|instead of|rather than|not(?: using)?) (?:my |the |that )?(?:original|first|initial)\b/i.test(latest)) return;
  const source = state.readings.find(q => ["voltage","current"].includes(units[q.unit]));
  if (!source) return;
  const report = turns[source.turn];
  if (/\b(?:another|different|separate|not|never|hypothetical)\b/i.test(report)) return;
  const paired = /\b(?:same (?:sample|frame|load|run)|(?:one|single|cool|cold|hot|steady|initial|first) (?:test )?run|at (?:rest|idle)|at the same time|simultaneously)\b/i.test(report);
  const sites = [...new Set(report.toLowerCase().match(/\b(?:motor|pump|fan|lamp|heater|coil|solenoid)\b/g) ?? [])];
  const site = target[1].toLowerCase();
  const namesSite = !["run","test","sample","frame","reading","load"].includes(site);
  const sameLoad = /\b(?:across|through) (?:it|that same (?:load|component))\b/i.test(report) ||
    (sites.length === 1 && /\b(?:drew|draws)\b[^.;!?]{0,32}\bacross\b/i.test(report));
  if (!paired || !sameLoad || (namesSite && !sites.includes(site))) return;
  const inSource = (q:NumericObservation) => originalMeasurement(state,q).turn === source.turn;
  const originalV=voltages.filter(inSource), originalI=currents.filter(inSource);
  if (originalV.length!==1 || originalI.length!==1) return;
  const operands=[originalV[0],originalI[0]];
  const origins=operands.map(q=>originalMeasurement(state,q));
  if (origins.some(q=>isRatedObservation(turns,q)) ||
      separateSamples(measurementSample(turns,origins[0]),measurementSample(turns,origins[1]))) return;
  return {operands,origins};
}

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
  const wantsPower = /\b(?:watts?|wattage|(?:electrical|actual|DC|input|absorbed) power|power (?:does|did|is|at|should|was|would))\b/i.test(requestClause);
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
      const pair = originalPowerPair(turns, state, measuredVoltages, measuredCurrents);
      if (pair) {
        const {operands,origins} = pair;
        const result = calculateEngineering("power",operands);
        if (result.ok) {
          const corrected = operands.some((q,i)=>q.id!==origins[i].id);
          const excluded = [...measuredVoltages,...measuredCurrents].filter(q=>!operands.includes(q)).map(q=>q.quote);
          return {title:`Original operating power: ${result.value} ${result.unit}`,
            detail:`The original sample pairs ${operands[0].quote} and ${operands[1].quote}${corrected ? " after the correction" : ""}. ${result.formula} gives ${result.value} ${result.unit}. The later reported ${excluded.join(" and ")} stays separate from this original sample.`,
            request:{...request,operands:operands.map(q=>q.id),sampleOrigins:origins.map(q=>q.id)},
            status:"VALIDATED" as const,calculations:[{...result,op:"power",args:operands.map(q=>q.id)}]};
        }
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
