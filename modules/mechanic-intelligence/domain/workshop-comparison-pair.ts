import { readInquiryMessage } from "./inquiry-context";
import { workshopReport } from "./workshop-report";

const ordinals = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth"];
const cylinderLabel = new RegExp(String.raw`\b(?:${ordinals.join("|")}|\d+(?:st|nd|rd|th)) cylinder\b|(?:\bcyl(?:inder)?\s*#?\s*|#)([1-9]\d?)\b`, "g");
const bankLabel = /\b(?:left|right) bank\b|\bbank\s*(?:one|two|[12])\b|\bb[12]\b/g;
const disputed = /\b(?:not|never|neither|either|or|wrong|didn't|wasn't|would|could|will|should|supposed|without|instead|expected|simulated)\b/;
const trimMetric = /\b(?:trim|correction)s?\b|\b(?:ltft|stft)\b/;

function cylinder(text: string) {
  const matches = [...text.matchAll(cylinderLabel)];
  if (matches.length !== 1) return;
  const [label, digits] = matches[0];
  return digits ?? (label.match(/^\d+/)?.[0] || String(ordinals.indexOf(label.split(" ")[0]) + 1));
}

// In a coordinated cylinder test, "on the fifth" can inherit the named cylinder.
const ellipticalCylinder = new RegExp(String.raw`\bon (?:the )?(${ordinals.join("|")})$`);

function bank(text: string) {
  const matches = text.match(bankLabel);
  if (matches?.length !== 1) return;
  const label = matches[0];
  if (/left|right/.test(label)) return label;
  return /1|one/.test(label) ? "bank 1" : "bank 2";
}

export function timeSample(text: string) {
  const named = text.match(/\b(?:one|first|second|third) (?:run|pass|scan frame|snapshot|(?:up|down)?shift)\b/g);
  const days = text.match(/\b(?:today|yesterday|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/g);
  const asserted = !disputed.test(text) && !/\b(?:if|whether)\b/.test(text);
  return {
    day: days?.length === 1 ? days[0] : undefined,
    run: named?.length === 1 ? named[0].replace(/^one /, "first ") : undefined,
    separate: asserted && /\b(?:separate|different) (?:loads?|runs?|days?|pass(?:es)?|snapshots?|scan frames?|(?:up|down)?shifts?)\b/.test(text),
    subsequent: asserted && /\b(?:another|next|later) (?:load|run|day|pass|snapshot|scan frame|(?:up|down)?shift)\b/.test(text),
  };
}

export function differentEvents(a: ReturnType<typeof timeSample>, b: ReturnType<typeof timeSample>) {
  const relative = (day: string) => day === "today" || day === "yesterday";
  return a.separate || b.separate || b.subsequent
    || Boolean(a.day && b.day && relative(a.day) === relative(b.day) && a.day !== b.day)
    || Boolean(a.run && b.run && a.run.split(" ")[0] !== b.run.split(" ")[0]);
}

// Bind each identity to the observed test or channel before consulting a relationship.
// An ordinal in the question, a reference passage or a proposed test is never a sample.
export function workshopComparisonPair(inquiry: string) {
  if (inquiry.length > 1500 || !/#\d|cyl|bank|\bb[12]\b|turbine|input|output/i.test(inquiry)) return;
  const { stem, choices } = readInquiryMessage(inquiry);
  if (choices) return;
  const report = workshopReport(stem);
  const question = report.at(-1);
  if (question?.role !== "question") return;
  const observations = report.slice(0, -1);
  if (!observations.length || observations.some(s => s.role !== "observation" || disputed.test(s.text) || /^correction[:,]/.test(s.text))) return;
  const samples = observations.flatMap(s => s.text.split(/\s+(?:and|with)\s+(?=(?:the |my |our )?(?:dry|wet|oil[- ]assisted|cyl|input|output|turbine|bank|b[12]\b|left bank|right bank))/))
    .filter(s => !/^the (?:first|second) (?:number|reading) was (?:higher|lower)$/.test(s));
  if (samples.length !== 2) return;
  const [a, b] = samples;
  if (/\b(?:rings?|sealing|compression)\b/.test(question.text) && /\b(?:compression|rings?)\b/.test(stem.toLowerCase())) {
    const dry = samples.find(s => /\bdry\b/.test(s));
    const wet = samples.find(s => /\b(?:wet|oil[- ]assisted|add(?:ed|ing) oil)\b/.test(s));
    if (dry && wet && dry !== wet) {
      const initial = cylinder(dry);
      const ordinal = initial && ellipticalCylinder.exec(wet)?.[1];
      const retest = cylinder(wet) ?? (ordinal ? String(ordinals.indexOf(ordinal) + 1) : undefined);
      if (initial && retest && initial !== retest) return { subject: "principle:dry-wet-comparison" as const, initial, retest };
    }
  }
  if (/\b(?:slip\w*|ratio)\b/.test(question.text)) {
    const shaft = (s: string) => {
      const roles = s.match(/\b(?:turbine|input|output)\b/g);
      if (roles?.length === 1 && /\b(?:rpm|speed)\b/.test(s)) return roles[0] === "output" ? "output" : "input";
    };
    const first = shaft(a), second = shaft(b);
    if (first && second && first !== second && differentEvents(timeSample(a), timeSample(b)))
      return { subject: "principle:shaft-speed-comparison" as const };
  }
  if (/\b(?:leak|lean|rich)\b/.test(question.text)) {
    const raised = samples.find(s => /\b(?:(?:raised|higher|elevated) (?:rpm|speed)|fast idle|[1-9]\d{3} rpm)\b/.test(s));
    const idle = samples.find(s => s !== raised && /\b(?:idle|idling)\b/.test(s));
    if (idle && raised && trimMetric.test(idle) && trimMetric.test(raised)) {
      const initial = bank(idle), retest = bank(raised);
      // Left/right and numbered banks need a vehicle-specific mapping.
      if (initial && retest && initial !== retest && initial.startsWith("bank") === retest.startsWith("bank"))
        return { subject: "principle:fuel-correction-comparison" as const, initial, retest };
    }
  }
}

// Continue a single observation across the turn boundary. A previous question,
// correction, reference or topic switch cannot establish the other half of a test.
export function continuedWorkshopComparison(previous: string | undefined, latest: string) {
  if (!previous || !latest.includes("?") || /[?\n]|\b(?:correction|reference):/i.test(previous) ||
    /\b(?:new|separate|unrelated|different) (?:vehicle|car|problem|question|issue)\b|\b(?:reference|correction):/i.test(latest)) return;
  const inquiry = previous.replace(/[.\s]+$/, "") + ". " + latest;
  return workshopComparisonPair(inquiry) ? inquiry : undefined;
}
