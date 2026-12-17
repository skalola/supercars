import { numeral } from "./measurement-quantity";
import { comparisonRequest, separateReadingContext } from "./workshop-reading-context";
import { inspectWorkshopFields, type FieldReader } from "./workshop-evidence-fields";

type Operands = { low: number; high: number; unit: string };
type Measurement = { value: number; unit: string; basis: string };
const quantity = `(${numeral})`;
const interval = `${quantity}\\s*(?:to|through|-)\\s*${quantity}`;
const temperature = String.raw`°\s*([cf])`;
const valueOf = (text: string) => Number(text.replaceAll(",", ""));
const rounded = (n: number) => Number(n.toPrecision(10));

type LimitCheck = {
  inquiry: RegExp;
  sample: FieldReader;
  missing?: readonly [string, string];
  reference: RegExp;
  measure: (match: RegExpExecArray) => Measurement | undefined;
  limits: (match: RegExpExecArray) => Operands;
  scope: string;
  sameContext?: (reading: RegExpExecArray, spec: RegExpExecArray) => boolean;
};

const outlet = "(?:cent(?:er|re)[ -]vent|vent outlet)";
const card = "(?:(?:the|our) )?(?:shop test card|test card|service chart|service sheet|manual)";
const namedTemperature = new RegExp(`^(?:(?:my|the|our) (?:calibrated )?(?:temperature )?probe (?:there|at the ${outlet})|(?:the )?${outlet}(?: temperature)?) (?:stabili[sz]ed at|measured|reads?|was|is) ${quantity}\\s*${temperature}$`);
const scopedTemperature = new RegExp(`^(?:(?:(?:i|we) (?:measured|read|recorded))|(?:my|our|the) (?:calibrated )?(?:temperature )?probe (?:read[s]?|measured|stabili[sz]ed at)) ${quantity}\\s*${temperature}$`);
const vent: LimitCheck = {
  inquiry: /^(?:how does (?:this|that) compare|is (?:the |this )?(?:reading|temperature|vent) (?:within|inside|above|below)|how (?:far|much) (?:above|below|warmer|colder))\b/,
  sample: text => {
    const scoped = separateReadingContext(text, { outlet: new RegExp(`\\bat (?:the )?${outlet}\\b`) });
    if (scoped?.values.has("outlet")) return scopedTemperature.exec(scoped.body);
    return namedTemperature.exec(text);
  },
  missing: ["What temperature did the probe read at the center vent under those conditions?", "What center-vent range does the applicable chart give for those test conditions?"],
  reference: new RegExp(`^${card} for (?:these|the) (?:exact |specified |same )?(?:test )?conditions (?:calls for|lists|specifies|gives) ${interval}\\s*${temperature} at the ${outlet}$`),
  measure: m => ({ value: valueOf(m[1]), unit: "°" + m[2].toUpperCase(), basis: "The measured outlet temperature" }),
  limits: m => ({ low: valueOf(m[1]), high: valueOf(m[2]), unit: "°" + m[3].toUpperCase() }),
  scope: "This checks cooling performance under the stated conditions. A vent temperature alone cannot identify the failed component.",
};

// A dimensional fit or a limit for the opposite side cannot establish the
// applicable machining procedure for an unidentified rotor.
export function rotorMachiningScope(report: string, question: string) {
  if (!/\b(?:machin(?:e|ing)|resurfac(?:e|ing)|refinish(?:ing)?)\b/i.test(question) ||
      !/\b(?:minimum thickness|discard (?:limit|thickness)|machining (?:limit|specification)|refinish thickness)\b/i.test(report)) return;
  const disc = /\b(left|right|front|rear) (?:replacement |brake )?(?:rotor|disc|disk)\b/gi;
  const sources = new Set(Array.from(report.matchAll(disc), match => match[1].toLowerCase()));
  const targets = new Set(Array.from(question.matchAll(disc), match => match[1].toLowerCase()));
  const [source] = sources, [target] = targets;
  const opposite: Record<string,string> = {left:"right", right:"left", front:"rear", rear:"front"};
  if (sources.size !== 1 || targets.size !== 1 || opposite[source] !== target ||
      !new RegExp(`\\b(?:${target} (?:replacement |brake )?(?:rotor|disc|disk) (?:of (?:unknown|unverified) (?:identity|part number)|(?:is |was )?(?:unidentified|not identified)|with no part number)|(?:unknown|unidentified) ${target} (?:brake )?(?:rotor|disc|disk))\\b`, "i").test(report + " " + question)) return;
  return {topic:"MEASUREMENT" as const, urgency:"UNDETERMINED" as const, testComparisonStatus:"INCOMPARABLE" as const,
    title:"Verify the machining specification for the fitted rotor",
    detail:`The ${source} rotor’s limit cannot authorize machining the unidentified ${target} rotor. Identify the fitted ${target} rotor and check its manufacturer's service procedure for permission to resurface and the required finished thickness. A discard thickness alone does not establish a machining allowance.`, sources:[]};
}

