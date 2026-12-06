import { operatingPrincipleSubject } from "./operating-principle-index";
import { workshopTheorySubject } from "./workshop-relationship-index";
import { asksForManualExplanation, manualInquiryKind } from "./manual-grounding";
import { workshopComparisonPair } from "./workshop-comparison-pair";
import { orderedReadings } from "./ordered-readings";
import { canonicalUnit, measurementUnits, type Reading } from "./engineering-units";
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const quantities = new RegExp(
  "(?<![\\w.,+−-])([+−-]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?|[+−-]?\\.\\d+)\\s*(" +
    measurementUnits.map(escape).join("|") +
    ")(?![\\w²³])",
  "gu",
);
export type NumericObservation = Reading & {
  id: string;
  turn: number;
  start: number;
  end: number;
  quote: string;
  unitInherited?: true;
  seriesPosition?: number;
  spreadLimit?: true;
};
export function engineeringObservations(turns: readonly string[]) {
  const readings: NumericObservation[] = [];
  turns.forEach((text, turn) => {
    const series = orderedReadings(text);
    for (const m of text.matchAll(quantities)) {
      const unit = canonicalUnit(m[2]),
        value = Number(m[1].replaceAll(",", "").replace("−", "-"));
      if (!unit || !Number.isFinite(value)) continue;
      const list = series.find((group) => group.values.at(-1)?.start === m.index);
      for (const [index, reading] of (list?.values.slice(0, -1) ?? []).entries()) {
        readings.push({ ...reading, turn, seriesPosition: index + 1, id: "q" + readings.length, unitInherited: true });
      }
      // In "range 20 to 30 psi" the trailing unit applies to both bounds. Keep the original span.
      const prefix = text.slice(0, m.index);
      const first = prefix.match(
        /\b(?:range(?:\s+is|\s+of)?|between|from)\s+([+−-]?\d+(?:\.\d+)?)\s*(?:to|and|–|—)\s*$/iu,
      );
      if (first && first.index !== undefined) {
        const start = first.index + first[0].indexOf(first[1]);
        readings.push({
          id: "q" + readings.length,
          turn,
          start,
          end: start + first[1].length,
          quote: first[1],
          value: Number(first[1].replace("−", "-")),
          unit,
          unitInherited: true,
        });
      }
      readings.push({
        id: "q" + readings.length,
        turn,
        start: m.index!,
        end: m.index! + m[0].length,
        quote: m[0],
        ...(list && { seriesPosition: list.values.length }),
        ...(/(?:maximum (?:allowed |permitted )?spread|(?:allowed|permitted) spread|spread limit)\s*(?:is\s+|of\s+|[:=]\s*)?$/i.test(prefix) && { spreadLimit: true as const }),
        value,
        unit,
      });
    }
  });
  return readings;
}
export function hasEngineeringQuantities(turns: readonly string[]) {
  return engineeringObservations(turns).length >= 2;
}
export function hasOutstandingCalculation(turns: readonly string[], existingAnswer = "") {
  const latest = turns.at(-1) ?? "";
  return /\b(?:calculate|convert|compute)\b/i.test(latest)
    && !/\b(?:factory|specification|torque spec|safe to|should I drive)\b/i.test(latest)
    && engineeringObservations([latest]).length > 0
    && !engineeringObservations([existingAnswer]).length && !workshopComparisonPair(latest);
}
export function cognitiveEligible(
  turns: readonly string[],
  guidance: {
    urgency: string;
    title?: string;
    showParts?: boolean;
    observationsUnavailable?: boolean;
    testComparisonStatus?: string;
    electricalPathFinding?: string;
    vehicleReferences?: readonly unknown[];
    topic?: string;
    question?: string;
    nextTest?: unknown;
    equivalentAnswers?: readonly string[];
  },
  audience: "OWNER" | "SHOP",
) {
  if (
    guidance.urgency === "IMMEDIATE" ||
    guidance.showParts ||
    guidance.observationsUnavailable ||
    guidance.testComparisonStatus || guidance.electricalPathFinding ||
    guidance.vehicleReferences?.length ||
    guidance.topic === "DIAGNOSTIC_CODE" ||
    guidance.topic === "OBD_RECORD"
  )
    return false;
  if (guidance.equivalentAnswers?.length || guidance.nextTest) {
    return hasOutstandingCalculation(turns,guidance.title);
  }
  if (
    audience === "SHOP" ||
    (turns.length === 1 && asksForManualExplanation(manualInquiryKind(turns[0])) &&
      !!(operatingPrincipleSubject(turns[0]) || workshopTheorySubject(turns[0]))) ||
    hasEngineeringQuantities(turns) ||
    (/\bconvert\b/i.test(turns.at(-1) ?? "") && engineeringObservations(turns).length > 0)
  )
    return true;
  return Boolean(
    guidance.question &&
      /[?]|\b(?:explain|calculate|diagnose|measure|compare|interpret)\b/i.test(turns.at(-1) ?? ""),
  );
}

// An exact standalone conversion has no implied vehicle specification or diagnostic conclusion.
export function directUnitConversion(turns: readonly string[]) {
  if (turns.length !== 1) return null;
  const match =
    /^(?:[Pp]lease )?[Cc]onvert (?:\d+(?:\.\d+)?|\.\d+) (\S+) (?:in|into|to) ([\w°Ω²³·/]+)[?.!]?$/u.exec(
      turns[0].trim(),
    );
  if (!match) return null;
  const from = canonicalUnit(match[1]),
    to = canonicalUnit(match[2]);
  return from && to && from !== to ? { from, to } : null;
}
