import { mechanic100Sources } from "./mechanic-100-sources";

export const weakVentAirflow = /\b(?:weak|low|no) (?:vent )?airflow\b|\b(?:vent )?airflow (?:(?:is|feels|gets) (?:weak|low)|(?:drops|fades|weakens))\b/i;
const delayedAirflow = /\b(?:after|in) (?:about |around )?(?:\d+\s*(?:minutes?|mins?|hours?)|a (?:long (?:drive|trip)|while))\b/i;
const weakFromStart = /\b(?:weak from (?:the )?start|immediately weak|as soon as (?:i|we) turn it on)\b/i;
const blowerContinues = /\b(?:fan|blower) (?:still runs|keeps running|keeps blowing|sounds (?:the same|normal)|speed stays (?:the )?same)\b/i;
const { volvoAirflowDiagnostic, porscheEvaporatorAirflow } = mechanic100Sources;

export function getWeakAirflowProgress(message: string) {
  if (!weakVentAirflow.test(message)) return undefined;
  const delayed = delayedAirflow.test(message);
  const icingPattern = delayed && blowerContinues.test(message);
  const { title: label, href } = icingPattern ? porscheEvaporatorAirflow : volvoAirflowDiagnostic;
  return {
    detail: icingPattern
      ? "When airflow fades but the blower keeps running, an air-path restriction is worth checking. Evaporator icing is one possibility if it appears during the airflow loss."
      : "Weak airflow calls for checking how much air the blower delivers and whether anything is blocking or diverting it.",
    nextChecks: [icingPattern
      ? "Tell the shop how long the A/C ran before airflow faded and that the blower kept running. Ask it to check for evaporator icing and other obstructions during the event."
      : "Tell the shop what changed at the affected vents and whether the blower sound changed. Ask it to check the cabin filter, blower and airflow doors."],
    question: delayed || weakFromStart.test(message)
      ? undefined : "Is the airflow weak from the start, or does it fade after the A/C has run for a while?",
    sources: [{ label, href }],
  };
}
