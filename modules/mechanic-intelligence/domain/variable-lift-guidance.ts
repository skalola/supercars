import { convertWorkshopLength } from "./workshop-units";
import type { ConsumerGuidance } from "./consumer-guidance";
import { numeral, reading } from "./measurement-quantity";
import { measurementQuestionStem, measurementRevision, measurementStatements } from "./measurement-report";
import { variableLiftEvidence } from "./variable-lift-evidence";
import { valveMotionEvidence } from "./valve-motion-evidence";

const evidence = { ...variableLiftEvidence, phase: valveMotionEvidence.control, travel: valveMotionEvidence.travel };
type Topic = keyof typeof evidence;
const mechanisms = {
  rocker: /\b(?:i[- ]?)?vtec\b|\b(?:switching rocker|rocker (?:locking|coupling) pin)\b/,
  eccentric: /\bvalvetronic\b|\beccentric[- ]shaft\b/,
  sliding: /\baudi (?:avs|valve[- ]?lift)|\bsliding[- ]cam\b/,
  electrohydraulic: /\bmulti[- ]?air\b|\belectrohydraulic (?:intake )?valve (?:actuation|lift)\b/,
} as const;
const generic = /\b(?:variable[- ](?:valve[- ])?lift|vvl|lift switching|switchable (?:valve lift|cam profile))\b/;
const mode = /\b(?:low|high)[- ](?:lift|mode|profile)\b/;
const units = String.raw`(?:mm|millimet(?:er|re)s?|inch(?:es)?|in)`;
const bareLength = new RegExp(String.raw`^\s*${numeral}\s*${units}\.?\s*$`);
const liftMeasurement = new RegExp(String.raw`^(?:in )?(low|high)[- ](?:lift(?: mode)?|mode|profile)(?: (?:peak )?(?:travel|lift))?\s*(?:(?:measured|was|is|reads?)\s*|[:=]\s*)?\s*(${numeral})\s*(${units})$`);
const sameValve = /\bsame (?:intake |exhaust )?valve\b/;
const retainer = /\b(?:spring |valve )?retainer\b/;
const round = (n: number) => Number(n.toFixed(9));
function mechanism(text: string) {
  return (Object.keys(mechanisms) as (keyof typeof mechanisms)[]).filter(k => mechanisms[k].test(text));
}

