import type { ConsumerGuidance } from "./consumer-guidance";

const dieselSource = { label: "Ford Super Duty example of DPF and DEF warning messages", href: "https://www.fordservicecontent.com/Ford_Content/Catalog/owner_information/2020-Ford-F-250_350_450_550_600-Owners-Manual-version-2_om_EN-US_03_2020.pdf#page=132" };
const evSource = { label: "Tesla Model Y example of charging-equipment and vehicle alerts", href: "https://www.tesla.com/ownersmanual/2020_2024_modely/en_ae/GUID-9A3F0F72-71F4-433D-B68B-0A472A9359DF.html" };
const evStopSource = { label: "Hyundai examples of EV stop and power-supply warnings", href: "https://ownersmanual.hyundai.com/full_webhelp/MEa/2026/en_US/topic_kz1_kw2_fcc.html" };

const dieselContext = /\b(?:diesel|dpf|def|adblue|exhaust fluid|exhaust filter|particulate filter)\b/i;
const evContext = /\b(?:ev|hybrid|electric (?:car|vehicle)|tesla|charge port|charging station|traction battery)\b/i;
const filterService = /\b(?:exhaust (?:filter )?over limit\b[^.!?]{0,16}\bservice now|(?:dpf|exhaust filter)\s+(?:service now|oversaturated|regeneration failed)|regeneration\s+(?:failed|was denied|was refused))\b/i;
const filterCleaning = /\b(?:drive to clean|drive to clean exhaust filter|exhaust filter (?:full|overloaded)|dpf full)\b/i;
const defFull = /\b(?:def|adblue|(?:diesel )?exhaust fluid)(?: tank)? (?:is |was )?full\b/i;
const defLow = /\b(?:def|adblue|(?:diesel )?exhaust fluid)(?: tank)? (?:level )?(?:is |was )?(?:low|empty)\b|\b(?:low|empty) (?:def|adblue)\b/i;
const defFault = /\b(?:def|adblue|(?:diesel )?exhaust fluid) (?:quality (?:fault|warning)|system fault|fault)\b/i;
const restartRestriction = /\b(?:no restart(?: in)?|(?:won't|will not) restart in|restart countdown|speed limited\b[^.!?]{0,30}\b(?:upon|on) restart|engine idled)\b/i;
const dieselStop = /\bexhaust system (?:is )?over[- ]?heated[,: ]+stop safely now\b/i;
const evStop = /\bstop (?:the )?(?:vehicle|safely) and check (?:the )?power supply\b|\b(?:ev|high[- ]voltage|traction) battery overheated[,:.!\s]+stop (?:the )?vehicle\b/i;
const vehicleChargingAlert = /\b(?:propulsion (?:warning|fault)|traction battery (?:warning|fault)|check electric vehicle system|electrical system (?:fault|warning))\b/i;
const acFailed = /\b(?:ac|level 2|l2) (?:charg\w* )?(?:(?:still|also) )?(?:fail\w*|won't work|doesn't work)\b/i;
const dcWorked = /\b(?:dc|fast charg\w*|supercharg\w*)\s+[^.!?]{0,19}\b(?:works?|worked|charg(?:es|ed) fine)\b/i;
const multipleFailures = /\b(?:fails?|failed|won't charge|doesn't charge|same error)\b[^.!?]{0,32}\b(?:two|both|multiple|more than one|different)\b[^.!?]{0,24}\bcharg(?:ers?|ing stations?)\b|\b(?:two|both|multiple)\b[^.!?]{0,20}\bcharg(?:ers?|ing stations?)\b[^.!?]{0,20}\b(?:fail\w*|same error)\b/i;
const anotherWorks = /\b(?:works?|worked|charg(?:es|ed)(?: fine)?)\s+(?:at|on|with)\s+(?:a |the )?(?:different|another|other|public|work)\b|\b(?:other|different|another) charg(?:er|ing station)\s+(?:works?|worked|charged fine)\b/i;
const sameMode = /\b(?:same (?:charging )?(?:mode|type)|both (?:were |are )?(?:ac|dc))\b/i;

type FollowUpProgress = {
  detail: string;
  nextChecks: readonly string[];
  sources: ConsumerGuidance["sources"];
  question?: string;
};

export function reportsDieselCheck(message: string) {
  return [filterService, filterCleaning, defFull, defLow, defFault, restartRestriction, dieselStop].some((pattern) => pattern.test(message));
}

export function reportsEvCheck(message: string) {
  return [vehicleChargingAlert, acFailed, dcWorked, multipleFailures, anotherWorks, sameMode, evStop].some((pattern) => pattern.test(message));
}

export function getDieselEvUrgency(message: string): ConsumerGuidance | undefined {
  const reported = message.replace(/\b(?:no|never saw|didn't see|did not see) (?:the |a )?(?:dash )?(?:message|warning|alert)\s+(?:said|says|saying|read|reading)\b[^.!?;,]*/gi, "");
  if (dieselStop.test(reported)) return {
    urgency: "IMMEDIATE", title: "Stop safely for an overheated exhaust warning",
    detail: "Follow the stop warning. Pull over safely away from dry grass and other combustible materials, shut the engine off, and arrange roadside assistance. Leave the hot exhaust area clear.",
    sources: [dieselSource],
  };
  if (evStop.test(reported)) return {
    urgency: "IMMEDIATE", title: "Stop safely for an EV power-system warning",
    detail: "Pull over safely, switch the vehicle off, and arrange roadside assistance. Report the exact warning and that the vehicle is electric or hybrid. Leave the high-voltage system untouched.",
    sources: [evStopSource],
  };
  return undefined;
}

export function getDieselCheckProgress(message: string): FollowUpProgress | undefined {
  if (!dieselContext.test(message)) return undefined;
  const restricted = restartRestriction.test(message.replace(/\b(?:no|without|not showing) (?:a )?restart countdown\b/gi, ""));
  if (defFault.test(message) || (restricted && (defLow.test(message) || defFull.test(message)))) return {
    detail: "A DEF system fault or restart restriction needs the exact message and a check of the emissions system. A full tank can still show a system fault.",
    nextChecks: ["Record the restriction and arrange diesel service. Have the shop check the DEF and SCR system against the vehicle procedure, including the level and stored faults, before choosing a part."],
    sources: [dieselSource],
  };
  if (filterService.test(message)) return {
    detail: "A filter service warning or a failed regeneration calls for diagnosis before another cleaning attempt.",
    nextChecks: ["Save the exact warning and any reduced-power status. Ask diesel service to check the soot-load reading, pressure-sensor data, and what blocked regeneration before deciding on service or replacement."],
    sources: [dieselSource],
  };
  if (defLow.test(message)) return {
    detail: "A low DEF level message calls for confirming the supply before assuming the system has failed.",
    nextChecks: ["Use your vehicle’s manual to confirm the warning and approved fluid. If the level is already adequate or the warning remains after the manual’s refill procedure, report it as a possible DEF-system fault."],
    sources: [dieselSource],
  };
  if (restricted) return {
    detail: "A restart restriction changes what you should check first.",
    nextChecks: ["Record the countdown and the full message. Contact diesel service or roadside assistance before relying on another restart. The message and stored faults will help distinguish a DEF issue from a filter or other fault."],
    sources: [dieselSource],
  };
  if (filterCleaning.test(message)) return {
    detail: "A cleaning prompt can be different from a service-required warning.",
    nextChecks: ["Compare the exact display with the procedure in your vehicle’s manual. If it also calls for service or shows reduced power, contact diesel service before attempting another regeneration."],
    sources: [dieselSource],
  };
  return undefined;
}

export function getEvCheckProgress(message: string): FollowUpProgress | undefined {
  if (!evContext.test(message)) return undefined;
  const reported = message.replace(/\b(?:no|without) (?:a )?(?:propulsion |traction battery |electrical system )(?:warning|fault)\b/gi, "");
  if (vehicleChargingAlert.test(reported)) return {
    detail: "A vehicle-side propulsion or traction-system warning needs the vehicle’s own fault information.",
    nextChecks: ["Record the exact dash alert and whether it appeared while driving or charging. Follow the vehicle’s instructions for that alert and contact an EV-qualified shop. Leave the high-voltage system untouched."],
    sources: [evStopSource],
  };
  if (acFailed.test(message) && dcWorked.test(message)) return {
    detail: "A successful DC fast charge and failed AC charging involve different charging paths.",
    nextChecks: ["Record the vehicle and charger alerts and whether it failed on more than one known-working AC station. Have EV service check the AC charging path using those results."],
    sources: [evSource],
  };
  const failsAtSeveral = multipleFailures.test(message);
  const worksElsewhere = anotherWorks.test(message);
  if (failsAtSeveral && worksElsewhere) return {
    detail: "The charging results point in different directions until we know which stations and charging modes were involved.",
    nextChecks: ["Keep the alert and charging mode for each attempt separate."],
    question: "Which charging attempts worked, and which failed on the same type of charger?",
    sources: [evSource],
  };
  if (failsAtSeveral) return {
    detail: "A fault across more than one station is useful evidence for EV service.",
    nextChecks: ["Save the exact vehicle alert, station alerts, and the charging mode for each attempt. Ask EV service to use those reports to check the vehicle-side charging path."],
    sources: [evSource],
  };
  if (worksElsewhere) return {
    detail: "A successful charge elsewhere helps narrow the fault when both attempts used the same charging mode.",
    nextChecks: [sameMode.test(message)
      ? "Report the failed station’s exact alert and whether other vehicles can use it to the station operator or installer. Keep the working result for comparison."
      : "Identify whether the working and failed sessions both used AC or both used DC. Keep the alerts separate so the next check can distinguish the station from the vehicle."],
    question: sameMode.test(message) ? undefined : "Were the working and failed sessions both AC, both DC, or different types?",
    sources: [evSource],
  };
  return undefined;
}
