import type { ConsumerGuidance } from "./consumer-guidance";
import { oilPressureWarningGuidance } from "./vehicle-urgent-guidance";
import { numeral } from "./measurement-quantity";

type Reply = Pick<ConsumerGuidance, "title" | "detail" | "question"> & Partial<Pick<ConsumerGuidance, "urgency" | "sources">>;
const valueOf = (raw: string) => Number(raw.replaceAll(",", ""));
const evidenceQuestion = /^(?:what (?:does (?:this|that|the evidence) (?:show|establish|tell (?:me|us))|can (?:i|we) conclude)|which (?:result|conclusion) is supported)\?$/;
const percent = String.raw`(${numeral})\s*(?:%|percent)`;
const actuator = "egr|throttle|blend door|wastegate";
const requested = new RegExp(String.raw`^(?:the )?(${actuator}) (?:position )?(?:command|request|target) (?:is|was) ${percent}$`);
const issued = new RegExp(String.raw`^(?:(?:the )?(?:controller|scan tool)|i|we) (?:commands?|commanded|requests?|requested|set) (?:the )?(${actuator}) (?:at|to) ${percent}$`);
const feedback = new RegExp(String.raw`^(?:independent|verified) (?:(${actuator}) )?position feedback (?:is|was|remains at|reads) ${percent}$`);
const witnessed = new RegExp(String.raw`^(?:external observation confirms|i (?:saw|watched)|we (?:saw|watched)|a direct measurement (?:shows|showed)) (?:that )?(?:the )?(${actuator}|door|valve) (?:stays? at|stayed at|holds? at|held at|remain(?:s|ed)? at|at|is at|was at) ${percent}$`);

const event = "at the same (?:instant|time)|during the same (?:sweep|command)|on the (?:next|previous) sweep|during a different (?:sweep|command)|at a different time";
const leadingEvent = new RegExp(`^(${event}), (.+)$`);
const trailingEvent = new RegExp(`^(.+) (${event})$`);

function positionCheck(target: string, actual: string, question: string): Reply | undefined {
  const asksDifference = /^(?:what is the (?:disagreement|difference)|how far apart are (?:they|the readings)) in percentage points\?$/.test(question);
  if (!asksDifference && !evidenceQuestion.test(question) && !/^does (?:the )?(?:actual position|feedback) match (?:the )?(?:request|command)\?$/.test(question)) return;
  const command = requested.exec(target) ?? issued.exec(target);
  if (!command) return;
  const leading = leadingEvent.exec(actual);
  const trailing = leading ? null : trailingEvent.exec(actual);
  const timing = leading?.[1] ?? trailing?.[2];
  const observation = leading?.[2] ?? trailing?.[1] ?? actual;
  const reading = feedback.exec(observation) ?? witnessed.exec(observation);
  if (!reading) {
    if (/\b(?:screen|display|scan[- ]tool target|target channel)\b/.test(observation)) {
      return { title: "Verify the physical position", detail: `The target gives the requested ${command[1]} position.`,
        question: "What did a direct observation or independent position measurement show during that command?" };
    }
    return;
  }
  // "Door" can refer to the one blend door. A bare "valve" is ambiguous.
  const observedPart = reading[1] === "door" ? "blend door" : reading[1];
  if (observedPart && observedPart !== command[1]) return;
  const wanted = valueOf(command[2]), seen = valueOf(reading[2]);
  if (!(wanted >= 0 && wanted <= 100 && seen >= 0 && seen <= 100)) return;
  if (timing && !/\bsame\b/.test(timing)) {
    return { title: "Compare feedback from the same command",
      detail: `The observed ${command[1]} position belongs to a different operating event.`,
      question: `What independent position feedback was recorded during the ${wanted}% command?` };
  }
  const difference = Number(Math.abs(wanted - seen).toPrecision(12));
  const part = ({ "blend door": "door", egr: "EGR" } as Record<string, string>)[command[1]] ?? command[1];
  return { title: asksDifference ? `${difference} percentage points` : `Actual ${part} position ${difference ? "differs from" : "matches"} its request`,
    detail: `The request is ${wanted}% and the observed position is ${seen}%, a difference of ${difference} percentage points. These readings alone cannot identify an actuator fault or establish response delay.` };
}

