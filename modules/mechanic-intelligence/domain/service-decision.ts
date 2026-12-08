// These decisions come from a validated measurement. Choices can express a
// decision in other words, but they cannot introduce operands or repair advice.
export type ServiceDecision =
  | { kind: "LIMIT"; quantity: string; bound: "maximum" | "minimum"; relation: "above" | "below" | "at"; singleBound: boolean }
  | { kind: "RECHECK_LEVEL"; fluid: "ATF" | "UNSPECIFIED"; low: number; high: number; unit: "c" | "f" };

export function measuredLimitDecision(quantity: string, value: number, low: number, high: number): ServiceDecision | undefined {
  const singleBound = !Number.isFinite(low) || !Number.isFinite(high);
  if (value >= high) return { kind: "LIMIT", quantity, bound: "maximum", relation: value === high ? "at" : "above", singleBound };
  if (value <= low) return { kind: "LIMIT", quantity, bound: "minimum", relation: value === low ? "at" : "below", singleBound };
}

const namedLimit = /^(?:the )?(.+?) (?:already )?(exceeds|is above|is over|falls below|is below|equals|is exactly on|is at) (?:the |its )?(?:(?:specified|stated|marked|supplied) )?(?:(.+?) )?(limit|maximum|minimum)$/;
const fluidLevel = "(?:(?:transmission fluid|fluid|atf)[- ])?level";
const recheck = `(?:(?:repeat|redo) the ${fluidLevel} check|recheck the ${fluidLevel}|the ${fluidLevel} (?:needs to|must) be (?:checked|rechecked))`;
const temperatureWindow = "(?:in|within|inside) the (?:specified|stated|prescribed) (?:temperature )?(?:range|window)";
const recheckWithinWindow = new RegExp(`^${recheck} ${temperatureWindow}$`);
const value = String.raw`([+-]?(?:\d+(?:\.\d+)?|\.\d+))`;
const unit = String.raw`(?:(?:degrees?\s*|°\s*)?([cf]))`;
const recheckAtInterval = new RegExp(String.raw`^${recheck} (?:between|within) ${value}\s*${unit}?\s*(?:and|to|–)\s*${value}\s*${unit}$`);

export function expressesServiceDecision(option: string, decision: ServiceDecision) {
  const text = option.trim().toLowerCase().replace(/[.!]$/, "");
  if (decision.kind === "RECHECK_LEVEL") {
    if (decision.fluid === "UNSPECIFIED" && /\b(?:atf|transmission)\b/.test(text)) return false;
    if (recheckWithinWindow.test(text)) return true;
    const interval = recheckAtInterval.exec(text);
    return Boolean(interval && Number(interval[1]) === decision.low && Number(interval[3]) === decision.high
      && (interval[2] ?? interval[4]) === decision.unit && interval[4] === decision.unit);
  }
  const match = namedLimit.exec(text);
  if (!match) return false;
  const [, subject, verb, limitQuantity, bound] = match;
  const names = decision.quantity === "drum inside diameter" ? [decision.quantity, "inside diameter", "diameter"] : [decision.quantity];
  if (subject !== "it" && !names.includes(subject)) return false;
  if (limitQuantity && !names.includes(limitQuantity)) return false;
  // "The limit" has an unambiguous referent only for a one-sided criterion.
  if (bound === "limit" ? !decision.singleBound : bound !== decision.bound) return false;
  const relation = /below/.test(verb) ? "below" : /exceeds|above|over/.test(verb) ? "above" : "at";
  return relation === decision.relation;
}
