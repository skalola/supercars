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
  const definition = /\bwhat (?:does (\S+) (?:stand for|mean|measure|describe)|(?:physical )?quantity does (\S+) (?:measure|describe))$/i.exec(question);
  if (definition) {
    const unit = canonicalUnit(definition[1] ?? definition[2]);
    if (unit && names[unit]) return {title:names[unit],detail:
      unit === "rpm" ? "RPM means revolutions per minute. It measures rotational speed." :
      `${unit} means ${names[unit]}. It is a unit of ${units[unit]}.`};
  }
  if (/\b(?:photo|picture|drawing|diagram)\b/i.test(text) &&
      /\b(?:does|can|is)\b.*\b(?:prove|proof|establish|show|confirm)\b/i.test(question) &&
      /\b(?:supported by|resting on|secured on)\b/i.test(question) &&
      /\b(?:jack|ramp|stand|lift)s?\b/i.test(text))
    return {title:"Vehicle support is unverified",detail:"A picture of the equipment alone cannot establish that it is carrying this vehicle. Verify the actual support and its placement before anyone goes underneath."};
}
