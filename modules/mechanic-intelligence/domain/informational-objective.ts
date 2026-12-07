import { engineeringObservationState, isRatedObservation } from "./engineering-perception";
import { assessInstrumentComparison } from "./instrument-comparison";
import { extremumDependency, recordedStatistic } from "./measurement-evidence";
import { canonicalUnit, units } from "./engineering-units";

const names: Record<string,string> = {
  rpm:"revolutions per minute", psi:"pounds per square inch", kPa:"kilopascals",
  MPa:"megapascals", Pa:"pascals", V:"volts", mV:"millivolts", A:"amperes",
  mA:"milliamperes", W:"watts", kW:"kilowatts", N:"newtons", mm:"millimetres",
  "Ω":"ohms", "N·m":"newton metres",
};

// Bind the final question, so a numerical value in the preceding description
// does not turn a definition into a request for a calculation.
export function informationalObjective(text: string) {
  const question = text.trim().replace(/[?.!]+$/, "").split(/[?!;]|\.(?!\d)/).at(-1) ?? "";
  const report = text.slice(0, text.lastIndexOf(question));
  const comparison = assessInstrumentComparison(report, question);
  if (comparison) return comparison;
  // Classify the assertion independently of candidate numbers in the question.
  if (/\b(?:nameplate|rating|stamped|engraved|cast number|part number)\b/i.test(report)) {
    const recorded = engineeringObservationState([report]).active;
    const operatingCurrent = /\b(?:actually|running|operating|measured)\b/i.test(question) && /\b(?:draw|current|amps?)\b/i.test(question);
    if (operatingCurrent && recorded.length && recorded.every(r => units[r.unit] === "current" && isRatedObservation([report], r)))
      return {title:"Operating current is unverified", detail:"The marked current is a rating. Establish actual current through the same component under the stated operating condition."};
    if (!recorded.length && /\d/.test(report) && /\b(?:identify|establish|mean|prove|tell)\b/i.test(question) && /\b(?:mass|weight|kilograms?|kg)\b/i.test(question))
      return {title:"The marking does not establish mass",detail:"Identify the part and obtain its documented mass, or weigh the component on a suitable scale. A number without a unit or documented meaning cannot establish its mass."};
  }
  const recorded = recordedStatistic(text);
  if (recorded) return recorded;
  const dependency = extremumDependency(text);
  if (dependency) return {title:`The ${dependency.statistic} ${dependency.quantity} is undetermined`,
    detail:`A ${dependency.observed} does not establish the ${dependency.statistic} ${dependency.quantity}. Obtain ${dependency.required}.` +
      (/\bfault|failed component/i.test(question) ? " Identifying the fault also requires evidence from the affected circuit." : "")};
  const definition = /\bwhat (?:does (\S+) (?:stand for|mean|measure|describe)|(?:physical )?quantity does (\S+) (?:measure|describe))$/i.exec(question);
  if (definition) {
    const unit = canonicalUnit(definition[1] ?? definition[2]);
    if (unit && names[unit]) return {title:names[unit],detail:
      unit === "rpm" ? "RPM means revolutions per minute. It measures rotational speed." :
      `${unit} means ${names[unit]}. It is a unit of ${units[unit]}.`};
  }
  const asksForInference = /\b(?:does|can|is|would)\b.*\b(?:prove|proof|establish|show|confirm|mean)\b/i.test(question);
  if (!asksForInference) return;
  if (/\b(?:photographs?|photos?|pictures?|drawings?|diagrams?)\b/i.test(text) &&
      /\b(?:supported by|resting on|secured on)\b/i.test(question) &&
      /\b(?:jack|ramp|stand|lift)s?\b/i.test(text))
    return {title:"Vehicle support is unverified",detail:"A picture of the equipment alone cannot establish that it is carrying this vehicle. Verify the actual support and its placement before anyone goes underneath."};
  // Indicators describe a system condition. Attribution to an individual part
  // requires an independent observation of that part performing its function.
  const evidence = /\b(?:warning|indicator|light|alert)\b/i.test(text);
  const claim = /\b(?:failed|defective|faulty|broken|stuck|bad)\b/i.test(question);
  if (!evidence || !claim) return;
  const cooling = /\b(?:coolant|temperature|overheat(?:ing)?)\b/i.test(text);
  if (!cooling) return;
  const tests = [
    [/\bthermostat\b/i, "thermostat", "its opening behavior against the vehicle's temperature specification"],
    [/\b(?:coolant|water) pump\b/i, "coolant pump", "pump operation and coolant circulation under the specified test conditions"],
    [/\b(?:radiator|cooling) fan\b/i, "cooling fan", "the requested fan state against actual fan operation"],
  ] as const;
  const matches = tests.filter(([pattern]) => pattern.test(question));
  if (matches.length !== 1) return;
  const [, component, check] = matches[0];
  return {title:"The warning alone does not identify the failed part",
    detail:`A temperature warning alone cannot establish that the ${component} failed. Verify actual coolant temperature, then compare ${check} before attributing the warning to that component.`};
}