const rotorExtrema = new RegExp(`^(?:(?:[2-9]|[1-9]\\d+|two|three|four|five|six|seven|eight) equally spaced (?:micrometer|thickness) readings on (?:this|the) rotor|(?:the )?(?:measured )?rotor thickness(?: readings| measurements)?) (?:ran|ranged|varied) from ${interval}\\s*(mm|inches)$`);
const rotor: LimitCheck = {
  inquiry: /^(?:how (?:far|much) (?:over|under|above|below)|(?:is|does) (?:the |this )?(?:variation|reading) |what (?:is|was) the (?:thickness variation|margin))\b/,
  sample: text => {
    const scoped = separateReadingContext(text, { radius: /\b(?:measured |all )?at (?:one|the same) radius\b/ });
    return scoped?.values.has("radius") ? rotorExtrema.exec(scoped.body) : undefined;
  },
  missing: ["What were the lowest and highest measured thicknesses at one radius on this rotor?", "What maximum thickness variation does the service sheet allow for this rotor?"],
  reference: new RegExp(`^(?:the )?(?:specified |permitted |allowed )?(?:maximum (?:allowed |permitted )?(?:rotor )?thickness variation|(?:rotor )?thickness variation limit) (?:is|was) ${quantity}\\s*(mm|inches)$`),
  measure: m => {
    const low = valueOf(m[1]), high = valueOf(m[2]);
    if (low <= 0 || high < low) return;
    return { value: rounded(high - low), unit: m[3], basis: `Maximum minus minimum thickness (${high} − ${low})` };
  },
  limits: m => ({ low: 0, high: valueOf(m[1]), unit: m[2] }),
  scope: "This checks thickness variation. Runout and minimum service thickness require their own measurements.",
};

// A stated variation is already a difference. It can be compared with a
// variation limit, but it cannot supply either absolute thickness endpoint.
const reportedVariation: LimitCheck = {
  inquiry: /^(?:does (?:it|this|that) pass (?:the )?(?:thickness )?variation check|is (?:this |the )?(?:thickness )?variation (?:within|above|below))\b/,
  sample: new RegExp(`^(?:the |this )?(?:(?:front|rear|left|right) )?(?:brake )?(?:rotor|disc) (?:has a measured|shows a measured) thickness variation of ${quantity}\\s*(mm|inches)$`),
  reference: new RegExp(`^(?:the )?(?:service limit|maximum (?:allowed )?thickness variation) for (?:that|this|the same) (?:rotor|disc) is ${quantity}\\s*(mm|inches)$`),
  measure: m => valueOf(m[1]) >= 0 ? {value:valueOf(m[1]), unit:m[2], basis:"The measured thickness variation"} : undefined,
  limits: m => ({low:0, high:valueOf(m[1]), unit:m[2]}),
  scope: "This comparison uses the stated limit as the maximum variation for this rotor. To assess remaining service thickness, measure the rotor at its thinnest specified inspection point and compare that absolute thickness with the minimum service thickness for the fitted rotor.",
};

