import { convertWorkshopLength } from "./workshop-units";
import type { ConsumerGuidance } from "./consumer-guidance";
import { cylinderHeadInspectionEvidence } from "./cylinder-head-inspection-evidence";
import { headJointEvidence } from "./head-joint-evidence";
import { connector, numeral, reading } from "./measurement-quantity";
import { measurementQuestionStem, measurementRevision } from "./measurement-report";

const evidence = { ...headJointEvidence, finish: cylinderHeadInspectionEvidence.finish };
const subject = /\b(?:head[- ](?:bolts?|studs?|gaskets?|joint)|cylinder[- ]head (?:fasteners?|clamp\w*|tighten\w*|torque))\b/;
const other = /\b(?:rod|wheel|main bearing|valve cover|cam cap|exhaust manifold) (?:bolt|stud|gasket)s?\b/;
const singleUse = /\b(?:single[- ]use|one[- ]time[- ]use|tty|t-t-y|torque[- ]to[- ]yield|replace[- ]only)\b/;
const stages = /\b(?:stage|pass|order|sequence|retorque|re-torque|over[- ]?tighten|overshot|lost track|missed|interrupted)\w*\b/;
const dimension = /\b(?:diameter|point [ab]|necking)\b/;
const length = String.raw`(?:mm|millimet(?:er|re)s?|inches|inch|in)\b`;
const point = new RegExp(String.raw`^(?:(?:cylinder[- ]head |head )?bolt (?:diameter )?(?:at )?)?(?:diameter at )?point ([ab])(?: diameter)?${connector}(${numeral})\s*(${length})$`, "i");
const lowerLimit = new RegExp(String.raw`^(?:the (?:manual (?:says |gives )?(?:a )?|specified ))?(?:min(?:imum)? (?:permitted |allowable )?(?:bolt )?diameter|diameter (?:minimum|lower limit))${connector}(${numeral})\s*(${length})$`, "i");
const bare = new RegExp(String.raw`^\s*(${numeral})\s*(${length})\.?\s*$`, "i");
type Dimension = "A" | "B" | "minimum";