const rpm = String.raw`(?:idle|${numeral}\s*rpm)`;
const temperature = String.raw`(?:hot|cold|warm) (?:engine )?oil|(?:the )?(?:engine )?oil (?:at |is |was )?(?:hot|cold|warm|[+-]?(?:\d+(?:\.\d+)?|\.\d+)\s*(?:degrees?\s*|°\s*)?[cf])`;
const operatingPoint = new RegExp(String.raw`^(${temperature})(?: at | and (?:the engine (?:at )?)?)(${rpm})$`);
function oilConditions(text: string) {
  const point = operatingPoint.exec(text);
  if (!point) return;
  const speed = point[2] === "idle" ? "idle" : valueOf(point[2].replace(/\s*rpm$/, ""));
  if (typeof speed === "number" && !(Number.isFinite(speed) && speed > 0)) return;
  const word = /\b(hot|cold|warm)\b/.exec(point[1]);
  const degrees = /([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*(?:degrees?\s*|°\s*)?([cf])$/.exec(point[1]);
  let temp: number | string;
  if (word) temp = word[1];
  else if (degrees) temp = degrees[2] === "c" ? Number(degrees[1]) : (Number(degrees[1]) - 32) * 5 / 9;
  else return;
  if (typeof temp === "number" && !Number.isFinite(temp)) return;
  return { temp, speed, description: text };
}
const oilRequirement = /^(?:(?:the|our|my) )?(?:(?:specified |engine )?oil[- ]pressure (?:comparison|check|test|procedure|specification) (?:requires|calls for|specifies)|(?:manual|procedure) (?:specifies|requires) (?:checking )?oil pressure with) (.+)$/;
const gaugeReading = String.raw`(?:i (?:measured|recorded)|we (?:measured|recorded)|(?:the )?(?:oil pressure|gauge) (?:reads?|was|showed)) (${numeral})\s*(psi|kpa|bar)`;
const readingFirst = new RegExp(String.raw`^${gaugeReading} with (.+)$`);
const conditionsFirst = new RegExp(String.raw`^(?:at|with) (.+?),? ${gaugeReading}$`);
const shortOilRecord = /^(?:only )?an? (hot|warm|cold) idle (?:reading|measurement) (?:is|was) recorded$/;
function oilObservation(text: string) {
  const shorthand = shortOilRecord.exec(text);
  if (shorthand) return { point: oilConditions(`${shorthand[1]} oil at idle`) };
  const first = readingFirst.exec(text), last = conditionsFirst.exec(text);
  const values = first?.slice(1) ?? (last && [last[2], last[3], last[1]]);
  if (!values) return;
  const [pressure, unit, state] = values;
  const value = valueOf(pressure);
  if (!Number.isFinite(value) || value < 0) return;
  const point = oilConditions(state.replace(/^(cold|warm|hot) idle$/, "$1 oil at idle"));
  return { point, value, label: `${value} ${unit === "kpa" ? "kPa" : unit}` };
}
function oilPressureCheck(target: string, actual: string, question: string): Reply | undefined {
  if (!/^(?:(?:which|what) (?:observation|reading|measurement) (?:is missing|is needed|do (?:i|we) need)|does (?:this|that|the reading) (?:meet|match) the (?:specified |test )?conditions|can (?:i|we) use (?:this|that) reading)\?$/.test(question)) return;
  const spec = oilRequirement.exec(target);
  const required = spec && oilConditions(spec[1]);
  if (!required) return;
  const observation = oilObservation(actual);
  const measured = observation?.point;
  if (!measured) {
    if (observation) return { title: "Confirm the oil-pressure test conditions", detail: `The service comparison specifies ${required.description}.`,
      question: "What were the oil temperature and engine speed when that pressure was measured?" };
    return;
  }
  if (observation.value === 0) return oilPressureWarningGuidance;
  const sameTemp = typeof required.temp === "number" && typeof measured.temp === "number"
    ? Math.abs(required.temp - measured.temp) < 1e-9 : required.temp === measured.temp;
  const matches = sameTemp && required.speed === measured.speed;
  return { title: matches ? "The reading meets the stated test conditions" : "Oil pressure at the specified temperature and speed",
    detail: `The procedure calls for ${required.description}. The reported reading${observation.label ? ` of ${observation.label}` : ""} was taken with ${measured.description}. ` +
      (matches ? "Assess the measured pressure against the applicable pressure specification." : "A pressure reading at the specified operating point is still needed for the comparison.") };
}

const valveName = "(?:purge |vent |evap purge |evap vent )?valve";
const power = "(?:unpowered|de-?energized|powered|energized|power (?:removed|applied)|power (?:off|on))";
const sealSpec = new RegExp(String.raw`^(?:(?:during|in) (?:a|the) (?:evap|vapou?r system) test,? )?(?:(?:the|a) )?(${valveName}) (?:is (?:specified|required) to|should|must) seal (?:when|while|with) (${power})$`);
const flowReport = new RegExp(String.raw`^((?:flow|air) (?:still )?(?:continues|passes)|(?:there is )?no flow|no (?:air|flow) passes) (?:across|through) (?:the |this )?(isolated )?(${valveName}) (?:with|while|when) (${power})$`);
const initialPowerState = new RegExp(String.raw`^(?:with|while|when) (${power}),? (.+)$`);
const prescribedConditions = / under the (?:specified|prescribed) test conditions$/;
const testedPower = (state: string) => ["powered", "energized", "power applied", "power on"].includes(state);
function sealingCheck(target: string, actual: string, question: string): Reply | undefined {
  if (!evidenceQuestion.test(question) && !/^did (?:it|the valve) (?:pass|meet) the (?:seal|sealing) (?:test|check)\?$/.test(question)) return;
  const spec = sealSpec.exec(target);
  if (!spec) return;
  const report = actual.replace(prescribedConditions, "");
  const powerFirst = initialPowerState.exec(report);
  const observed = flowReport.exec(powerFirst ? `${powerFirst[2]} with ${powerFirst[1]}` : report);
  if (!observed || (observed[3] !== "valve" && observed[3].replace(/^evap /, "") !== spec[1].replace(/^evap /, ""))) return;
  if (!observed[2] || testedPower(spec[2]) !== testedPower(observed[4])) {
    return { title: "Match the valve and power state to the sealing test", detail: `The stated requirement is for the ${spec[1]} to seal with power ${testedPower(spec[2]) ? "applied" : "removed"}.`,
      question: "Was the flow measured across that isolated valve in the specified power state?" };
  }
  if (/\bno\b/.test(observed[1])) {
    if (!prescribedConditions.test(actual)) return { title: "Confirm the sealing test conditions", detail: "No flow was observed in the stated power state.",
      question: "Was the specified test pressure or vacuum applied in the prescribed direction for the required interval?" };
    return { title: "It met the stated sealing check", detail: "No flow was observed across the isolated valve in the required power state under the specified test conditions." };
  }
  return { title: "It failed the stated sealing check", detail: `Flow continued across the isolated ${observed[3]} in the state specified to seal. This finding applies to that reported check. Verify the vehicle-specific test setup before a repair decision.` };
}

export function specifiedTestCondition(report: string, question: string) {
  const statements = report.split(/\.\s+|;\s*/);
  if (statements.length !== 2) return;
  const [requirement, observed] = statements;
  return positionCheck(requirement, observed, question) ?? oilPressureCheck(requirement, observed, question) ?? sealingCheck(requirement, observed, question);
}

// Reuse the previously stated requirement, never an old actual reading. The
// new observation must independently establish part, conditions and result.
const linkedObservation = /^(for the same valve(?: test)?|during that command|for the same oil[- ]pressure test), (.+?)[.!]?$/i;
export function isTestObservationReply(message: string) {
  return linkedObservation.test(message.trim());
}
export function completeSpecifiedTest(report: string, question: string, message: string) {
  const link = linkedObservation.exec(message.trim().toLowerCase());
  const [requirement, observed, extra] = report.split(/\.\s+|;\s*/);
  if (!link || !observed || extra !== undefined) return;
  const interpret = link[1].includes("valve") ? sealingCheck : link[1].includes("command") ? positionCheck : oilPressureCheck;
  if (interpret(requirement, observed, question)?.question) return interpret(requirement, link[2], question);
}
