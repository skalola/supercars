import { cabinTemperatureChecks } from "./cabin-temperature-checks";
import type { ConsumerGuidance } from "./consumer-guidance";
import { createFamilyMatcher, describeDiagnosticCheck, describeFamilyGuidance } from "./family-symptom-guidance";
import { hvacEvidence } from "./hvac-evidence";
import { mechanic100Sources } from "./mechanic-100-sources";
import { measurementRevision } from "./measurement-report";

import { workshopReport } from "./workshop-report";

const matchFamily = createFamilyMatcher(hvacEvidence);
export function matchHvacFamily(message: string) {
  return matchFamily(message.replace(/\ba\/c\b/gi, "AC"));
}

export function outletSelectionInquiry(message: string): ConsumerGuidance | undefined {
  if (/\b(?:safe|drive home|visibility|cannot see|smoke|fire|overheat\w*)\b/i.test(message)) return;
  const rows = workshopReport(message);
  const questions = rows.filter(row => row.role === "question").map(row => row.text).join(" ");
  if (!/\b(?:outlet|direction|control|door|distribution|mode)\b/.test(questions)) return;
  const reports = rows.filter(row => row.role !== "question");
  if (!reports.length || reports.some(row => row.role !== "observation")) return;
  const facts = reports.map(row => row.text).join(" ");
  if (/\b(?:not|never|no|fixed|repaired|resolved|smoke|visibility)\b|n't/.test(facts)) return;
  const outlet = /\bonly\b[^.!?;]{0,35}\b(floor|dash(?:board)?|windshield|defrost|panel) (?:vents?|outlets?)\b/.exec(facts);
  if (!outlet || !/\b(?:air|blower|airflow)\b/.test(facts)) return;
  const selection = facts.slice(outlet.index + outlet[0].length);
  const normalizeOutlet = (name:string) => ({dashboard:"dash", panel:"dash", windshield:"defrost"} as Record<string,string>)[name] ?? name;
  const selected = /\b(?:even when (?:i |we )?(?:select|choose)|despite selecting) (?:the )?(floor|dash(?:board)?|windshield|defrost|panel)\b/.exec(selection);
  if (selected && normalizeOutlet(selected[1]) === normalizeOutlet(outlet[1])) return;
  if (!selected && !/\bregardless of (?:the )?(?:selected outlet|mode selection|setting|mode|selection)\b/.test(selection)) return;
  return {...describeFamilyGuidance(hvacEvidence["vent-mode-will-not-change"]), informationalObjective:true};
}

export const unevenVents = /\b(?:one side|only (?:the )?(?:driver(?:'s)?|passenger) side)\b[^.!?]{0,22}\b(?:warmer|warm|hot)\b|\b(?:driver(?:'s)?|passenger) side\b[^.!?]{0,15}\b(?:is |blows )?warmer\b/i;
const coolsMoving = /\b(?:cools? (?:better|again)|gets? cold(?:er)?|(?:cooling|AC) improves?|only cools?) (?:once |when |while |on )?(?:i(?:'m| am)? |the car is )?(?:moving|driving|the highway)\b/i;
const negation = /\b(?:not|no|never|if|without|didn't|doesn't|isn't|wasn't)\b/i;
const audibleBlower = /\b(?:i can hear (?:the )?(?:fan|blower)|(?:fan|blower) (?:still runs|keeps running|is running|sounds normal))\b/i;

function reported(message: string, pattern: RegExp) {
  return message.split(/[.!?;,\n]|\b(?:and|but)\b/i).some(clause => {
    const hit = pattern.exec(clause);
    return hit && !negation.test(clause.slice(0, hit.index));
  });
}

export function getWindshieldVisibilityGuidance(message: string): ConsumerGuidance | undefined {
  const current = measurementRevision(message)?.text ?? message;
  if (!reported(current, /\b(?:(?:can't|cannot|can no longer) see (?:the road|through (?:my |the )?(?:windshield|windscreen))|(?:windshield|windscreen) (?:is )?(?:fogged over|iced over|completely fogged|too foggy to see)|(?:windshield|windscreen) (?:won't|will not) (?:clear|defog))\b/i)) return undefined;
  const source = mechanic100Sources.fordDefrost;
  return { urgency: "IMMEDIATE", title: "Stop safely if you cannot see through the windshield",
    detail: "If moving, slow down and pull over as soon as it is safe. Keep the vehicle parked until the windshield is clear and stays clear. Arrange assistance if the defroster cannot restore visibility.",
    sources: [{ label: source.title, href: source.href }] };
}

export function getSharedCoolingGuidance(message: string, followUp?: string): ConsumerGuidance {
  const family = hvacEvidence["both-sides-cooling-poorly"];
  if (followUp && reported(followUp, unevenVents)) return {
    urgency: "UNDETERMINED", title: "Compare the two zone temperatures",
    detail: "Your latest observation places the warmth on one side. Record readings from matching front outlets in the same run with both zones set alike.",
    ...describeDiagnosticCheck(cabinTemperatureChecks.zoneResponse), pendingCheck: "VENT_TEMPERATURES",
  };
  if (reported(message, coolsMoving)) return describeFamilyGuidance(family, family.checks[1]);
  return { ...describeFamilyGuidance(family), pendingCheck: "VENT_TEMPERATURES",
    question: followUp ? undefined : "On your last trip, did the air cool down once the vehicle was moving, or stay warm at road speed too?" };
}

export function getHvacFamilyGuidance(message: string, followUp?: string): ConsumerGuidance | undefined {
  const revision = measurementRevision(message);
  const current = revision?.text ?? message;
  let match = matchHvacFamily(message);
  if (!match && revision && followUp) {
    const prior = matchHvacFamily(message.slice(0, -followUp.length));
    if ((prior?.id === "blower-inoperative" && reported(current, audibleBlower))
      || (prior?.id === "both-sides-cooling-poorly" && (reported(current, coolsMoving) || reported(current, unevenVents)))) match = prior;
  }
  if (!match) return undefined;
  const { id, family } = match;
  if (id === "both-sides-cooling-poorly") return getSharedCoolingGuidance(current, followUp);
  if (id === "heater-cold-at-idle" && reported(current, /\b(?:my ev|battery[- ]electric|bev|electric (?:car|vehicle)|heat pump|electric resistance heater)\b/i)) {
    return { ...describeFamilyGuidance(family, family.checks[1]), title: "Check electric cabin heat while stopped",
      detail: "Cabin heat can come from a heat pump, a resistance heater or both. The operating mode and outside temperature matter when comparing output." };
  }
  if (id === "blower-inoperative" && reported(current, audibleBlower)) {
    return { ...describeFamilyGuidance(family), title: "Locate the airflow from the running blower",
      detail: "You can hear the blower. Check which outlets receive air before treating the motor as inoperative.",
      nextChecks: ["Tell the shop whether the floor, dash or windshield outlets deliver air when selected. Have it verify blower delivery and inspect the intake, filter and distribution doors."],
      sources: [mechanic100Sources.volvoAirflowDiagnostic, mechanic100Sources.gmModeLinkage].map(({ title: label, href }) => ({ label, href })) };
  }
  if (id === "blower-inoperative") return { ...describeFamilyGuidance(family),
    question: followUp ? undefined : "From the last time you used it, was the blower silent on every speed, or could you hear it running?" };
  return describeFamilyGuidance(family);
}
