import type { ConsumerGuidance } from "./consumer-guidance";
import type { DiagnosticFamily } from "./mechanic-100-family";
import { mechanic100Sources } from "./mechanic-100-sources";
import { drivelineChassisEvidence } from "./driveline-chassis-evidence";
import { lubricationNetworkEvidence } from "./lubrication-network-evidence";
import { oilPressureWarningGuidance } from "./vehicle-urgent-guidance";
import { workshopReport } from "./workshop-report";

const oilFamily = lubricationNetworkEvidence["low-oil-pressure-warning"];
const noiseFamily = drivelineChassisEvidence["differential-noise-on-coast"];

type Candidates<F extends DiagnosticFamily> = Partial<Record<F["hypotheses"][number]["id"], RegExp>>;
const oilCandidates = {
  "physical-engine-oil-pressure-loss": /\b(?:low (?:engine )?oil pressure|(?:actual|physical|mechanical) (?:oil )?pressure (?:loss|problem))\b/,
  "oil-pressure-indication-fault": /\b(?:(?:oil[- ]pressure|pressure) (?:switch|sender|sensor)|(?:switch|sender|wiring|indication) (?:fault|problem))\b/,
} satisfies Candidates<typeof oilFamily>;
const noiseCandidates = {
  "coast-noise-from-wheel-or-tire": /\b(?:wheel[- ](?:end[- ])?bearing|wheel end|tires?|tyres?)\b/,
  "coast-noise-from-final-drive": /\b(?:differential|final[- ]drive)\b/,
  "manual-transaxle-gearbox-noise": /\b(?:input[- ]shaft|gearbox|transmission) bearing\b/,
} satisfies Candidates<typeof noiseFamily>;

// Mentions identify proposed explanations only. Retrieve a check whose
// authored coverage includes every named alternative, without ranking faults.
function separatingCheck(family: DiagnosticFamily, aliases: Readonly<Record<string, RegExp>>, text: string) {
  const named = family.hypotheses.filter(h => aliases[h.id]?.test(text));
  if (named.length < 2) return;
  const checks = family.checks.filter(check => named.every(h => check.distinguishes.includes(h.id)));
  if (checks.length !== 1) return;
  const check = checks[0];
  return { action: check.action, sources: check.sources.map(id => ({ label: mechanic100Sources[id].title, href: mechanic100Sources[id].href })) };
}

const comparisonIntent = /\b(?:distinguish|differentiate|separate|tell (?:which|whether|.*?apart)|narrow (?:it|this) down|identify which|which (?:one|bearing|part|fault)|decide (?:which|between))\b/;
const oilWarning = /\b(?:oil[- ]pressure (?:lamp|light|warning)|red oil light)\b/;
const rollingNoise = /\b(?:hum|whine|growl|rumble|noise)\b/;
const roadSpeed = /\b(?:road speed|vehicle speed|\d+\s*(?:mph|km\/h))\b/;

// Serve a request to choose a discriminating check. A report with completed
// localization or pressure measurements needs interpretation of those results.
export function candidateComparison(raw: string): ConsumerGuidance | undefined {
  if (!raw.includes("?") || !comparisonIntent.test(raw.toLowerCase())) return;
  const statements = workshopReport(raw);
  const questions = statements.filter(s => s.role === "question");
  if (questions.length !== 1 || !comparisonIntent.test(questions[0].text)) return;
  const facts = statements.filter(s => s.role === "observation").map(s => s.text);
  const text = [...facts, questions[0].text].join(". ");
  // Explicitly excluded candidates are not live alternatives.
  if (statements.some(s => /\b(?:ruled out|excluded|already replaced|localized to|isolated to|confirmed (?:fault|source))\b/.test(s.text))) return;
  const oil = facts.some(line => oilWarning.test(line) && !/\b(?:no|never|without|not|off)\b/.test(line));
  const noise = facts.some(line => rollingNoise.test(line)) && facts.some(line => roadSpeed.test(line));
  if (oil === noise) return;
  if (oil) {
    if (/\b\d+(?:\.\d+)?\s*(?:psi|kpa|bar)\b|\b(?:mechanical|shop|test) gauge (?:confirmed|showed|read|measured)\b/.test(text)) return;
    const check = separatingCheck(oilFamily, oilCandidates, text);
    if (!check) return;
    const condition = facts.some(line => oilWarning.test(line) && /\bhot idle\b/.test(line)) ? " at hot idle" : " under the warning conditions";
    return { ...oilPressureWarningGuidance,
      detail: oilPressureWarningGuidance.detail + ` A dipstick measures oil level. Have the shop compare the reading from a calibrated mechanical gauge${condition} with the dash indication when the applicable service procedure permits testing. ${check.action}`,
      sources: check.sources };
  }
  const check = separatingCheck(noiseFamily, noiseCandidates, text);
  if (!check) return;
  return { urgency: "UNDETERMINED", title: "Localize the road-speed noise",
    detail: `Several rotating parts track road speed. Comparing gears at one road speed alone cannot identify the noisy bearing. ${check.action}`,
    sources: check.sources };
}
