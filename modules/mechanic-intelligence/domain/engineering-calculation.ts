import { intakeClosingExplanation } from "./valve-motion-guidance";
import { rotorMachiningScope } from "./workshop-measured-limits";
import { commandResponseInquiry } from "./command-response-inquiry";
import { timedVolumeCalculation } from "./timed-volume";
import { continuedWorkshopComparison } from "./workshop-comparison-pair";
import { unmatchedOperatingPoint, unmatchedShaftRatio } from "./measurement-sample";
import { requestedElectricalUnit } from "./engineering-question";
import { calculateEngineering } from "./engineering-tools";
import { coolingFanCommand } from "./cooling-fan-command";
import { stationaryRotation } from "./stationary-rotation";
import { interpretDiagnosticTest } from "./diagnostic-test-interpretation";
import { localizationEvidence } from "./localization-evidence";
import { linkedShaftSpeed, shaftTurnRelationship } from "./shaft-turn-relationship";
import { describeOrderedReadings } from "./ordered-readings";
import { workshopDrivetrainFeedback } from "./workshop-drivetrain-feedback";
import { workshopQuantityBalance } from "./workshop-quantity-balance";
import { serviceTestSetup } from "./service-test-setup";
import { workshopMeasuredLimits } from "./workshop-measured-limits";
import { comparativeWorkshopInquiry } from "./comparative-workshop-inquiry";
import { unloadedPathReport } from "./unloaded-path-report";
import { pistonRunningClearance } from "./piston-running-clearance";
import { shaftVibrationOrder } from "./shaft-vibration-order";
import { linePressureRangeSelection } from "./line-pressure-range-selection";
import { outletSelectionInquiry } from "./hvac-family-guidance";
import { qualitativeIdleTrimInquiry } from "./fuel-trim-operating-points";
import { ventTemperatureChargeInquiry } from "./refrigerant-charge-review";
import { ventPerformanceChart } from "./vent-performance-chart";
import { misfireWindowRate } from "./misfire-window-rate";
import { drivelineOperatingAngle } from "./driveline-operating-angle";
import { transmissionOutputTest } from "./transmission-output-test";
import { shiftQualityComparison } from "./shift-quality-comparison";
import { shiftDisturbanceInquiry } from "./shift-disturbance";
import { controllerSupplyInquiry } from "./transmission-controller-supply";
import { transmissionFluidInquiry } from "./transmission-fluid-inspection";
import { stopStartReserveInquiry } from "./stop-start-reserve";
import { clutchApplyInquiry } from "./clutch-apply-pressure";
import { shiftControlInquiry } from "./shift-control-inquiry";
import { transmissionMonitor } from "./transmission-monitor";
import { transmissionSpeedRatio } from "./transmission-speed-ratio";
import type { ConsumerGuidance } from "./consumer-guidance";
import { brakeWearLimit, completeMeasurementSeries, interpretMeasurementSeries, isSeriesConditionReply } from "./measurement-series";
import { continueToeReading, completeInstrumentReading, isInstrumentConvention, signedInstrumentReading } from "./signed-instrument-reading";
import { completeSpecifiedTest, isTestObservationReply, specifiedTestCondition } from "./specified-test-condition";
import { crankingControllerSupply, completeCrankingSupply } from "./cranking-controller-supply";
import { condenserAir } from "./condenser-air";
import { compressionInquiry, crankingLeakLocalization, cylinderLeakReportInquiry } from "./cylinder-sealing-guidance";
import { terminalVoltageInquiry } from "./voltage-path-guidance";
import { transmissionServiceInquiry } from "./transmission-service-window";
import { wheelGeometry } from "./wheel-geometry";
import { brakePressureRelief } from "./brake-pressure-relief";
import { misfireExchange, completeMisfireExchange } from "./misfire-exchange";
import { mechanicalAdjustment } from "./mechanical-adjustment";
import { numeral } from "./measurement-quantity";
import { measurementQuestionStem } from "./measurement-report";

type Result = Pick<ConsumerGuidance, "title" | "detail" | "equivalentAnswers">;
const parse = (value: string) => Number(value.replaceAll(",", ""));
const format = (value: number) => String(Number(value.toPrecision(10)));

