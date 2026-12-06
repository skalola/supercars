import { incompleteMonitorDescription } from "./obd-record-guidance";
import { getDiagnosticCodeReference } from "./diagnostic-code-reference";
import { mechanic100Sources } from "./mechanic-100-sources";

const { fordIdleTrim, epaMonitorReadiness } = mechanic100Sources;
const leanIdleClue = /\b(?:rough|worse|surges?|stalls?)\s+at\s+idle\b|\b(?:fuel )?trims?\b[^.!?]{0,28}\b(?:high|positive) at idle\b/i;
const catalystMonitorIncomplete = /\b(?:catalyst|cat) (?:readiness )?monitor (?:is |says |shows )?(?:not ready|incomplete|has not run|hasn't run)\b/i;

type InspectionRule = {
  priority: number;
  applies: (codes: readonly string[], observations: string) => boolean;
  check: string;
  source: { label: string; href: string };
};

const inspectionRules: readonly InspectionRule[] = [
  {
    priority: 60,
    applies: (codes) => codes.includes("P0234") && codes.includes("P0299"),
    check: "Save the freeze frame and status for each boost code separately. Underboost and overboost may have occurred at different times. Compare the target, measured pressure and control command within each event.",
    source: { label: mechanic100Sources.vwBoostSignals.title, href: mechanic100Sources.vwBoostSignals.href },
  },
  {
    priority: 30,
    applies: (codes) => codes.includes("P0171") && codes.includes("P0174"),
    check: "Both banks reported lean. Check what they share, such as the intake air path and fuel supply, before testing or replacing a sensor on either bank.",
    source: { label: "GM dual-bank lean example (vehicle scope listed)", href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10172780-9999.pdf" },
  },
  {
    priority: 40,
    applies: (codes, text) => (codes.includes("P0171") || codes.includes("P0174")) && leanIdleClue.test(text),
    check: "Ask the shop to compare fuel trims at idle and at higher engine speed for the same bank. If the correction eases away from idle, have it look for an intake leak and verify the source.",
    source: { label: fordIdleTrim.title, href: fordIdleTrim.href },
  },
  {
    priority: 45,
    applies: (codes, text) => (codes.includes("P0420") || codes.includes("P0430")) && catalystMonitorIncomplete.test(text),
    check: incompleteMonitorDescription + " Save the full scan and wait for a valid completed monitor result before judging the catalyst from this scan.",
    source: { label: epaMonitorReadiness.title, href: epaMonitorReadiness.href },
  },
  {
    priority: 50,
    applies: (codes) => {
      const families = new Set(codes.map((code) => getDiagnosticCodeReference(code)?.family));
      return families.has("CATALYST") && families.has("MISFIRE");
    },
    check: "Investigate the misfire alongside the catalyst code before pricing a converter. The combined scan result calls for checking both systems.",
    source: { label: "Honda example of overlapping catalyst and misfire codes", href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10162452-0001.pdf" },
  },
];

export function prioritizeDiagnosticInspections(codes: readonly string[], observations: string, baseChecks: readonly string[]) {
  const matches = inspectionRules.filter((rule) => rule.applies(codes, observations))
    .sort((left, right) => right.priority - left.priority);
  return {
    checks: [...matches.map((rule) => rule.check), ...baseChecks].slice(0, 4),
    sources: matches.map((rule) => rule.source),
  };
}
