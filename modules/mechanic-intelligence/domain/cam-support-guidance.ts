import { convertWorkshopLength } from "./workshop-units";
import type { ConsumerGuidance } from "./consumer-guidance";
import { camSupportEvidence as evidence } from "./cam-support-evidence";
import { lengthUnit, named, numeral, reading, sweepPair, upperLimit } from "./measurement-quantity";
import { measurementQuestionStem, measurementRevision, measurementStatements } from "./measurement-report";

const cam = /\b(?:camshaft|cam shaft|bent cam|cam (?:won['’]t (?:turn|spin)|is bent|bearings?|journals?|bores?|caps?|towers?|tunnel|carrier|binds?|runout))\b/;
const binds = /\b(?:bind(?:s|ing)?|seiz\w*|tight spot|hard to (?:turn|rotate)|won['’]t (?:turn|spin)|locks? up)\b/;
const caps = /\b(?:caps?|towers?)\b/;
const housing = /\b(?:bores?|bearings?|supports?|carrier|tunnel|coaxial|misalign\w*)\b/;
const runout = /\b(?:run[- ]?out|tir|v[- ]blocks?|total indicator reading)\b/;
const straightness = /\b(?:bent cam(?:shaft)?|cam(?:shaft)? (?:is |looks |might be )?bent|shaft straightness)\b/;
const thrust = /\b(?:end[- ]?play|thrust clearance|axial travel)\b/;
const other = /\b(?:flywheel|crankshaft runout|rotor|axle|brake cam|s[- ]cam|dash cam|camber|distributor shaft)\b/;
const length = String.raw`(?:${lengthUnit}|in\b)`;
const bareLength = new RegExp(String.raw`^\s*(${numeral})\s*(${length})[.]?\s*$`, "i");
const postfixTir = new RegExp(String.raw`(?<![\w.,/])(${numeral})\s*(${length})\s+tir\b`, "i");
const quantity = /[+-]?(?:\d+(?:\.\d+)?|\.\d+)\s*(?:mm|millimet(?:er|re)s?|in(?:ch(?:es)?)?)\b/gi;
const unsafeOperand = /\b(?:if|possibly|maybe|estimated|might|would|could|no|without|either|or|hypothetical|instead|unsure|approx\w*|about|not|never|half|partial|minimum|nominal|under|below|less than|greater than|different|another|more than|at least|range)\b|n['’]t\b|[±<>~]/;
const round = (value: number) => Number(value.toFixed(9));
type Reading = NonNullable<ReturnType<typeof named>>;
const mm = (r: Reading) => round(convertWorkshopLength(r.value, r.unit === "in" ? "in" : "mm"));

function shaftInspection(report: string) {
  const statements = report.split(/[;\n]|\.(?=\s|$)/).map(measurementStatements).filter(Boolean);
  const scope = statements.join(" ");
  if (!/\b(?:v[- ]blocks?|alignment jig)\b/.test(scope) || unsafeOperand.test(scope)
    || /\b(?:sprocket|lobe|crankshaft|in[- ]situ|installed in|other (?:cam|shaft|bank)|wrong (?:support|journal))\b/.test(scope)
    || new Set(scope.match(/\b(?:intake|exhaust)\b/g)).size > 1
    || new Set(scope.match(/\bbank\s*#?\s*\d+\b/g)).size > 1
    || new Set(scope.match(/\bjournal\s*#?\s*\d+\b/g)).size > 1) return;
  const samples: number[] = [];
  const limits: number[] = [];
  for (const statement of statements) {
    const quantities = statement.match(quantity) ?? [];
    if (!quantities.length) continue;
    if (/\b(?:mm|inches|inch|in)\s*\/|\d\s*\/\s*\d|\b(?:radius|offset|eccentricity)\b/.test(statement)) return;
    if (/\b(?:clearance|end[- ]?play|thrust|axial|lift|diameter)\b/.test(statement)) return;
    const label = "(?:(?:intake|exhaust) )?(?:(?:camshaft|shaft|journal) )?(?:runout|tir)";
    const limit = upperLimit(statement, label, length);
    if (limit && quantities.length === 1) {
      limits.push(mm(limit));
      continue;
    }
    if (/\b(?:limit|spec(?:ification)?|maximum allowed|permitted|target)\b/.test(statement)) return;
    const [a, b] = sweepPair(statement);
    if (a && b && quantities.length <= 2 && /\b(?:one full|full|complete|one) (?:turn|revolution|rotation)\b/.test(statement)) {
      samples.push(round(Math.abs(mm(a) - mm(b))));
      continue;
    }
    const postfix = postfixTir.exec(statement);
    const sample = named(statement, label, length) ?? (postfix && reading(postfix[1], postfix[2]));
    if (!sample || quantities.length !== 1 || /\b(?:to|through|swept|highest|lowest|maximum|peak)\b|\d\s*[-/]\s*[.\d]/.test(statement)) return;
    samples.push(mm(sample));
  }
  if (samples.length !== 1 || limits.length > 1 || samples[0] < 0 || limits.some(n => n <= 0)
    || [...samples, ...limits].some(n => !Number.isFinite(n))) return;
  return { tir: samples[0], limit: limits.at(0) };
}

export function camSupportGuidance(stem: string, earlier?: string): ConsumerGuidance | undefined {
  const prior = measurementQuestionStem(earlier ?? "").toLowerCase();
  // A bare length answers the limit question only after a usable shaft reading.
  const lastInspection = bareLength.test(stem) && cam.test(prior) ? shaftInspection(prior) : undefined;
  const bareLimit = lastInspection !== undefined && lastInspection.limit === undefined;
  const continuing = bareLimit || cam.test(prior) && /\b(?:runout|tir|caps?|v[- ]blocks?|tunnel|end play|plastigage)\b/.test(stem);
  if (!(cam.test(stem) || continuing) || other.test(stem)
    || /\b(?:radiator cap|oil cap|wheel bearing|cam(?:shaft)? (?:sprocket|phaser|pulley) runout)\b/.test(stem)) return;
  const revision = measurementRevision(stem);
  const current = revision?.text ?? stem;
  const report = continuing && !revision ? prior + ". " + (bareLimit ? "Runout limit " : "") + current : current;
  const keys: (keyof typeof evidence)[] = [];
  const details: string[] = [];
  let question: string | undefined;
  if ((runout.test(report) || straightness.test(stem)) && !/\b(?:lobe|sprocket|phaser|pulley)\b/.test(stem)) {
    keys.push("runout");
    const inspection = shaftInspection(report);
    if (inspection) {
      const { tir, limit } = inspection;
      if (limit === undefined) {
        details.push(`Reported shaft runout is ${tir} mm TIR.`);
        question = "What runout limit does the manual give for this shaft and measuring journal?";
      } else {
        const delta = round(tir - limit);
        details.push(`Shaft runout is ${tir} mm TIR, ${delta > 0 ? delta + " mm above" : "within"} the supplied maximum of ${limit} mm. This checks the shaft at the measured journal.`);
      }
    } else question = "What TIR and upper limit apply to the same shaft and journal on the specified supports?";
  }
  if (caps.test(stem) || binds.test(stem)) {
    keys.push("caps");
    if (/\b(?:spare|donor|swap\w*|another head|different head)\b/.test(stem)) {
      keys.push("matched");
    }
  }
  if (thrust.test(stem)) keys.push("thrust");
  // Keep the existing general bore-minus-journal calculator available for numeric clearance inquiries.
  if (!keys.length && /\bclearance\b/.test(stem) && /\bbearing (?:id|inside diameter|bore)\b/.test(stem) && /\d/.test(stem)) return;
  if (/\b(?:clearance|bore size|diameters?)\b/.test(stem) && housing.test(stem)) keys.push("clearance");
  if (housing.test(stem) || binds.test(stem)) keys.push("alignment");
  const reported = measurementStatements(stem);
  const shaftInSpec = /\b(?:shaft|camshaft|runout|tir)\b[^.;?!]{0,35}\b(?:within (?:spec(?:ification)?|limit)|in[- ]spec)\b|\bknown[- ]straight cam(?:shaft)?\b/.test(reported)
    && !unsafeOperand.test(reported) && !/\b(?:clearance|end play|out of spec|exceeds?)\b/.test(reported);
  if (binds.test(stem) && shaftInSpec) {
    details.push("With a satisfactory shaft check, localize the drag in the assembled supports. Recheck cap placement and local clearance before judging the housing.");
    question = "Which support shows drag under the specified assembly conditions?";
  }
  if (!keys.length && /\balign(?:ment|ed)?\b/.test(stem) && !/\b(?:timing|marks?|phase|drive|crankshaft)\b/.test(stem)) {
    return { urgency: "UNDETERMINED", title: "Identify the camshaft alignment check",
      detail: "Bearing alignment concerns the common axis of the supports. Cam timing concerns the angular relationship between the camshaft and crankshaft.",
      question: "Are you checking a shaft that binds in its supports, or the cam timing marks?",
      sources: [{ label: evidence.alignment.source.publisher, href: evidence.alignment.source.url }] };
  }
  if (!keys.length) return;
  if (keys.includes("alignment") && binds.test(stem) && !keys.includes("runout")) {
    keys.push("runout");
    question ??= "What did the removed camshaft measure on the prescribed supports, and does the unloaded assembly still bind with its original caps installed correctly?";
  }
  const titles = { matched: "Verify whether the cap is separately serviceable", caps: "Verify cam cap placement before rotating the shaft", runout: "Check the camshaft on its specified supports",
    thrust: "Separate camshaft end play from support alignment", clearance: "Measure clearance at the matching journal", alignment: "Check whether the cam supports share an axis" };
  return { urgency: "UNDETERMINED", title: titles[keys[0]], detail: [...details, ...keys.map(k => evidence[k].relationship)].join(" "), question,
    sources: [...new Set(keys.map(k => evidence[k].source))].map(s => ({ label: s.publisher + " — " + s.revision, href: s.url })) };
}
