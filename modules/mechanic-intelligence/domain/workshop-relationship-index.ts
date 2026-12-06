import { readInquiryMessage } from "./inquiry-context";
import { workshopReport } from "./workshop-report";

const cylinder = /(?:\bcyl(?:inder)?\s*#?\s*|#)([1-9]\d?)\b/g;
const bank = /\b(left|right) bank\b|\bbank\s*([12])\b/g;
const pressure = /\b\d+(?:\.\d+)?\s*(?:psi|bar|kpa|mpa)\b/;

function onePosition(text: string, pattern: RegExp) {
  const matches = [...text.matchAll(pattern)];
  return matches.length === 1 ? matches[0][1] ?? matches[0][2] : undefined;
}

// Nominate a relationship only when the two observations and the requested inference agree.
// The statement, applicability and current permission to show it come from the graph.
export function workshopComparisonSubject(inquiry: string) {
  const { stem, choices } = readInquiryMessage(inquiry);
  if (choices || stem.length > 500) return;
  const report = workshopReport(stem);
  const question = report.at(-1);
  if (question?.role !== "question") return;
  const observations = report.slice(0, -1);
  if (!observations.length || observations.some(r => r.role !== "observation" ||
    /\b(?:not|never|neither|either|or|wrong|correction:|didn't|wasn't|would|could|will|should|supposed|wasn’t|didn’t|without|instead)\b/.test(r.text))) return;
  const samples = observations.map(r => r.text);
  if (samples.length === 1) {
    // A single recording verb can govern two shaft samples with explicit shift identifiers.
    const clauses = samples[0].split(/\s+and\s+(?=(?:the )?(?:output|input|turbine) (?:shaft )?speed\b)/);
    if (clauses.length === 2) samples.splice(0, 1, ...clauses);
  }
  if (samples.length !== 2) return;
  const [first, second] = samples;
  if (/\b(?:rings?|sealing|compression)\b/.test(question.text) && samples.every(s => pressure.test(s))) {
    const dry = samples.find(s => /\bdry\b/.test(s));
    const wet = samples.find(s => /\b(?:wet|added oil)\b/.test(s));
    if (dry && wet && dry !== wet) {
      const a = onePosition(dry, cylinder), b = onePosition(wet, cylinder);
      if (a && b && a !== b) return "principle:dry-wet-comparison";
    }
  }
  if (/\b(?:slip|ratio)\b/.test(question.text) && /\b(?:recorded|logged|captured|saved|measured)\b/.test(first)
    && /\b(?:one|first) (?:up|down)?shift\b/.test(first) && /\b(?:next|second|later|another) (?:up|down)?shift\b/.test(second)) {
    const input = /\b(?:turbine|input) (?:shaft )?speed\b/, output = /\boutput (?:shaft )?speed\b/;
    if ((input.test(first) && output.test(second) && !output.test(first) && !input.test(second))
      || (output.test(first) && input.test(second) && !input.test(first) && !output.test(second))) return "principle:shaft-speed-comparison";
  }
  if (/\b(?:leak|lean|rich)\b/.test(question.text) && /\b(?:trim|correction)s?\b/.test(samples.join(" "))
    && samples.every(s => /\b(?:copied|recorded|saved|read|logged|measured|captured)\b/.test(s))) {
    const raised = samples.find(s => /\b(?:(?:higher|raised) (?:rpm|speed)|fast idle|[1-9]\d{3} rpm)\b/.test(s));
    const idle = samples.find(s => s !== raised && /\b(?:idle|idling)\b/.test(s));
    if (idle && raised) {
      const a = onePosition(idle, bank), b = onePosition(raised, bank);
      if (a && b && a !== b && /\d/.test(a) === /\d/.test(b)) return "principle:fuel-correction-comparison";
    }
  }
}

// Name the physical design as well as the effect. A generic component term cannot
// make a design-specific operating relationship applicable to the vehicle.
export function workshopTheorySubject(inquiry: string) {
  const { stem, choices } = readInquiryMessage(inquiry);
  if (choices) return;
  const matches = [
    ["clutch-torque-transfer", /\b(?:friction|spring.loaded) clutch\b/i, /clamp/i],
    ["air-shock-extension", /air.assisted shock/i, /pressure/i],
    ["hydraulic-piston-travel", /equal (?:piston )?areas?|equal.area pistons?/i, /hydraulic/i],
    ["series-voltage-balance", /\bseries\b/i, /voltage drop/i],
    ["evaporator-cooling", /\bevaporator\b/i, /\b(?:heat|airflow|airstream|air)\b/i],
  ] as const;
  const hits = matches.filter(([, component, effect]) => component.test(stem) && effect.test(stem));
  if (hits.length === 1 && !/\b(?:except|not|instead|unlike|versus|failed)\b/i.test(stem)) return "principle:" + hits[0][0];
}