function boltDimensions(report: string) {
  const values = new Map<Dimension, number>();
  if (/\b(?:different|another|other) (?:engine|bolt)|\b(?:bolts? #?\d+|wrong|incorrect|unconfirmed|unknown|withdrawn|nominal|hypothetical|if|maybe|possibly|instead|not|uncertain|or)\b|n['’]t\b/.test(report)) return values;
  for (const clause of report.split(/[;\n]|\.+(?=\s|$)|,\s+|\s+and\s+(?=(?:point|min(?:imum)? diameter))/)) {
    const text = clause.trim();
    if (!text || !/\d/.test(text)) continue;
    const sample = point.exec(text);
    const limit = lowerLimit.exec(text);
    const match = sample ?? limit;
    if (!match) return new Map<Dimension, number>();
    const key = sample ? sample[1].toUpperCase() as "A" | "B" : "minimum";
    const parsed = reading(match[sample ? 2 : 1], match[sample ? 3 : 2]);
    const mm = Number((convertWorkshopLength(parsed.value, parsed.unit === "in" ? "in" : "mm")).toFixed(9));
    if (!Number.isFinite(mm) || mm <= 0 || values.has(key)) return new Map<Dimension, number>();
    values.set(key, mm);
  }
  return values;
}

function compareBolt(values: Map<Dimension, number>) {
  const a = values.get("A"), b = values.get("B"), minimum = values.get("minimum");
  if (minimum !== undefined) {
    // One failed location disproves the criterion even when the other reading is absent.
    const failed = (["A", "B"] as const).flatMap(key => {
      const value = values.get(key);
      return value !== undefined && value < minimum
        ? [`Point ${key} measures ${value} mm, ${Number((minimum - value).toFixed(9))} mm below the supplied minimum.`] : [];
    });
    if (failed.length) return { detail: failed.join(" ") + " This bolt fails that dimensional check. Follow the procedure for which bolts must be replaced." };
    if (a !== undefined && b !== undefined) return { detail: `Both points meet the supplied minimum diameter of ${minimum} mm. This satisfies only the dimensional check.` };
  }
  if (a !== undefined && b !== undefined) return { question: "What minimum diameter does the service procedure specify for both points on this bolt?" };
  if (a !== undefined || b !== undefined) return { question: `What diameter did you measure at point ${a === undefined ? "A" : "B"} on that same bolt${minimum === undefined ? ", and what minimum applies" : ""}?` };
  return { question: "What are the diameters at point A and point B on the same bolt, and what minimum does its service procedure specify?" };
}

export function headJointGuidance(stem: string, earlier?: string): ConsumerGuidance | undefined {
  const prior = measurementQuestionStem(earlier ?? "").toLowerCase();
  const previous = subject.test(prior) && !other.test(prior);
  const previousValues = previous && bare.test(stem) ? boltDimensions(prior) : undefined;
  const bareMinimum = previousValues?.has("A") && previousValues.has("B") && !previousValues.has("minimum");
  const continuation = previous && (dimension.test(stem) || singleUse.test(stem) || bareMinimum);
  if (other.test(stem) || !(subject.test(stem) || continuation)) return;
  const revised = measurementRevision(stem);
  const current = revised?.text ?? stem;
  const report = continuation && !revised ? prior + ". " + (bareMinimum ? "Minimum diameter " : "") + current : current;
  const keys: (keyof typeof evidence)[] = [];
  const details: string[] = [];
  let question: string | undefined;
  const bolt = /\b(?:bolts?|studs?|fasteners?|clamp(?:ing)?|(?:re[- ]?)?torqu\w*)\b/.test(report);
  if (bolt) {
    if (/\bre[- ]?torqu\w*\b/.test(current)) {
      keys.push("sequence");
      details.push("Retorque only when the instructions for this engine and gasket call for it. If the joint leaks, localize the leak and review the assembly record before disturbing the bolts.");
    }
    if (/\b(?:blind hole|bottom\w*|clicked early|pooled|bolt length|hole depth)\b/.test(current)) keys.push("hole");
    if (singleUse.test(report) || /\b(?:reuse|re-use|reusable|angle|stretch bolts?)\b/.test(current)) keys.push("reuse");
    if (dimension.test(report) && !singleUse.test(report) && !/\bstuds?\b/.test(report)) {
      keys.push("diameter");
      const inspection = compareBolt(boltDimensions(report));
      if (inspection.detail) details.push(inspection.detail);
      question = inspection.question;
    }
    if (stages.test(current) || /\b(?:torque spec\w*|how tight|tightening torque)\b/.test(current)) {
      keys.push("sequence");
      if (/\b(?:lost track|missed|interrupted|overshot|over[- ]?tighten\w*|forgot|unsure)\b/.test(current)) {
        details.push("Pause before applying more rotation. Repeating an uncertain pass could tighten a bolt twice. Check the recorded stages and use the engine-specific recovery procedure.");
        keys.push("reuse");
      }
    }
    if (/\b(?:clamp\w*|click\w*|friction|lubric\w*|oiled|anti[- ]seize|threads?|torque)\b/.test(current) && !keys.length) keys.push("clamp");
  }
  if (/\bhead[- ]gasket\b/.test(report)) {
    if (/\b(?:leak\w*|seep\w*)\b/.test(current) && /\b(?:after replacement|new gasket|after assembly|retorqu\w*)\b/.test(current)) keys.push("seal", "clamp", "finish");
    if (/\b(?:coolant|water) (?:holes?|openings?|ports?|passages?)\b|\bdrill\w*\b/.test(current)) keys.push("passages");
    if (/\b(?:upside down|backwards|flipp?\w*|orientation|direction|front|which side|bank|dowels?)\b/.test(current)) keys.push("orientation");
    if (/\b(?:sealant|sealer|rtv|copper spray|spray copper|coating|coated)\b/.test(current)) keys.push("coating");
  }
  if (!keys.length && /\b(?:head[- ]gasket|head joint)\b/.test(stem)
    && /\b(?:how does .* (?:work|seal)|what does .* (?:do|seal)|purpose of|function of)\b/.test(stem)) keys.push("seal", "clamp");
  if (!keys.length) return;
  const topics = [...new Set(keys)];
  const titles = { seal: "Identify what the cylinder-head joint seals", finish: "Inspect the sealing surfaces", clamp: "Check how the joint develops clamp load", hole: "Check bolt seating and hole condition",
    reuse: "Identify the head bolt reuse rule", diameter: "Check the smallest measured head bolt diameter", sequence: "Verify the tightening stages",
    passages: "Check how the gasket meters coolant", orientation: "Verify head gasket orientation", coating: "Check the gasket’s sealant instructions" };
  return { urgency: "UNDETERMINED", title: titles[topics[0]], detail: [...details, ...topics.map(k => evidence[k].relationship)].join(" "), question,
    sources: [...new Set(topics.map(k => evidence[k].source))].map(s => ({ label: s.publisher + " — " + s.revision, href: s.url })) };
}
