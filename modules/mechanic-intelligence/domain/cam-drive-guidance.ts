import { camDriveEvidence as evidence } from "./cam-drive-evidence";
import type { ConsumerGuidance } from "./consumer-guidance";
import { measurementQuestionStem, measurementRevision, measurementStatements } from "./measurement-report";

const chain = /\b(?:(?:timing|cam(?:shaft)?)[ -]chain|cam(?:shaft)? sprocket)\b/;
const belt = /\b(?:(?:timing|cam(?:shaft)?)[ -]belt|cambelt|belt[- ]in[- ]oil)\b/;
const gears = /\b(?:gear[- ]driven cam(?:shaft)?|cam(?:shaft)? (?:drive )?gear train|timing gear train|gear[- ]to[- ]gear (?:cam|timing) drive)\b/;
const drive = /\bcam(?:shaft)? drive\b/;
const relevant = /\b(?:guide|rail|wear|worn|backlash|inspect\w*|check|tensioner|sprocket|splines?|stretch\w*|elongation|fray\w*|edge|teeth|tooth|oil|wet|damag\w*|polish\w*|shiny|pitting|threshold)\b/;
const unrelated = /\b(?:accessory|serpentine|alternator|fan|seat|conveyor) belt|\b(?:bicycle|transfer case|oil pump) chain\b/;
const splineUnit = String.raw`visible (?:piston )?splines?`;
const reading = new RegExp(String.raw`(?<![\w./,+-])(\d+)\s+${splineUnit}\b`, "g");
const criterion = new RegExp(String.raw`\b(?:replace(?:ment threshold)?|service threshold)(?: (?:is|at|of))?\s*[:=]?\s*(\d+) or more ${splineUnit}\b`, "g");
const maxExtension = /\b(?:at (?:its |the )?(?:full|maximum) extension|fully extended|at maximum travel)\b/;

