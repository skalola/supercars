import type { ConsumerGuidance } from "./consumer-guidance";
import { measurementRevision, measurementStatements } from "./measurement-report";
import { valveRetentionEvidence as evidence } from "./valve-retention-evidence";

const valveContext = /\b(?:valve[- ](?:spring|stem|keeper|cotter|lock|retainer|retention)|(?:intake|exhaust) valve|valvetrain)\b|\bvalve (?:keepers|locks|cotters|retainers)\b/;
const hardware = /\b(?:keepers?|locks?|cotters?|retainers?|(?:stem )?grooves?|valve retention)\b/;
const otherSystem = /\b(?:tire|tyre|schrader|door lock|wheel lock|glove box|hood latch|cotter pin)\b/;
const keeper = String.raw`(?:keeper|lock|cotter)(?:s| half| halves)?`;
const retainer = String.raw`retainer(?: cone| taper)?`;
const groove = String.raw`(?:stem )?groove`;
const damaged = String.raw`(?:cracked|chipped|burred|deformed|broken|worn|damaged)`;
const displaced = String.raw`(?:missing|upside[- ]down|inverted|unseated|not (?:fully )?seated|out of (?:place|position|the groove)|(?:sitting |sits? |is )?(?:higher|proud)|loose|dislodged)`;

// Bind each observation to its own component. Damage elsewhere in a report
// does not establish a fault at this interface.
function condition(part: string, state: string) {
  return new RegExp(String.raw`\b(?:${part}\s+(?:(?:is|are|was|were|looks?|sits?|appears?)\s+)?${state}|${state}\s+(?:valve (?:spring |stem )?)?${part})\b`);
}
const inspections = [
  { key: "groove", label: "Valve stem groove damage", pattern: condition(groove, damaged),
    noun: /\b(?:burr|chip|crack|wear|damage) (?:on|in|at) (?:the |a )?(?:valve )?(?:stem )?groove\b/ },
  { key: "retainer", label: "Valve spring retainer damage", pattern: condition(retainer, damaged),
    noun: /\b(?:crack|chip|wear|damage) (?:on|in|at) (?:the |a )?(?:valve spring )?retainer\b/ },
  { key: "seating", label: "Valve keeper retention needs attention", pattern: condition(keeper, `(?:${displaced}|${damaged})`),
    noun: /\b(?:only one keeper (?:is )?(?:installed|present)|(?:keeper|lock|cotter) (?:came|fell|popped) out)\b/ },
] as const;

function observed(clause: string) {
  const statement = measurementStatements(clause).replace(/\bnot (fully )?seated\b/g, "unseated");
  if (/\b(?:check(?:ing)? (?:for|whether)|look(?:ing)? for|rule out|ruled out|possibilit\w*|example|already replaced|since replaced|corrected|repaired)\b/.test(statement)) return "";
  if (/\b(?:no|not|neither|without|never|maybe|possibly|suspect\w*|if|could|would|might|previously|used to)\b|n['’]t\b/.test(statement)) return "";
  return statement;
}

function taperAngle(text: string, component: string) {
  const angle = String.raw`(\d+(?:\.\d+)?)\s*(?:°|[- ]?degrees?\b)`;
  const name = String.raw`(?:valve(?: spring)? )?${component}\b`;
  const patterns = [new RegExp(String.raw`${angle}\s+${name}`, "g"),
    new RegExp(String.raw`${name}\s+(?:is |are |has |have )?(?:a )?${angle}`, "g")];
  if (/\b(?:or|maybe|unsure|not)\b/.test(text)) return;
  const values = patterns.flatMap(pattern => [...text.matchAll(pattern)].map(hit => Number(hit[1])));
  if (values.length === 1 && values[0] > 0 && values[0] < 90) return values[0];
}

export function valveRetentionGuidance(raw: string, earlier?: string): ConsumerGuidance | undefined {
  // Exam options are candidate answers. Scope both turns before inspecting observations.
  const stem = (turn: string) => turn.split(/(?:^|\s)A[.)]\s+(?=[\s\S]*?\sB[.)]\s)/i)[0].toLowerCase();
  const current = stem(raw);
  const prior = earlier ? stem(earlier) : "";
  if (otherSystem.test(current) || !hardware.test(current)
    || !(valveContext.test(current) || valveContext.test(prior) && !otherSystem.test(prior))) return;
  const report = measurementRevision(current)?.text ?? current;
  // Preserve question punctuation so guesses and hypothetical damage stay out of findings.
  const findings = report.split(/(?<=[;!?])|\.(?=\s|$)|\s+(?:but|however)\s+|,\s*(?=(?:one|the|both|can|should|is it) )/).map(observed);
  const issues = inspections.filter(check => findings.some(text => check.pattern.test(text) || check.noun.test(text)));
  if (!issues.length && /\b(?:lift|travel|height|measured|lbf)\b/.test(current)
    && !/\b(?:keepers?|locks?|cotters?|grooves?|valve retention)\b/.test(current)) return;
  const sources = (keys: readonly (keyof typeof evidence)[]) => keys.map(key => {
    const source = evidence[key].source;
    return { label: source.publisher + " — " + source.revision, href: source.url };
  });
  if (issues.length) {
    const bench = !/\b(?:installed|assembled|on the engine)\b/.test(report) && /\b(?:on (?:the |a )?bench|spare|uninstalled|removed from the engine)\b/.test(report);
    const action = bench ? "Keep this hardware out of service." : "Keep the engine off until the valve is securely retained.";
    return { urgency: bench ? "UNDETERMINED" : "IMMEDIATE", title: issues.map(issue => issue.label).join(". "),
      detail: action + " " + issues.map(issue => evidence[issue.key].relationship).join(" "),
      nextChecks: ["Verify the keeper pair, retainer cone and valve stem groove together using the service procedure for this engine. A spring load test checks force only."],
      sources: sources(issues.map(issue => issue.key)) };
  }
  if (/\b(?:degrees?|tapers?|angles?|compatib\w*|interchange\w*|part numbers?|groove profiles?|stem diameter)\b|°/.test(report)) {
    const lockAngle = taperAngle(report, "(?:locks?|keepers?|cotters?)");
    const retainerAngle = taperAngle(report, "retainers?");
    const comparison = lockAngle !== undefined && retainerAngle !== undefined && lockAngle !== retainerAngle
      ? `The reported ${lockAngle}° locks and ${retainerAngle}° retainer have incompatible tapers. `
      : "Verify the specified taper on both parts. ";
    return { urgency: "UNDETERMINED", title: "Verify the lock and retainer combination",
      detail: comparison + evidence.compatibility.relationship,
      question: "Which valve, lock and retainer part numbers does the supplier list together?", sources: sources(["compatibility"]) };
  }
  const seated = findings.some(text => /\bboth (?:keepers|locks|cotters) (?:are |were )?(?:fully |correctly |properly )?seated\b/.test(text));
  if (seated) return { urgency: "UNDETERMINED", title: "Both keeper halves were reported seated",
    detail: "That observation supports seating at the time of inspection. Verify the hardware application and inspect the retainer cone and stem groove for wear or damage before making a reuse decision.",
    sources: sources(["seating", "retainer", "groove"]) };
  return { urgency: "UNDETERMINED", title: "Check how the keepers seat in the retainer",
    detail: evidence.seating.relationship + " A normal seat or open load only establishes spring force at the test height.",
    nextChecks: ["If a keeper is missing or out of position, keep the engine off until the assembly has been checked."],
    question: "On the assembled valve, are both keepers present, correctly oriented and seated, and what condition are the retainer cone and stem groove in?",
    sources: sources(["seating", "retainer"]) };
}
