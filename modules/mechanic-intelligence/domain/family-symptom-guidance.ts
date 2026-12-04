import type { ConsumerGuidance } from "./consumer-guidance";
import { normalizeDiagnosticWording } from "./diagnostic-wording";
import type { DiagnosticFamily } from "./mechanic-100-family";
import { mechanic100Sources } from "./mechanic-100-sources";
import { measurementRevision } from "./measurement-report";

function searchable(text: string) {
  return normalizeDiagnosticWording(text).replace(/\bmisfires\b/g, "misfire")
    .replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ").trim();
}

const negative = /\b(?:no|not|never|without|ruled out|no longer|doesn't|don't|didn't)\b/;
const batteryElectric = /\b(?:battery[- ]electric|fully electric|all[- ]electric|bev|my ev)\b/;
const diesel = /\b(?:diesel|tdi|duramax|power\s*stroke)\b/;

export function describeDiagnosticCheck(check: DiagnosticFamily["checks"][number]) {
  return {
    nextChecks: [check.action, check.prerequisite],
    sources: check.sources.map((id) => ({ label: mechanic100Sources[id].title, href: mechanic100Sources[id].href })),
  };
}

export function createFamilyMatcher(families: Record<string, DiagnosticFamily>) {
  const patterns = Object.entries(families).map(([id, family]) => ({
    id, family, phrases: family.symptomVariants.map(searchable),
  }));
  return function matchFamily(message: string, eligible?: (id: string) => boolean) {
    if (/^(?:what (?:is|are)|how (?:does|do)|explain|define)\b/i.test(message.trim())) return undefined;
    const current = measurementRevision(message)?.text ?? message;
    const clauses = current.split(/[.!?;,\n]|\bbut\s+(?!won't start|will not start|doesn't start)/i);
    for (const clause of clauses.reverse()) {
      const words = ` ${searchable(clause)} `;
      const matches = patterns.filter(({ id, family, phrases }) =>
        (!eligible || eligible(id))
        && (!batteryElectric.test(message) || family.architectures.includes("BATTERY_ELECTRIC"))
        && (!diesel.test(message) || family.architectures.some((architecture) => architecture === "DIESEL"))
        && phrases.some((phrase) => {
          const index = words.indexOf(` ${phrase} `);
          if (index < 0 || negative.test(words.slice(0, index))) return false;
          return !/^\s+(?:(?:is|was|has been) )?(?:ruled out|fixed|gone|resolved)\b/.test(words.slice(index + phrase.length + 1));
        }));
      if (matches.length > 1) return undefined;
      if (!matches.length) continue;
      return { id: matches[0].id, family: matches[0].family };
    }
  };
}

export function describeFamilyGuidance(family: DiagnosticFamily, check = family.checks[0]): ConsumerGuidance {
  return { urgency: "UNDETERMINED", title: family.title, detail: family.requirements[0], ...describeDiagnosticCheck(check) };
}

export function createFamilyGuidance(families: Record<string, DiagnosticFamily>) {
  const match = createFamilyMatcher(families);
  return (message: string, eligible?: (id: string) => boolean) => {
    const result = match(message, eligible);
    return result && describeFamilyGuidance(result.family);
  };
}