function splineInspection(report: string) {
  // Only an explicit inclusive service threshold can be compared with an observed count.
  const observed: number[] = [];
  const limits: number[] = [];
  const banks = new Set([...report.matchAll(/\bbank\s*#?\s*(\d+)\b/g)].map(m => m[1]));
  if (banks.size > 1 || /\b(?:different|other|another) (?:bank|engine|tensioner|chain)\b/.test(report)) return;
  for (const sentence of report.split(/[;!\n]|\.(?=\s|$)/)) {
    const text = measurementStatements(sentence).trim();
    if (!/\bsplines?\b/.test(text)) continue;
    if (/\b(?:maybe|roughly|about|if|not|never|uncertain|either|instead|unsure|between|assum\w*|could|would|possibly|over|under|nearly)\b|n['’]t\b|[~<>±]/.test(text)) return;
    const thresholds = [...text.matchAll(criterion)];
    const remaining = text.replace(criterion, "");
    const counts = [...remaining.matchAll(reading)];
    if (/\d|\b(?:splines?|or|threshold|limit)\b/.test(remaining.replace(reading, "").replace(/\bbank\s*#?\s*\d+\b/g, ""))) return;
    if (counts.length && thresholds.length) return;
    limits.push(...thresholds.map(match => Number(match[1])));
    if (counts.length && !maxExtension.test(remaining)) return;
    observed.push(...counts.map(match => Number(match[1])));
  }
  if (observed.length > 1 || limits.length > 1 || observed.some(n => !Number.isSafeInteger(n))
    || limits.some(n => !Number.isSafeInteger(n) || n <= 0)) return;
  return { count: observed[0], minimum: limits[0] };
}

export function camDriveGuidance(stem: string, earlier?: string): ConsumerGuidance | undefined {
  const prior = measurementQuestionStem(earlier ?? "").toLowerCase();
  const driveReply = drive.test(prior) && /^\s*(?:(?:it uses|it has|it['’]s|it is|a) )?(?:gears?|a chain|a belt|chain|belt)[.!]?\s*$/.test(stem);
  const currentSubject = chain.test(stem) || belt.test(stem) || gears.test(stem) || drive.test(stem);
  if (unrelated.test(stem) || !(relevant.test(stem) || driveReply || gears.test(stem))) return;
  if (!currentSubject && !driveReply && !/\b(?:guide rail|chain guide|splines?|sprocket|frayed|edge|tooth|teeth|backlash|tensioner|belt|threshold)\b/.test(stem)) return;
  const context = currentSubject ? stem : prior;
  const isBelt = belt.test(context) || (driveReply && /belt/.test(stem));
  const isChain = chain.test(context) || (driveReply && /chain/.test(stem));
  const isGear = gears.test(context) || (driveReply && /gear/.test(stem));
  if (!isBelt && !isChain && !isGear && !drive.test(context)) return;

  const keys: (keyof typeof evidence)[] = [];
  let detail = "";
  let title = "Identify the cam drive";
  let question: string | undefined;
  if (isGear && !isBelt && !isChain) {
    title = "Check the clearance at the cam drive gear mesh";
    keys.push("gear");
  } else if (isBelt && !isChain && !isGear) {
    title = "Inspect the timing belt wear pattern";
    if (/\bedge|\bfray|\btracking/.test(stem)) keys.push("edge");
    if (/\b(?:teeth|tooth|stripped|sheared)\b/.test(stem)) keys.push("teeth");
    if (/\b(?:wet|oil|contaminat\w*)\b/.test(stem)) keys.push("oil");
    if (!keys.length) {
      keys.push("edge", "teeth");
      question = "Where is the damage on the belt? Is it on one edge, at the tooth roots, or on the backing?";
    }
    if (keys.includes("teeth")) detail = "If teeth are missing, keep the engine off until the drive and mechanical timing are checked.";
  } else if (isChain && !isBelt && !isGear) {
    title = "Assess the timing chain drive";
    if (/\b(?:guide|rail)\b/.test(stem)) keys.push("guide");
    if (/\b(?:sprocket|pitting|polish\w*|shiny|tooth tips?)\b/.test(stem)) keys.push("sprocket");
    if (/\b(?:measuring tensioner|gauge|millimet\w*|mm)\b/.test(stem)) keys.push("method");
    if (!keys.length && !/\bsplines?\b/.test(stem)) {
      keys.push("method", "extension");
      question = "Which engine and chain inspection method are you using, and what did the inspection show?";
    } else if (/\bsplines?\b/.test(stem)) {
      keys.push("extension");
      const revision = measurementRevision(stem);
      const report = revision?.text ?? (chain.test(prior) && !unrelated.test(prior) ? prior + ". " + stem : stem);
      const result = keys.includes("method") ? undefined : splineInspection(report);
      if (result?.count !== undefined && result.minimum !== undefined) {
        title = "Compare the chain inspection with its service threshold";
        detail = result.count >= result.minimum
          ? `The count of ${result.count} meets the supplied replacement threshold of ${result.minimum} or more visible splines.`
          : `The count of ${result.count} is below the supplied replacement threshold of ${result.minimum} visible splines. That finding alone cannot clear the tensioner or cam adjuster.`;
      } else if (result?.count !== undefined) {
        question = `You counted ${result.count} visible splines at maximum extension. At what count does the procedure for this engine call for replacement?`;
      } else if (!keys.includes("method")) question = "What was the visible spline count at maximum extension, and at what count does the procedure for this engine call for replacement?";
    }
  } else {
    return { urgency: "UNDETERMINED", title, detail: "The wear inspection depends on how this engine drives its camshaft.",
      question: "Does this engine use a timing belt, timing chain, or gears?", sources: [] };
  }

  return { urgency: "UNDETERMINED", title, detail: [detail, ...keys.map(key => evidence[key].relationship)].filter(Boolean).join(" "),
    question, sources: [...new Set(keys.map(key => evidence[key].source))].map(source => ({ label: source.publisher + " — " + source.revision, href: source.url })) };
}
