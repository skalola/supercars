import type { ConsumerGuidance } from "./consumer-guidance";
import { extractDiagnosticCodes } from "./diagnostic-code-reference";
import { mechanic100Sources } from "./mechanic-100-sources";

const networkReport = /\b(?:multiple|several|two|three) (?:control )?modules\b[^.!?]{0,30}\b(?:lost communication|offline|unreachable|not responding)\b|\b(?:multiple|several) (?:u[- ]?codes|communication codes)\b/i;
const reachabilityReported = /\b(?:all modules respond|scanner (?:reaches|can reach) (?:every|all)|(?:abs|ecm|pcm|tcm|bcm|airbag|gateway)(?: module)? (?:is )?(?:unreachable|offline|not responding)|(?:no response|not responding) from (?:the )?(?:abs|ecm|pcm|tcm|bcm|airbag|gateway))\b/i;
const { subaruNetworkCodes } = mechanic100Sources;

export function getModuleNetworkGuidance(message: string): ConsumerGuidance | undefined {
  const codes = extractDiagnosticCodes(message).filter((code) => /^U0/.test(code));
  if (codes.length < 2 && !networkReport.test(message)) return undefined;
  return {
    urgency: "UNDETERMINED",
    topic: "DIAGNOSTIC_CODE",
    title: "Separate modules reporting codes from modules that are offline",
    detail: "Several communication codes can share a power, ground, or network fault. A module named in a code may simply have stopped responding during that event. The code list alone leaves the cause unresolved.",
    nextChecks: ["Save the full scan, including which module reported each code and whether it is current or stored. Ask the shop to compare affected modules’ shared power and grounds under load with the vehicle’s network layout."],
    question: reachabilityReported.test(message) ? undefined : "Which modules could the scanner reach, and which were unreachable?",
    sources: [{ label: subaruNetworkCodes.title, href: subaruNetworkCodes.href }],
  };
}
