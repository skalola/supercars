import { convertWorkshopLength } from "./workshop-units";
import type { ConsumerGuidance } from "./consumer-guidance";
import { measurementQuestionStem, measurementRevision, measurementStatements } from "./measurement-report";
import { numeral, reading } from "./measurement-quantity";
import { valveSeatEvidence as evidence } from "./valve-seat-evidence";

type Topic = keyof typeof evidence;
type Finding = { topic: Topic; detail: string; question?: string };
const subject = /\b(?:valve[- ](?:seat|face)s?|(?:intake|exhaust) seat|seat[- ]to[- ]guide runout)\b/;
const geometry = /\b(?:seat width|width|wide|narrow|contact|mark(?:ing)?|pattern|band|runout|concentric\w*|lapping|lap|interference|margin|dye|bluing|blueing|ring|inspect|check)\b/;
const continuation = /\b(?:range|spec(?:ification)?|band|width|dye|pattern|ring|margin|runout|to(?:ward)? the stem|one side)\b/;
const otherSubject = /\b(?:seat belt|passenger seat|wheel rim|spring seat|valve spring|tire|tyre|schrader|faucet|injector seat|relief valve|egr valve|ball valve|check[- ]valve seat(?: on| of| pattern)|needle valve|valve seat pressure)\b/;
const uncertain = /\b(?:if|maybe|might|possibly|would|could|unsure|uncertain|assum\w*|or|no|not|never|about|roughly|estimated|around \d|different valve)\b|n['’]t\b|[<>±~]/;
const length = String.raw`(?:mm|millimet(?:er|re)s?|inches|inch|in)\b(?![\w/])`;
const measure = new RegExp(String.raw`(?<![\d.,/])(${numeral})\s*(${length})`, "g");
const range = new RegExp(String.raw`(?<![\d.,/])(${numeral})\s*(${length})?\s*(?:to|through|[-–])\s*(${numeral})\s*(${length})`, "g");
const round = (value: number) => Number(value.toFixed(9));
function mm(magnitude: string, unit: string) {
  const amount = reading(magnitude, unit);
  return round(convertWorkshopLength(amount.value, amount.unit === "in" ? "in" : "mm"));
}

function widthFinding(report: string): Finding {
  const question = "What was the measured seat width, and what width range does the manual specify for that same valve?";
  const clarify = { topic: "width" as const, detail: evidence.width.relationship, question };
  const sides = new Set(report.match(/\b(?:intake|exhaust)\b/g));
  const cylinders = new Set([...report.matchAll(/\bcyl(?:inder)?\s*#?\s*(\d+)\b/g)].map(m => m[1]));
  const banks = new Set([...report.matchAll(/\bbank\s*#?\s*(\d+)\b/g)].map(m => m[1]));
  if (sides.size > 1 || cylinders.size > 1 || banks.size > 1 || /\b(?:different|other|another) (?:valve|seat|cylinder|engine|bank)\b/.test(report)) return clarify;
  const samples: number[] = [];
  const references: { low: number; high: number }[] = [];
  const statements = report.split(/[;\n]|\.(?=\s|$)/).map(measurementStatements);
  for (const data of statements.flatMap(statement => statement.split(/,\s+|\s+and\s+(?=(?:the )?(?:width|spec|range|seat width))/))) {
    const lengths = [...data.matchAll(measure)];
    if (!lengths.length) continue;
    if (uncertain.test(data) || /\b(?:angle|diameter|runout|lash|recess|depth|thickness|clearance|min(?:imum)?|max(?:imum)?|nominal|tolerance|interference|spring|stem height|gasket|guide|margin width|seat od|piston|bearing|groove|journal|thread|washer)\b/.test(data)) return clarify;
    if (/\b(?:range|spec(?:ification)?|limits?)\b/.test(data)) {
      const matches = [...data.matchAll(range)];
      if (matches.length !== 1 || lengths.length !== (matches[0][2] ? 2 : 1)) return clarify;
      if (/\d/.test(data.slice(matches[0].index + matches[0][0].length))) return clarify;
      const [, a, aUnit, b, bUnit] = matches[0];
      const low = mm(a, aUnit ?? bUnit);
      const high = mm(b, bUnit);
      if (!(low > 0 && high >= low && Number.isFinite(high))) return clarify;
      references.push({ low, high });
    } else {
      if (!/\b(?:width|wide)\b/.test(data) || lengths.length !== 1 || /\b(?:to|through)\b|\d\s*[-/]\s*[.\d]/.test(data)) return clarify;
      const value = mm(lengths[0][1], lengths[0][2]);
      if (!(Number.isFinite(value) && value > 0)) return clarify;
      samples.push(value);
    }
  }
  if (!samples.length || references.length !== 1) return clarify;
  const { low, high } = references[0];
  const narrow = Math.min(...samples);
  const wide = Math.max(...samples);
  const findings = [];
  if (narrow < low) findings.push(`${narrow} mm is ${round(low - narrow)} mm below the supplied minimum.`);
  if (wide > high) findings.push(`${wide} mm is ${round(wide - high)} mm above the supplied maximum.`);
  if (!findings.length) findings.push(`The reported width${samples.length > 1 ? " readings fall" : " falls"} within the supplied range of ${low}–${high} mm.`);
  return { topic: "width", detail: findings.join(" ") + " Check the band position and continuity around the valve face." };
}

export function valveSeatGuidance(stem: string, earlier?: string): ConsumerGuidance | undefined {
  const prior = measurementQuestionStem(earlier ?? "").toLowerCase();
  const sameSeat = /\b(?:same (?:seat|valve)|spec(?:ification)?|range|limit)\b/.test(stem);
  const carry = subject.test(prior) && !otherSubject.test(prior) && continuation.test(stem)
    && (!subject.test(stem) || sameSeat) && !/\b(?:another|different|other|new) (?:seat|valve|engine|cylinder)\b/.test(stem);
  if (otherSubject.test(stem) || !(subject.test(stem) && geometry.test(stem) || carry)) return;
  const revision = measurementRevision(stem);
  const current = revision?.text ?? stem;
  const report = carry && !revision ? prior + ". " + current : current;
  const findings: Finding[] = [];

  const interference = /\binterference[- ]angle\b|\b(?:face|seat) angle difference\b/.test(report);
  if (interference) findings.push({ topic: "interference", detail: evidence.interference.relationship + " Confirm the intended angles and measure the actual seating surface before deciding on correction." });
  if (!interference && /\b(?:width|wide|narrow)\b/.test(report)) findings.push(widthFinding(report));

  const nearMargin = /\b(?:outer edge|at the margin|near the margin|too high|high on the face)\b/.test(current);
  const nearStem = /\b(?:inner edge|toward(?:s)? the stem|too low|low on the face)\b/.test(current);
  if (nearMargin || nearStem) {
    const location = nearMargin !== nearStem
      ? nearMargin ? "If the band lies too close to the margin, the required correction moves it inward toward the stem." : "If the band lies too far toward the stem, the required correction moves it outward toward the margin."
      : "Identify which edge the contact approaches on the valve face.";
    findings.push({ topic: "location", detail: location + " Compare with the target for this valve and recheck both position and width after any permitted machining." });
  }
  const interrupted = /\b(?:not continuous|interrupted|incomplete|patchy|uneven|one[- ]sided|one side|missing)\b/.test(current)
    && !/\b(?:not (?:interrupted|uneven|patchy|one[- ]sided)|no (?:breaks|missing contact))\b/.test(current);
  const lapping = /\b(?:lap|lapping)\b/.test(current);
  if (interrupted || lapping || /\b(?:runout|concentric\w*)\b/.test(current)) {
    const action = lapping ? " Lapping cannot establish seat-to-guide alignment. Locate the cause before removing material." : "";
    findings.push({ topic: "alignment", detail: evidence.alignment.relationship + " Check guide clearance before using the guide as the reference for the indicator." + action });
  }
  if (!interrupted && /\b(?:continuous|all around|360|unbroken|leak test|vacuum)\b/.test(current))
    findings.push({ topic: "sealing", detail: "Even a continuous band needs the correct width and location on the face. " + evidence.sealing.relationship });

  if (!findings.length) findings.push({ topic: "location", detail: evidence.location.relationship,
    question: "Where does the mark sit on the valve face, is it continuous around the circumference, and how wide is it?" });
  const titles: Record<Topic, string> = { width: "Compare the seat width for this valve", location: "Locate the contact on the valve face",
    interference: "Identify the intended valve and seat angles", alignment: "Check the valve and seat against the guide axis", sealing: "Verify seating geometry and sealing" };
  const references = new Set(findings.map(f => evidence[f.topic].source));
  return { urgency: "UNDETERMINED", title: titles[findings[0].topic], detail: findings.map(f => f.detail).join(" "),
    question: findings.find(f => f.question)?.question, sources: [...references].map(source => ({ label: source.publisher + " — " + source.revision, href: source.url })) };
}
