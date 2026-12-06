import { labeledWorkshopReading } from "./labeled-workshop-reading";
import { lengthUnit, reading } from "./measurement-quantity";

const diameter = labeledWorkshopReading("(?:cylinder )?bore(?: diameter)?|piston skirt(?: diameter)?", lengthUnit + "|in");
const spec = /^(?:(?:the |my )?(?:service manual|manual|build sheet) (?:allows|lists|specifies|calls for) |(?:the )?(?:diametral )?clearance range is )(\d*\.?\d+)\s*(mm|inches|in)?\s*(?:to|through|-)\s*(\d*\.?\d+)\s*(mm|inches|in)(?: diametral clearance)?$/;
const setup = /^(?:(?:i['’]ve got|we have) (?:a )?piston and bore measured|(?:both diameters|both|the bore and piston) (?:were )?measured) (?:cold at (?:the )?(?:specified|service manual['’]s) gauge points|at (?:the )?(?:specified|service manual['’]s) gauge points,? (?:both )?cold)$/;

const coldConfirmation = /^(?:yes,? )?(?:both at the specified temperature|both (?:diameters |readings )?(?:were )?(?:measured )?cold|cold)$/;

export function pistonRunningClearance(report: string, question: string, updates: readonly string[] = []) {
  if (!/piston skirt/.test(report) || !/^(?:where does (?:this|the) (?:piston and bore )?pair land|what is (?:the )?(?:diametral |piston )?clearance|(?:is it|does (?:it|this pair) fall) (?:within|inside) (?:the )?(?:range|specification))\?$/.test(question)) return;
  let bore: number | undefined, skirt: number | undefined, low: number | undefined, high: number | undefined;
  let unit: string | undefined, atGaugePoints = false, borePoint = false, skirtPoint = false;
  if (updates.some(reply => !setup.test(reply) && !spec.test(reply) && !coldConfirmation.test(reply))) return;
  for (const sentence of [...report.split(/\.\s+|;\s*/), ...updates]) {
    if (coldConfirmation.test(sentence) && borePoint && skirtPoint && !atGaugePoints) { atGaugePoints = true; continue; }
    if (setup.test(sentence) && !atGaugePoints) { atGaugePoints = true; continue; }
    const range = spec.exec(sentence);
    if (range) {
      const rangeUnit = reading("0", range[4]).unit;
      if (low !== undefined || (unit && rangeUnit !== unit) || (range[2] && reading("0", range[2]).unit !== rangeUnit)) return;
      low = Number(range[1]); high = Number(range[3]); unit = rangeUnit;
      if (!Number.isFinite(high) || low > high) return;
      continue;
    }
    for (const clause of sentence.split(/ and |, /)) {
      const skirtLocation = /^(?:the )?piston skirt\b.+ at the specified gauge point$/.test(clause);
      const boreLocation = /^(?:the )?bore at (?:its|the) matching (?:gauge )?point /.test(clause);
      const value = diameter(skirtLocation ? clause.replace(/ at the specified gauge point$/, "")
        : boreLocation ? clause.replace(/ at (?:its|the) matching (?:gauge )?point /, " ") : clause);
      skirtPoint ||= skirtLocation;
      borePoint ||= boreLocation;
      if (!value || value.value <= 0) return;
      const observedUnit = reading("0", value.unit).unit;
      if (unit && unit !== observedUnit) return;
      unit = observedUnit;
      if (value.label.includes("bore") && bore === undefined) bore = value.value;
      else if (value.label.includes("skirt") && skirt === undefined) skirt = value.value;
      else return;
    }
  }
  if (bore === undefined || skirt === undefined) return;
  const clearance = Number((bore - skirt).toPrecision(10));
  if (!atGaugePoints && borePoint && skirtPoint && low !== undefined && high !== undefined) {
    const within = clearance >= low && clearance <= high;
    return { title: `${clearance} ${unit} measured clearance`, detail: `Bore ${bore} minus skirt ${skirt} gives ${clearance} ${unit}, numerically ${within ? "within" : "outside"} the supplied ${low} to ${high} ${unit} band. Temperature affects final acceptance.`,
      question: "Were both diameters at the measurement temperature specified by the build sheet?" };
  }
  if (!atGaugePoints) return { title: "Confirm the piston measurement setup", detail: "The skirt measurement point and measurement temperature affect the comparison.",
    question: "Were both diameters measured cold at the specified gauge points for this clearance range?" };
  if (low === undefined && !/what is/.test(question)) return { title: `${clearance} ${unit} diametral clearance`, detail: "The diameters establish the clearance at the specified gauge points.",
    question: "What clearance range does the service manual specify for this piston and bore?" };
  const relation = low === undefined || high === undefined ? undefined : clearance < low ? "below" : clearance > high ? "above" : "within";
  return { title: `${clearance} ${unit} diametral clearance`, detail: `Bore diameter ${bore} minus piston skirt diameter ${skirt} gives ${clearance} ${unit}.${relation ? ` This is ${relation} the supplied ${low} to ${high} ${unit} range.` : ""}` };
}
