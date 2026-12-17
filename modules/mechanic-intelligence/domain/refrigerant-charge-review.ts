import { workshopReport } from "./workshop-report";
import { hvacSources } from "./hvac-sources";
import type { ConsumerGuidance } from "./consumer-guidance";
import { recoveryHeader, refrigerantReading } from "./shop-note-measurements";

type Finding = Pick<ConsumerGuidance, "title" | "detail" | "question">;

const machine = /^(the (?:service |recovery )?machine) /;
const machineStatus = /^the (?:service |recovery )?machine (?:finished|completed) (?:a )?(?:documented )?(complete|partial) recovery$/;
const complete = /^(?:(?:the shop|we|the technician) (?:documented|confirmed) complete recovery|recovery was complete)$/;
const incomplete = /^(?:recovery was (?:incomplete|partial|not complete)|(?:the shop|we|the technician) documented (?:incomplete|partial) recovery)$/;

// A partial recovery can establish that the original charge is unknown
// even when the recovered amount is approximate or the label is missing.
const reportedByShop = /^(?:(?:the|my|our) (?:service writer|technician|mechanic|shop) (?:told me|said|reported)(?: that)? )/;
const recoveryAmount = /^(?:they|we|the shop|the tech(?:nician)?|the machine) recovered (some(?: of the)? refrigerant|(?:(?:about|roughly|around|a little (?:under|over)|less than|more than) )?(?:half a|an?|\d+(?:\.\d+)?) (?:pounds?|ounces?|lbs?|oz|grams?|g|kg)(?: of refrigerant)?)(?: from (?:the|my) (?:car|vehicle|system))?$/;
const explicitPartial = /^(?:(?:they|we|the shop|the tech(?:nician)?) (?:only recovered (?:some|part) of|did not recover all|didn't recover all) (?:the )?refrigerant|(?:only )?part of the refrigerant was recovered)(?: from (?:the|my) (?:vehicle|system|car))?$/;
const remaining = /^(?:(?:they |we |the shop )?left (?:some|some refrigerant|part of the charge) in (?:the|my) (?:system|car|vehicle)|(?:some refrigerant|some of the charge) (?:was left|remained|stayed) in (?:the|my) (?:system|car|vehicle))$/;
export const recoverySignoff = /^(?:(?:the tech(?:nician)?|the shop|we) (?:signed off that|confirmed(?: that)?|documented(?: that)?) )?all (?:the )?refrigerant (?:was )?recovered$/;

export function ventTemperatureChargeInquiry(inquiry: string): ConsumerGuidance | undefined {
  if (!/\bvent\b/i.test(inquiry) || !/\brefrigerant\b/i.test(inquiry)) return;
  const statements = workshopReport(inquiry);
  const observations = statements.filter(s => s.role !== "question");
  const objective = statements.filter(s => s.role === "question").map(s => s.text).join(" ");
  if (observations.length !== 1 || observations[0].role !== "observation" ||
      !/\b(?:center|centre|dash|dashboard|outlet) vent\b/.test(observations[0].text) ||
      !/[-+]?\d+(?:\.\d+)?\s*(?:°\s*[cf]\b|degrees? (?:celsius|fahrenheit))/.test(observations[0].text) ||
      /\b(?:label|recovered|weighed|recharged|charged|grams?|ounces?|kg|oz)\b/.test(observations[0].text) ||
      !/\brefrigerant\b/.test(objective) || !/\b(?:charge|quantity|amount|mass)\b/.test(objective) ||
      !/\b(?:establish|confirm|verify|prove|tell|determine|enough|evidence)\b/.test(objective)) return;
  return {urgency:"UNDETERMINED", informationalObjective:true,
    title:"Vent temperature alone cannot verify refrigerant charge",
    detail:"The vent reading describes cooling under the test conditions. To assess the original charge, compare the refrigerant mass from a documented complete recovery with the specified charge mass for the fitted system. To establish a correct charge after service, use the measured mass charged against that specification. The temperature alone gives no amount to add.",
    sources:[{label:hvacSources.hellaCoolingCapacity.title,href:hvacSources.hellaCoolingCapacity.href},
      {label:"EPA vehicle A/C charge labels",href:"https://www.epa.gov/sites/default/files/2015-08/documents/new_climate-friendly_motor_vehicle_air_conditioning_refrigerants.pdf#page=2"}]};
}

export function refrigerantCharge(statements: readonly string[]): Finding | undefined {
  const ticket = recoveryHeader.test(statements[0]);
  const acContext = ticket || statements.some(s => /\brefrigerant\b|\ba\/?c (?:decal|label|sticker)\b/.test(s));
  let removalReported = false;
  let identified = false, materialUnknown = false;

  let specification: number | undefined, observed: number | undefined, full: boolean | undefined;
  let priorRemoval: "refrigerant" | "ac-shop" | "unknown" | undefined;
  let acRecoveryReference = false, labelNamesRefrigerant = false;
  for (const [index, raw] of statements.entries()) {
    const statement = (index === 0 ? raw.replace(recoveryHeader, "") : raw).replace(reportedByShop, "");
    // A coordinated verb may inherit the machine only within this statement.
    const subject = machine.exec(statement)?.[1];
    for (const part of statement.split(ticket ? /,? and |,\s*(?=[a-z])/ : /,? and /)) {
      const clause = subject && /^(?:weighed|recovered|finished|completed) /.test(part) ? subject + " " + part : part;
      const antecedent = priorRemoval;
      priorRemoval = undefined;
      if (explicitPartial.test(clause) && full === undefined) {
        removalReported = true;
        full = false;
        continue;
      }
      if (remaining.test(clause) && acContext && (antecedent || (removalReported && clause.includes("refrigerant"))) && full === undefined) {
        full = false;
        continue;
      }
      const relative = /^(?:(?:they|the shop|the mechanic) (?:said|confirmed) )?(?:that|it) was (everything (?:that was )?in it|all (?:that was in it|of it)|the (?:whole|entire) charge|only (?:part|some) of (?:what was in it|it))$/.exec(clause);
      if (relative && antecedent && full === undefined) {
        full = !relative[1].startsWith("only ");
        acRecoveryReference = antecedent === "ac-shop";
        continue;
      }
      if (materialUnknown && !identified && /^(?:(?:it|that|the removed material) was refrigerant|we weighed refrigerant)$/.test(clause)) {
        identified = true;
        continue;
      }
      const reading = refrigerantReading(clause, ticket);
      if (reading?.role === "label" && specification === undefined) {
        specification = reading.grams;
        labelNamesRefrigerant = clause.includes("refrigerant");
      }
      else if (reading && reading.role !== "label" && !removalReported) {
        removalReported = true;
        observed = reading.grams;
        materialUnknown = reading.role === "unidentified";
        priorRemoval = !materialUnknown ? "refrigerant" : ("acShop" in reading && reading.acShop ? "ac-shop" : "unknown");
      }
      else {
        if (!removalReported && recoveryAmount.test(clause) && acContext) {
          removalReported = true;
          priorRemoval = clause.includes("refrigerant") ? "refrigerant" : "unknown";
          continue;
        }
        const status = machineStatus.exec(clause)?.[1];
        if (full !== undefined) return;
        if (ticket && recoverySignoff.test(clause)) { full = true; identified = true; }
        else if (complete.test(clause) || status === "complete") full = true;
        else if (incomplete.test(clause) || status === "partial") full = false;
        else return;
      }
    }
  }
  if (full === false && acContext && (observed === undefined || specification === undefined)) return {
    title: "The original shortage is unknown",
    detail: "Some refrigerant remained in the vehicle. The recovered amount accounts for only part of the original charge, so it cannot establish how much refrigerant was missing.",
  };
  if (observed === undefined || specification === undefined || specification <= 0
    || !Number.isFinite(observed) || !Number.isFinite(specification)) return;
  if (materialUnknown && !identified && !(acRecoveryReference && labelNamesRefrigerant)) return { title: "Identify the recovered material",
    detail: "The ticket records a removed mass, but does not identify what was weighed.",
    question: "Was the removed material refrigerant from this vehicle?" };
  if (full !== true) return { title: full === false ? "Only part of the charge was recovered" : "Confirm recovery was complete",
    detail: `The shop recovered ${observed} g against a label value of ${specification} g. A partial recovery cannot establish the charge that was in the vehicle.`,
    ...(full === undefined && { question: "Did the shop document complete refrigerant recovery?" }) };
  const difference = Number((observed - specification).toPrecision(10));
  return { title: difference === 0 ? "Recovered mass matches the label" : `${Math.abs(difference)} g ${difference < 0 ? "below" : "above"} the label`,
    detail: `With complete recovery, compare the measured ${observed} g with the specified ${specification} g. ${difference < 0 ? "The system held less refrigerant than specified." : difference > 0 ? "The system held more refrigerant than specified." : "The two reported masses agree."} Mass alone cannot locate a leak or establish compressor performance.` };
}