function quantity(value: number, unit: string, calculation: string): Result | undefined {
  if (Number.isFinite(value)) return { title: `${format(value)} ${unit}`, detail: calculation };
}

// A branch has one resistance, voltage across it, and current through it.
// Match a single load and fully consume both operands before doing arithmetic.
const pathName = String.raw`(?:(?:battery |engine |chassis )?(?:ground|return|positive|negative|feed) )?(?:strap|cable|wire|connector|connection|resistor|element|load|heater)|battery cable`;
const load = new RegExp(String.raw`^(?:(?:a|an|the|my|our) )?(?:(?:ideal|ohmic|resistive|loaded|seat|test) )*(${pathName}) (is (?:modeled|modelled) as |has |is |measures |carries |drops |reads )(.+)$`, "i");
const electricalUnits = {
  voltage: { v: 1, volts: 1, volt: 1, mv: 0.001, millivolt: 0.001, millivolts: 0.001 },
  current: { a: 1, amps: 1, amp: 1, amperes: 1, ampere: 1, ma: 0.001, milliamps: 0.001, milliamp: 0.001 },
  resistance: { ohms: 1, ohm: 1, "ω": 1, milliohms: 0.001, milliohm: 0.001, "mω": 0.001 },
} as const;
type ElectricalRole = keyof typeof electricalUnits;
function electricalReading(text: string) {
  const match = new RegExp(String.raw`^(${numeral})\s*([a-zΩ]+)(?: (resistance|current|voltage drop|voltage))?$`, "i").exec(text);
  if (!match || /^M[AaVvΩω]$/.test(match[2])) return;
  for (const role of Object.keys(electricalUnits) as ElectricalRole[]) {
    const factors: Readonly<Record<string, number>> = electricalUnits[role];
    const factor = factors[match[2].toLowerCase()];
    if (!factor || (match[3] && !match[3].toLowerCase().startsWith(role))) continue;
    const value = parse(match[1]) * factor;
    if (Number.isFinite(value) && value >= 0) return { role, value };
  }
}

