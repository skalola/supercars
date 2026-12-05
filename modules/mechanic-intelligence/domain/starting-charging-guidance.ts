import type { ConsumerGuidance } from "./consumer-guidance";
import { createFamilyGuidance, describeDiagnosticCheck } from "./family-symptom-guidance";
import { measurementRevision } from "./measurement-report";
import { mechanic100Sources } from "./mechanic-100-sources";
import { startingChargingEvidence } from "./starting-charging-evidence";

const matchFamily = createFamilyGuidance(startingChargingEvidence);
const separateCircuit = /\b(?:traction (?:battery|pack)|high[- ]voltage|(?:24|48)[ -]?(?:v|volt) (?:battery|system|bank)|charge port|charging station)\b/i;
const terminalPair = /\b(?:from|between|across) (?:the |one |a )?(?:positive |negative |battery )?post (?:to|and) (?:its |its own |the |the battery )?clamp\b/i;
const restingReading = /\b(?:at rest|resting voltage|open[- ]circuit voltage|battery voltage looks (?:good|normal))\b/i;
const loadFailure = /\b(?:(?:failed|fails) (?:the |a |its )?(?:battery )?load test|load test (?:failed|fails))\b/i;
const lamp = /\b(?:charging system (?:warning|problem)|(?:battery|charging) (?:warning )?(?:light|indicator))\b/i;
const onRoad = /\b(?:while (?:i (?:was|am) )?driving|while in ready|with the engine running)\b/i;
const lampClears = /\b(?:goes|went|turns|turned) (?:off|out) (?:once|after|when) (?:the (?:engine|car) starts?|i start|ready)\b/i;
const chargingSource = { label: mechanic100Sources.hondaChargingIndicator.title, href: mechanic100Sources.hondaChargingIndicator.href };

export function getStartingChargingGuidance(message: string): ConsumerGuidance | undefined {
  const current = measurementRevision(message)?.text ?? message;
  if (/^(?:what (?:is|are)|explain|define)\b/i.test(current.trim())) return undefined;
  const lampReport = current.replace(/\b(?:does not|doesn't|will not|won't) (?:go|turn) (?:off|out)\b/gi, "stays on")
    .replace(/\bdo not drive\b/gi, "stop vehicle");
  const clauses = lampReport.split(/[!?;\n]|\.(?!\d)|\bbut\b/i);
  const reported = clauses.filter((clause) => !/\b(?:no|never|not|without|didn't|doesn't|ruled out|hypothetically|if)\b/i.test(clause));
  const contact = reported.some((clause) => terminalPair.test(clause));
  const testConflict = reported.some((clause) => restingReading.test(clause)) && reported.some((clause) => loadFailure.test(clause));
  const explicit = contact ? startingChargingEvidence["battery-terminal-voltage-drop"]
    : testConflict ? startingChargingEvidence["battery-test-voltage-conflict"] : undefined;
  const guidance = explicit
    ? { title: explicit.title, detail: explicit.requirements[0], ...describeDiagnosticCheck(explicit.checks[0]) }
    : matchFamily(message);
  const reportedLamp = reported.some((clause) => lamp.test(clause));
  if (!guidance && !reportedLamp) return undefined;
  if (reportedLamp) {
    const activeWhileDriving = reported.some((clause) => onRoad.test(clause)
      && (lamp.test(clause) || /^(?:yes[, ]+)?while (?:i (?:was|am) )?driving$/i.test(clause.trim()) || /\b(?:it|light|warning) (?:stays on|is (?:still )?on|came (?:back )?on|comes (?:back )?on)\b/i.test(clause))
      && !/\b(?:goes|went|turns|turned|is) (?:off|out)\b/i.test(clause));
    const stopMessage = reported.some((clause) => /\b(?:says?|reads?|displays?) ["']?stop (?:safely|vehicle)\b/i.test(clause))
      || reported.some((clause) => /\b(?:charging system (?:warning|problem)|battery light)\s*[:,–-]\s*stop (?:safely|vehicle)\b/i.test(clause));
    if (activeWhileDriving || stopMessage) return {
      urgency: "IMMEDIATE", title: "Stop safely for an active charging warning",
      detail: "Pull over somewhere safe, follow the dashboard instructions and arrange assistance. Report the exact warning to the service provider and keep the vehicle parked.",
      sources: [chargingSource],
    };
  }
  const ambiguousEvWarning = reportedLamp && /\b(?:bev|ev|fully electric|battery[- ]electric)\b/i.test(message)
    && !/\b(?:12[- ]?(?:v|volts?)|auxiliary)\b/i.test(message);
  if (separateCircuit.test(message) || ambiguousEvWarning) return {
    urgency: "UNDETERMINED", title: "Confirm which electrical system reported the fault",
    detail: "The 12-volt battery, traction battery and plug-in charging equipment have different tests.",
    question: "Which battery, display or charging equipment supplied the reading or warning?",
    nextChecks: ["Share the original report. Leave high-voltage equipment closed for qualified service."], sources: [],
  };
  if (reportedLamp) {
    if (reported.some((clause) => lampClears.test(clause))) return {
      urgency: "UNDETERMINED", title: "Check the charging light’s startup sequence",
      detail: "A light that appears at key-on and goes out once the system is running can be the normal indicator check. Confirm that sequence in the owner’s manual. If it returns while driving, stop safely and follow the warning.",
      sources: [chargingSource],
    };
    const family = startingChargingEvidence["charging-warning"];
    return { urgency: "UNDETERMINED", title: family.title, detail: family.requirements[0], ...describeDiagnosticCheck(family.checks[0]),
      question: "Does the warning stay on with the engine running or in READY, or go out after startup?", pendingCheck: "BATTERY_TESTS" };
  }
  return guidance ? { ...guidance, urgency: "UNDETERMINED", pendingCheck: "BATTERY_TESTS" } : undefined;
}