function compareTravel(report: string) {
  const ask = "What peak travel did you measure at the same valve retainer in each requested mode?";
  const statements = report.split(/\.+(?=\s|$)|[;\n]/).map(measurementStatements).filter(Boolean);
  const scope = statements.join(" ");
  const location = /\b(bank|cyl(?:inder)?)\s*#?\s*(\d+)\b/g;
  const locations = [...scope.matchAll(location)];
  const distinct = (kind: string) => new Set(locations.filter(m => m[1].startsWith(kind)).map(m => m[2])).size;
  if (!sameValve.test(scope) || !retainer.test(scope) || !/\b(?:measured|indicator|measurement)\b/.test(scope)
    || /\b(?:different|other|another|not|never|without|maybe|either|or|if|roughly|expected|target|specification|scanner|scan tool|pid|hypothetical|estimated|unsure|lobe|follower|calculated|simulated|unknown|wrong)\b|n['’]t\b/.test(scope)
    || new Set(scope.match(/\b(?:intake|exhaust)\b/g)).size > 1
    || distinct("bank") > 1 || distinct("cyl") > 1) return { question: ask };
  const values = new Map<string, number>();
  for (const clause of statements.flatMap(s => s.replace(location, "").split(/,\s+|\s+and\s+(?=(?:low|high)[- ])/))) {
    if (!/\d/.test(clause)) continue;
    const found = liftMeasurement.exec(clause.trim());
    if (!found || values.has(found[1])) return { question: ask };
    const value = reading(found[2], found[3]);
    const mm = round(convertWorkshopLength(value.value, value.unit === "in" ? "in" : "mm"));
    if (mm < 0 || !Number.isFinite(mm)) return { question: ask };
    values.set(found[1], mm);
  }
  const low = values.get("low"), high = values.get("high");
  if (!values.size) return { question: ask };
  if (low === undefined || high === undefined) {
    const missingMode = low === undefined ? "low" : "high";
    return { missingMode, question: `What peak travel did you measure at the same valve retainer in ${missingMode} mode?` };
  }
  const delta = round(high - low);
  return { detail: delta === 0
    ? `Both requests produced the same peak travel of ${low} mm. Compare the lift and duration expected for the two profiles before deciding whether switching failed.`
    : `The valve had ${Math.abs(delta)} mm ${delta > 0 ? "more" : "less"} peak travel during the high-mode request (${high} mm versus ${low} mm). Compare both readings with the specified profiles for this engine.` };
}

export function variableLiftGuidance(stem: string, earlier?: string): ConsumerGuidance | undefined {
  const prior = measurementQuestionStem(earlier ?? "").toLowerCase();
  const priorDesign = mechanism(prior);
  const design = mechanism(stem);
  const priorLift = generic.test(prior) || priorDesign.length > 0;
  const missingMode = priorLift && bareLength.test(stem) ? compareTravel(prior).missingMode : undefined;
  const continuing = priorLift && (missingMode || mode.test(stem) || /\b(?:retainer|pressure switch|eccentric shaft position)\b/.test(stem));
  if (/\b(?:garage lift|liftgate|suspension lift|lift pump)\b/.test(stem)) return;
  // Preserve the existing lobe geometry and same-mode cylinder comparison paths.
  if (/\b(?:base[- ]circle diameter|same lift mode)\b/.test(stem) && /\b(?:lobe height|cylinder \d+)\b/.test(stem)) return;
  if (!generic.test(stem) && !design.length && !continuing) return;
  const revision = measurementRevision(stem);
  const current = revision?.text ?? (missingMode ? `${missingMode} mode measured ${stem}` : stem);
  const sameDesign = !design.length || (priorDesign.length === 1 && design.length === 1 && priorDesign[0] === design[0]);
  const context = continuing && !revision && sameDesign ? prior + ". " + current : current;
  const designs = design.length ? design : continuing ? priorDesign : [];
  const topics: Topic[] = [...designs];
  let title = "Identify how this engine varies valve lift";
  let detail: string | undefined;
  let question: string | undefined;
  if (designs.includes("rocker") && /\b(?:pressure switch|pressure signal)\b/.test(stem)) topics.unshift("pressure");
  if (designs.includes("rocker") && /\b(?:rpm|speed|load|enable\w*|threshold|kick(?:s|ed)? in)\b/.test(stem)) topics.unshift("enable");
  if (/\b(?:vanos|vtc|phaser|cam angle|cam phas\w*|cam timing)\b/.test(stem)) topics.unshift("phase");
  if (mode.test(context) && /\d/.test(context) && (retainer.test(context) || /\bmeasured\b/.test(context))) {
    title = "Compare peak travel across lift requests";
    topics.unshift("travel");
    ({ detail, question } = compareTravel(context));
  } else if (!designs.length) {
    detail = "Identify the engine and lift mechanism first. The useful feedback may be rocker oil pressure, cam-profile engagement, or eccentric shaft position. A physical valve-travel check tests the output.";
    question = "Which engine and lift system are fitted, and what changed when the lift mode was requested?";
  } else {
    title = topics[0] === "phase" ? "Separate cam phase from valve travel" : "Trace the lift request to the valve";
    if (!/^(?:how does|how do|what is|what are)\b/.test(stem)) {
      const questions = {
        pressure: "Was rocker coupling or valve travel verified during that same request?",
        rocker: "When high lift was requested, what happened at the rocker oil circuit and the valve?",
        enable: "Did the controller request the other profile when the symptom occurred?",
        eccentric: "Did travel at the affected intake valve change when the eccentric shaft moved?",
        sliding: "Which part of the valve event differs between the two specified profiles on this engine?",
        electrohydraulic: "What valve response was observed during the prescribed test for the affected cylinder?",
        phase: "What independent valve-travel or profile measurement accompanies the cam-angle trace?",
      };
      const focus = topics[0];
      if (focus !== "travel") question = questions[focus];
    }
  }
  if (!topics.length) topics.push("travel");
  const explanations = topics.filter(k => k !== "travel" || !detail).map(k => evidence[k].relationship);
  return { urgency: "UNDETERMINED", title, question, detail: [detail, ...explanations].filter(Boolean).join(" "),
    sources: [...new Set(topics.map(k => evidence[k].source))].map(source => ({ label: source.publisher + " — " + source.revision, href: source.url })) };
}