function resistiveCircuit(report: string, question: string): Result | undefined {
  const circuit = readCircuit(report);
  if (!circuit) return;
  // A named question must refer to this measured path. An unqualified
  // "strap" or "cable" can refer back to the one path in the observation.
  const asked = question.replace(/^how many (?:amps|amperes) (?:should i (?:see|measure)|does it draw)\?$/i, "what current is expected?")
    .replace(/^what(?:['’]s| is) (?:its|the) /i, "what ");
  if (requestedElectricalUnit(question) === "W" && /^(?:what (?:power is it (?:using|drawing)|(?:is (?:its|the) )?(?:electrical )?(?:power|wattage))|how much power does it (?:use|draw))\?$/i.test(question)
    && circuit.values.voltage !== undefined && circuit.values.current !== undefined) {
    const watts = calculateEngineering("power", [{ value: circuit.values.voltage, unit: "V" }, { value: circuit.values.current, unit: "A" }]);
    if (watts.ok) return quantity(watts.value, watts.unit, `At this load, ${circuit.values.voltage} V × ${circuit.values.current} A gives ${watts.value} W.`);
  }
  const target = /^(?:what|how much) (voltage drop|current|resistance)(?: (?:is expected|is predicted|flows|follows|does it draw|is that|is lost))?(?: (?:when fully on|from ohm['’]s law|through (?:it|the load)|across (?:it|the load)))?\?$/i.exec(asked);
  if (target) return solveCircuit(circuit.values, target[1].toLowerCase());
  const named = /^what(?:['’]s| is) (?:the )?(?:resistance of (?:the )?(.+?)|(.+?)(?:['’]s)? resistance)\?$/i.exec(question);
  const possessive = /^how much resistance does (?:the )?(.+?) have\?$/i.exec(question);
  const subject = (named?.[1] ?? named?.[2] ?? possessive?.[1])?.toLowerCase();
  if (!subject) return;
  if (subject !== "it" && subject !== circuit.path && subject !== circuit.path.split(" ").at(-1)) return;
  return solveCircuit(circuit.values, "resistance");
}

type CircuitObservation = { path: string; values: Partial<Record<ElectricalRole, number>> };
const readingWithUnit = String.raw`${numeral}\s*[a-zΩ]+`;
const measuredPath = new RegExp(String.raw`^(?:under load,? )?(?:i|we) (?:measured|read|recorded) (${readingWithUnit}) across (?:both ends of )?(?:the |a |an )?(${pathName}) (?:at|with) (${readingWithUnit})(?: (?:flowing |passing )?through (?:it|that same path))?(?: under load)?$`, "i");

function readCircuit(report: string): CircuitObservation | undefined {
  const measured = measuredPath.exec(report);
  if (measured) {
    const voltage = electricalReading(measured[1]), current = electricalReading(measured[3]);
    if (voltage?.role !== "voltage" || current?.role !== "current") return;
    return { path: measured[2].toLowerCase(), values: { voltage: voltage.value, current: current.value } };
  }
  const loadReading = load.exec(report.replace(/^under load,? /i, "").replace(/(\b(?:v|volts?|mv)) measured (?:directly )?across it$/i, "$1"));
  const operands = loadReading?.[3].split(/ (and(?: (?:carries|has|drops|draws))?|while carrying|across|with|at) /i);
  if (!loadReading || operands?.length !== 3) return;
  const first = electricalReading(operands[0]), second = electricalReading(operands[2]);
  if (!first || !second || first.role === second.role) return;
  if (/\bcarries\b/i.test(loadReading[2]) && first.role !== "current") return;
  if (/\bdrops\b/i.test(loadReading[2]) && first.role !== "voltage") return;
  if (/across|drops/i.test(operands[1]) && second.role !== "voltage") return;
  if (/carries|draws|carrying/i.test(operands[1]) && second.role !== "current") return;
  return { path: loadReading[1].toLowerCase(), values: { [first.role]: first.value, [second.role]: second.value } };
}

function solveCircuit(values: Partial<Record<ElectricalRole, number>>, wanted: string): Result | undefined {
  const { current, voltage, resistance } = values;
  if (wanted === "voltage drop" && current !== undefined && resistance !== undefined) {
    return quantity(current * resistance, "V", `For the stated resistive path, ${format(current)} A × ${format(resistance)} Ω gives its voltage drop at that load.`);
  }
  if (wanted === "current" && voltage !== undefined && resistance !== undefined && resistance > 0) {
    return quantity(voltage / resistance, "A", `With ${format(voltage)} V across the stated ${format(resistance)} Ω load, current is voltage divided by resistance.`);
  }
  if (wanted === "resistance" && voltage !== undefined && current !== undefined && current > 0) {
    return quantity(voltage / current, "Ω", `At this operating point, divide the ${format(voltage)} V drop by the ${format(current)} A through the same path.`);
  }
}

// Carry one explicitly held operand across an explicitly linked remeasurement.
const sameLoad = /^(?:for|on) the same load (?:at|with) the same (voltage|current|resistance), (?:the |its )?(voltage|current|resistance) is now (.+?)[.!]?$/i;
export function revisesCircuitReading(message: string) {
  return sameLoad.test(message.trim());
}

function revisedCircuit(previous: string, message: string): Result | undefined {
  const change = sameLoad.exec(message.trim());
  const initial = splitCalculation(previous);
  if (!change || !initial || !resistiveCircuit(initial.report, initial.question)) return;
  const held = change[1].toLowerCase() as ElectricalRole, replaced = change[2].toLowerCase() as ElectricalRole;
  const values = readCircuit(initial.report)?.values;
  const reading = electricalReading(change[3]);
  if (held === replaced || values?.[held] === undefined || values[replaced] === undefined || reading?.role !== replaced) return;
  values[replaced] = reading.value;
  const wanted = values.voltage === undefined ? "voltage drop" : values.current === undefined ? "current" : "resistance";
  return solveCircuit(values, wanted);
}

const rotation = new RegExp(String.raw`^at (${numeral}) (pinion|carrier|input|output)(?: shaft)? rpm, (.+)$`, "i");
const pulse = /^(?:(?:a|the) [\w -]{1,30} (?:repeats|occurs)|(?:i count|there is)) (once|twice|one pulse|two pulses) per (pinion|carrier|input|output)(?: shaft)? (?:turn|revolution)(?: in this example)?$/i;
function rotatingSystem(report: string, question: string): Result | undefined {
  const statements = report.split(/\.\s+/);
  const ratio = shaftTurnRelationship(statements.at(-1)!);
  const speed = rotation.exec(question);
  if (!ratio || !speed || statements.length > 2) return;
  const { numerator, denominator, rate } = ratio;
  const known = speed[2];
  if (rate <= 0 || !Number.isFinite(rate) || numerator === denominator || (known !== numerator && known !== denominator)) return;
  const other = known === numerator ? denominator : numerator;
  const motion = /^(?:what is|what's) (?:the )?(pinion|carrier|input|output)(?: shaft)? (?:speed|rpm)\?$/i.exec(speed[3]);
  const event = statements.length === 2 ? pulse.exec(statements[0]) : null;
  if (statements.length === 2 && (!event || /\b(?:maybe|might|sometimes|never|possibly|occasionally|not)\b/.test(statements[0]))) return;
  if (motion ? motion[1] !== other : !event || event[2] !== other || !/^what is the (?:repetition|event|pulse) rate per minute\?$/i.test(speed[3])) return;
  const rpm = parse(speed[1]);
  const otherSpeed = known === numerator ? rpm / rate : rpm * rate;
  const count = !motion && event && /^(twice|two)/i.test(event[1]) ? 2 : 1;
  if (rpm < 0) return;
  const explanation = `For each ${denominator} turn, the ${numerator} turns ${format(rate)} times. At ${format(rpm)} ${known} rpm the ${other} turns at ${format(otherSpeed)} rpm.`;
  if (motion) return quantity(otherSpeed, "rpm", explanation);
  const result = quantity(otherSpeed * count, "events/min", `${explanation} Each ${other} turn produces ${count === 1 ? "one event" : "two events"}.`);
  // A revolution count also expresses the event count only at one event per turn.
  return result && count === 1 ? { ...result, equivalentAnswers: [`${format(otherSpeed)} rpm`] } : result;
}

// Accept only a fixed ratio here. All measured speed and the requested
// shaft must come from the inquiry itself.
export function shaftSpeedFromReference(reference: string, inquiry: string): ConsumerGuidance | undefined {
  const ratio = reference.trim().replace(/\.$/, "").toLowerCase();
  if (!shaftTurnRelationship(ratio)) return;
  const result = rotatingSystem(ratio, inquiry.trim().toLowerCase());
  if (result) return { ...result, topic: "MEASUREMENT", urgency: "UNDETERMINED",
    detail: "Using the supplied shaft ratio. " + result.detail, sources: [] };
}

const pistonArea = new RegExp(String.raw`^(?:a |the )?(?:test |ideal |hydraulic |brake )?piston has (${numeral}) (square mm|mm²|mm\^2|square cm|cm²) (?:effective )?area$`, "i");
const pistonPressure = new RegExp(String.raw`^at (?:a |an )?(${numeral}) (n per square mm|n/mm²|mpa|kpa|bar) pressure (?:difference|differential), (?:what is|calculate) (?:the )?(?:ideal )?(?:hydraulic |piston )?force\?$`, "i");
function hydraulicPiston(report: string, question: string): Result | undefined {
  if (/\bmPa\b/.test(question)) return;
  const area = pistonArea.exec(report.toLowerCase()), pressure = pistonPressure.exec(question.toLowerCase());
  if (!area || !pressure) return;
  const areaMm2 = parse(area[1]) * (area[2].includes("cm") ? 100 : 1);
  const pressureMPa = parse(pressure[1]) * (pressure[2] === "kpa" ? 0.001 : pressure[2] === "bar" ? 0.1 : 1);
  if (areaMm2 <= 0 || pressureMPa < 0) return;
  return quantity(areaMm2 * pressureMPa, "N", `The ${format(pressureMPa)} N/mm² pressure difference acts on ${format(areaMm2)} mm² of effective area. Their product gives ideal piston force before friction or leverage.`);
}

function proportionalDamper(report: string, question: string): Result | undefined {
  if (!/^(?:a|the) (?:test |linear )?damper (?:resists movement in proportion to piston speed|has damping force proportional to (?:piston )?speed)$/.test(report)) return;
  const change = /^at (?:a )?(?:fixed|constant) damping coefficient, (doubling|halving|tripling|quadrupling) (?:the )?piston speed (?:does what to|has what effect on) (?:its |the )?(?:damping )?force magnitude\?$/.exec(question);
  if (!change) return;
  const result: Record<string, string> = { doubling: "Doubles", halving: "Halves", tripling: "Triples", quadrupling: "Quadruples" };
  return { title: `${result[change[1]]} it`, detail: "With a constant coefficient in this linear model, damping force magnitude changes by the same factor as piston speed." };
}

function openCircuit(report: string, question: string): Result | undefined {
  const [supply, returns, extra] = report.split(/\.\s+/);
  const load = /^(?:a |the |my )?(lamp|heater|motor)(?: socket)? has supply voltage$/.exec(supply);
  if (!load || !returns || extra !== undefined) return;
  const asksCurrent = new RegExp(String.raw`^what is the (?:ideal )?steady (?:${load[1]} )?current\?$`).test(question)
    || /^(?:does that (?:prove|mean) current is zero|can current (?:still )?flow)\?$/.test(question);
  if (!asksCurrent) return;
  if (/^(?:its |the |one )?(?:ground wire|return (?:wire|path)) is (?:broken|open),? but (?:a second|an alternate|another) (?:return|ground)(?: path)? (?:is|remains) (?:still )?connected$/.test(returns)) {
    return { title: "Check the alternate return", detail: "One return is open. The second return may still complete the load circuit. Its continuity and operating state are unknown, so the current cannot be determined from this report." };
  }
  if (!/^(?:the (?:specified )?diagram (?:places|shows) an open switch in the only return path|its only (?:return|ground) path is open)$/.test(returns)) return;
  return { title: "Zero current", detail: "Supply voltage is present, but the open return breaks the only conducting loop. In this ideal steady-state circuit the load current is 0 A." };
}

function splitCalculation(raw: string) {
  const stem = measurementQuestionStem(raw).trim().replace(/\s+/g, " ").replace(/[−–]/g, "-")
    .replace(/\?\s+(?:quantify (?:it|the (?:change|difference))|(?:give|tell) me the (?:margin|difference))\.?$/i, "?");
  // Direct questions can put both operands before a comma, or split the
  // observation and the requested quantity into separate sentences.
  const across = new RegExp(String.raw`^(?:with|i(?:['’]m reading| measured| measure| read)) (${numeral}\s*(?:mv|volts?|v)) across (?:a |an )?(${numeral})[ -]?(ohms?|Ω) (?:resistor|heater|load)[,.]\s+([^?!]+\?)$`, "i").exec(stem);
  if (across) return { report: `A load has ${across[2]} ${across[3]} across ${across[1]}`, question: across[4] };
  const split = stem.match(/^(.+)\.\s+([^!?]*\?)$/) ?? stem.match(/^(.+),\s+((?:what|how much)\b[^!?]*\?)$/i);
  if (split) return { report: split[1], question: split[2] };
}

function interpretTransmissionInquiry(inquiry: string, updates: readonly string[] = []) {
  return transmissionOutputTest(inquiry, updates) ?? shiftQualityComparison(inquiry, updates) ?? shiftDisturbanceInquiry(inquiry, updates);
}

function workshopComparison(report: string, question: string, updates: readonly string[] = []): ConsumerGuidance | undefined {
  const facts = report.toLowerCase(), ask = question.toLowerCase();
  const replies = updates.map(line => line.trim().toLowerCase().replace(/[.!]$/, "").replace(/[−–]/g, "-"));
  const validity = serviceTestSetup(facts, ask, replies);
  if (validity) return validity;
  const brake = brakePressureRelief(facts, ask, replies);
  if (brake) return brake;
  const reviewed = comparativeWorkshopInquiry(facts, ask, replies) ?? cylinderLeakReportInquiry(facts, ask, replies) ?? (!replies.length ? stationaryRotation(facts, ask) ?? coolingFanCommand(facts, ask) ?? unloadedPathReport(facts, ask) : undefined);
  if (reviewed) return { ...reviewed, topic: "MEASUREMENT" };
  const feedback = !replies.length && workshopDrivetrainFeedback(facts, ask);
  if (feedback) return { ...feedback, topic: "MEASUREMENT", urgency: "UNDETERMINED" };
  const result = workshopMeasuredLimits(facts, ask, replies) ?? linePressureRangeSelection(facts, ask, replies)
    ?? pistonRunningClearance(facts, ask, replies) ?? (!replies.length ? shaftVibrationOrder(facts, ask) : undefined)
    ?? brakeWearLimit(facts, ask, replies) ?? ventPerformanceChart(facts, ask, replies) ?? misfireWindowRate(facts, ask, replies)
    ?? (replies.length ? continueToeReading(facts, ask, replies) : undefined);
  if (result) return { ...result, topic: "MEASUREMENT", urgency: "UNDETERMINED", sources: [] };
}

export function continueEngineeringInvestigation(observations: readonly string[]): ConsumerGuidance | undefined {
  if (observations.length < 3) return;
  const balance = workshopQuantityBalance(observations[0], observations.slice(1));
  if (balance) return balance;
  const shift = interpretTransmissionInquiry(observations[0], observations.slice(1));
  if (shift) return shift;
  const supply = controllerSupplyInquiry(observations[0], observations.slice(1));
  if (supply) return supply;
  const fluid = transmissionFluidInquiry(observations[0], observations.slice(1));
  if (fluid) return fluid;
  const initial = splitCalculation(observations[0]);
  const result = initial && (workshopComparison(initial.report, initial.question, observations.slice(1)) ?? stopStartReserveInquiry(initial.report, initial.question, observations.slice(1))
    ?? terminalVoltageInquiry(initial.report, initial.question, ...observations.slice(1))
    ?? drivelineOperatingAngle(initial.report.toLowerCase(), initial.question.toLowerCase(), ...observations.slice(1))
    ?? transmissionSpeedRatio(initial.report.toLowerCase(), initial.question.toLowerCase(), ...observations.slice(1)));
  if (result) return { ...result, topic: "MEASUREMENT" };
}

export function continueEngineeringCalculation(message: string, previous: string): ConsumerGuidance | undefined {
  const paired = continuedWorkshopComparison(previous, message);
  if (paired) return engineeringCalculation(paired);
  const interpretation = interpretDiagnosticTest(message, previous);
  if (interpretation) return interpretation;
  const balance = workshopQuantityBalance(previous, [message]);
  if (balance) return balance;
  const shift = interpretTransmissionInquiry(previous, [message]);
  if (shift) return shift;
  const supply = controllerSupplyInquiry(previous, [message]);
  if (supply) return supply;
  const fluid = transmissionFluidInquiry(previous, [message]);
  if (fluid) return fluid;
  const complete = isSeriesConditionReply(message) ? completeMeasurementSeries : isInstrumentConvention(message) ? completeInstrumentReading
    : isTestObservationReply(message) ? completeSpecifiedTest : undefined;
  const prior = splitCalculation(previous);
  if (!prior) return;
  const report = prior.report.toLowerCase(), question = prior.question.toLowerCase();
  if (!message.includes("?") && /\bratio\b/.test(question) && unmatchedShaftRatio(report, question)) {
    // A fresh paired capture can answer the prior ratio question. Never fill
    // one half of the new sample with a reading from the discarded runs.
    const replacement = transmissionSpeedRatio(message.toLowerCase().trim().replace(/[.!]$/, ""), "what is the measured ratio?");
    if (replacement) return { ...replacement, topic: "MEASUREMENT" };
  }
  const comparison = workshopComparison(report, question, [message]);
  if (comparison) return comparison;
  const revised = complete?.(report, question, message) ?? completeMisfireExchange(report, question, message)
    ?? completeCrankingSupply(report, question, message) ?? condenserAir(report, question, message) ?? compressionInquiry(report, question, message) ?? terminalVoltageInquiry(prior.report, prior.question, message)
    ?? stopStartReserveInquiry(prior.report, question, [message]) ?? clutchApplyInquiry(prior.report, question, message) ?? shiftControlInquiry(report, question, message) ?? transmissionMonitor(report, question, message) ?? drivelineOperatingAngle(report, question, message) ?? transmissionSpeedRatio(report, question, message) ?? transmissionServiceInquiry(`${report}. ${question}`, message) ?? wheelGeometry(report, question, message) ?? revisedCircuit(previous, message);
  if (revised) return { topic: "MEASUREMENT", urgency: "UNDETERMINED", sources: [], ...revised };
}

export function engineeringCalculation(raw: string, previous?: string): ConsumerGuidance | undefined {
  raw = continuedWorkshopComparison(previous, raw) ?? raw;
  const qualitative = qualitativeIdleTrimInquiry(raw) ?? outletSelectionInquiry(raw);
  if (qualitative) return qualitative;
  const charge = ventTemperatureChargeInquiry(raw);
  if (charge) return charge;
  const localization = crankingLeakLocalization(raw);
  if (localization) return localization;
  const timing = intakeClosingExplanation(raw);
  if (timing) return timing;
  const balance = workshopQuantityBalance(raw);
  if (balance) return balance;
  const shift = (previous ? interpretTransmissionInquiry(previous, [raw]) : undefined) ?? interpretTransmissionInquiry(raw);
  if (shift) return shift;
  const supply = controllerSupplyInquiry(raw) ?? (previous ? controllerSupplyInquiry(previous, [raw]) : undefined);
  if (supply) return supply;
  const fluid = (previous && !raw.includes("?") ? transmissionFluidInquiry(previous, [raw]) : undefined) ?? transmissionFluidInquiry(raw);
  if (fluid) return fluid;
  const feedback = commandResponseInquiry(raw);
  if (feedback) return { topic: "MEASUREMENT", urgency: "UNDETERMINED", sources: [], ...feedback };
  const input = splitCalculation(raw);
  if (!input) return interpretDiagnosticTest(raw, previous) ?? (previous ? continueEngineeringCalculation(raw, previous) : undefined);
  const { report, question } = input;
  const normalized = report.toLowerCase(), ask = question.toLowerCase();
  const comparison = rotorMachiningScope(report, question) ?? workshopComparison(report, question) ?? unmatchedOperatingPoint(report, question);
  if (comparison) return comparison;
  const result = timedVolumeCalculation(report, question) ?? interpretMeasurementSeries(normalized, ask) ?? resistiveCircuit(report, question) ?? rotatingSystem(normalized, ask) ?? linkedShaftSpeed(normalized, ask)
    ?? hydraulicPiston(report, question) ?? proportionalDamper(normalized, ask) ?? openCircuit(normalized, ask)
    ?? stopStartReserveInquiry(report, ask) ?? clutchApplyInquiry(report, ask) ?? shiftControlInquiry(normalized, ask) ?? transmissionMonitor(normalized, ask) ?? drivelineOperatingAngle(normalized, ask) ?? transmissionSpeedRatio(normalized, ask) ?? condenserAir(normalized, ask) ?? compressionInquiry(normalized, ask) ?? terminalVoltageInquiry(report, question) ?? transmissionServiceInquiry(`${normalized}. ${ask}`)
    ?? wheelGeometry(normalized, ask) ?? misfireExchange(normalized, ask) ?? crankingControllerSupply(normalized, ask) ?? specifiedTestCondition(normalized, ask) ?? mechanicalAdjustment(normalized, ask) ?? signedInstrumentReading(normalized, ask) ?? describeOrderedReadings(report, question) ?? localizationEvidence(report, question) ?? interpretDiagnosticTest(raw);
  if (result) return { topic: "MEASUREMENT", urgency: "UNDETERMINED", sources: [], ...result };
}