const toe: LimitCheck = {
  inquiry: /^(?:are we (?:inside|within) (?:it|the range)|is (?:the )?total toe (?:in range|within spec))\?$/,
  sample: new RegExp(`^(?:the )?alignment (?:printout|sheet|report) in degrees: (left|right) (front|rear) toe ${quantity}, (left|right) (front|rear) toe ${quantity}$`),
  reference: new RegExp(`^(?:the )?(?:spec|range|specification) on this sheet is for total (front|rear) toe, ${interval}$`),
  sameContext: (m, s) => m[1] !== m[4] && m[2] === m[5] && m[2] === s[1],
  measure: m => ({ value: rounded(valueOf(m[3]) + valueOf(m[6])), unit: "°",
    basis: `Total ${m[2]} toe (${m[3]}° + ${m[6]}°)` }),
  limits: m => ({ low: valueOf(m[2]), high: valueOf(m[3]), unit: "°" }),
  scope: "This compares the signed sum against the total-toe range on the same alignment report.",
};

// Bind every statement exactly once. A chart row cannot supply an observed
// value, and extra statements can change the instrument, location or test setup.
export function workshopMeasuredLimits(report: string, question: string, updates: readonly string[] = []) {
  for (const check of [rotor, reportedVariation, vent, toe]) {
    if (!check.inquiry.test(question) && !(check.missing && comparisonRequest.test(question))) continue;
    const fields = [{ pattern: check.sample, source: "reading" }, { pattern: check.reference, source: "reference" }] as const;
    let bound = inspectWorkshopFields(report, fields);
    let completedMissing = false;
    if (bound.status === "missing-fields" && bound.missing.length === 1 && check.missing) {
      const index = bound.missing[0];
      if (!updates.length) return { title: "Complete the measurement comparison",
        detail: index ? "The observed reading is available." : "The applicable limit is available.",
        question: check.missing[index] };
      if (updates.length !== 1) continue;
      bound = inspectWorkshopFields(report + ". " + updates[0], fields);
      completedMissing = true;
    }
    if (bound.status !== "bound") continue;
    const [sample, spec] = bound.captures;
    if (check.sameContext && !check.sameContext(sample, spec)) continue;
    let measured = check.measure(sample);
    const limits = check.limits(spec);
    if (!measured || limits.low > limits.high
      || ![measured.value, limits.low, limits.high].every(Number.isFinite)) continue;
    if (updates.length && !completedMissing) {
      if (updates.length !== 1 || measured.unit === limits.unit) continue;
      if (check === rotor) {
        const capture = typeof check.sample === "function" && check.sample(updates[0]);
        const revised = capture && check.measure(capture);
        if (!revised || revised.unit !== limits.unit || !Number.isFinite(revised.value)) continue;
        measured = revised;
      } else {
        const corrected = new RegExp(`^${quantity}\\s*(°[cf]|mm|inches)$`, "i").exec(updates[0]);
        if (!corrected || corrected[2].toLowerCase() !== limits.unit.toLowerCase() || !Number.isFinite(valueOf(corrected[1]))) continue;
        measured = { ...measured, value: valueOf(corrected[1]), unit: limits.unit };
      }
    }
    if (measured.unit !== limits.unit) return {
      title: "Confirm the measurement units",
      detail: `The reading is ${measured.value} ${measured.unit}. The limits are ${limits.low} to ${limits.high} ${limits.unit}.`,
      question: check === rotor ? `What were the minimum and maximum measured rotor thicknesses in ${limits.unit}?` : `Can you confirm the instrument reading in ${limits.unit} for this comparison?`,
    };
    const { value, unit, basis } = measured;
    const distance = value < limits.low ? rounded(limits.low - value) : rounded(value - limits.high);
    const relation = value < limits.low ? `${distance} ${unit} below the minimum`
      : value > limits.high ? `${distance} ${unit} above the maximum`
      : value === limits.high ? "within range, at the maximum" : `within range, ${-distance} ${unit} below the maximum`;
    return { title: `${value} ${unit}, ${relation}`, detail: `${basis} is ${value} ${unit}. The supplied limits are ${limits.low} to ${limits.high} ${unit}. ${check.scope}` };
  }
}
