import { describeFamilyGuidance } from "./family-symptom-guidance";
import { hvacEvidence } from "./hvac-evidence";
import { mechanic100Sources } from "./mechanic-100-sources";

export const weakVentAirflow = /\b(?:weak|low|no) (?:vent )?airflow\b|\b(?:vent )?airflow (?:(?:is|feels|gets) (?:weak|low)|(?:drops|fades|weakens))\b/i;
const delayedAirflow = /\b(?:after|in) (?:about |around )?(?:\d+\s*(?:minutes?|mins?|hours?)|a (?:long (?:drive|trip)|while))\b/i;
const weakFromStart = /\b(?:weak from (?:the )?start|immediately weak|as soon as (?:i|we) turn it on)\b/i;
const blowerContinues = /\b(?:fan|blower) (?:still runs|keeps running|keeps blowing|sounds (?:the same|normal)|speed stays (?:the )?same)\b/i;
const { volvoAirflowDiagnostic } = mechanic100Sources;

export function getWeakAirflowProgress(message: string) {
  if (!weakVentAirflow.test(message)) return undefined;
  const delayed = delayedAirflow.test(message);
  const icingPattern = delayed && blowerContinues.test(message);
  if (icingPattern) return describeFamilyGuidance(hvacEvidence["evaporator-icing"]);
  const { title: label, href } = volvoAirflowDiagnostic;
  return {
    detail: "Weak airflow calls for checking how much air the blower delivers and whether anything is blocking or diverting it.",
    nextChecks: ["Tell the shop what changed at the affected vents and whether the blower sound changed. Ask it to check the cabin filter, blower and airflow doors."],
    question: delayed || weakFromStart.test(message)
      ? undefined : "Is the airflow weak from the start, or does it fade after the A/C has run for a while?",
    sources: [{ label, href }],
  };
}
