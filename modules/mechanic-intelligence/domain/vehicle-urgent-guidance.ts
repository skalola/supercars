import type { ConsumerGuidance } from "./consumer-guidance";
import { mechanic100Sources } from "./mechanic-100-sources";

const { fordTransmissionStop, gmInternalOilNoise, hondaBrakePedalSafety, hondaParkingBrakeWarning } = mechanic100Sources;

export const lossOfSafeRoadSpeed = /\b(?:cannot|can't|can no longer|unable to) (?:maintain (?:a )?safe (?:road )?speed|keep (?:up|pace) with (?:the )?traffic)\b/i;
const cabinExhaust = /\b(?:exhaust(?: fumes| smell| odor)?\s+(?:(?:is|are) )?(?:inside|in|entering|coming into)|smells? (?:like )?exhaust (?:inside|in)) (?:the |my |our )?(?:car|cabin|truck)\b/i;
const oilPressureWarning = /\b(?:(?:low|zero) oil pressure|no oil pressure(?! (?:issues?|problems?|codes?|faults?|sensor)\b)|oil[- ]pressure (?:(?:is|was) low|low|warning|light)|red oil (?:light|warning))\b/i;
const zeroPressureReading = /\boil[- ]pressure (?:gauge )?(?:shows?|reads?|is(?: at)?) (?:zero|0(?:\.0+)?)(?!\d|\.\d)\b/i;
export const oilPressureWarningGuidance = {
  urgency: "IMMEDIATE", title: "Stop safely for an oil-pressure warning",
  detail: "If the oil-pressure warning is on while the engine is running, pull over safely and switch off the engine. Follow the owner’s manual and arrange service before driving again if the warning remains or returns.",
  sources: [{ label: "Honda owner’s manual example for low oil pressure", href: "https://techinfo.honda.com/rjanisis/pubs/OM/AH/AT902525IOM/enu/details/131247047-15984.html" }],
} as const satisfies ConsumerGuidance;

// An applied-brake clause can establish what “the pedal” refers to. Keep the
// binding local so a clutch pedal elsewhere in the report cannot inherit it.
function bindBrakePedal(message: string) {
  return message.replace(
    /\b((?:with (?:the |my )?brakes? (?:applied|held|on)|(?:when|while) (?:I |we )?(?:hold|apply|press) (?:the |my )?brakes?|under (?:steady|constant) brake pressure)\s*,?\s*(?:the |my )?)pedal\b/gi,
    "$1brake pedal",
  );
}

const brakePedalChange = /\bbrake pedal (?:(?:now |suddenly )?(?:feels|became|went|is) (?:very |much |unusually )?(?:soft(?:er)?|spongy)|(?:(?:keeps? |slowly )?sink(?:s|ing)|(?:slowly |gradually |keeps? )(?:travel(?:s|ing)|mov(?:es|ing)|creep(?:s|ing)) (?:down|lower))\b)/i;

const urgentSignals: readonly { match: RegExp; guidance: ConsumerGuidance }[] = [
  {
    match: /\b(?:both )?(?:my )?headlights? (?:suddenly )?(?:went out|cut out|failed|stopped working)\b[^.!?]{0,45}\b(?:at night|in the dark|in poor visibility)\b/i,
    guidance: {
      urgency: "IMMEDIATE", title: "Pull off the road safely if the headlights fail",
      detail: "If you’re driving, slow down gradually and pull off the road in a safe place. Stay parked when you can’t see safely and arrange assistance.",
      sources: [{ label: "Connecticut DMV headlight failure guidance", href: "https://portal.ct.gov/dmv/-/media/dmv/dmv-pdfs/drivers-manual-english.pdf#page=42" }],
    },
  },
  {
    match: /\b(?:(?:parking brake|handbrake|epb) (?:won['’]t|will not|doesn['’]t|cannot|can['’]t) (?:release|disengage)\b(?!\s+(?:automatically|on its own))|(?:parking brake|handbrake|epb) (?:is )?stuck (?:on|applied)|(?:parking brake|handbrake|epb) stays (?:on|applied))\b/i,
    guidance: {
      urgency: "IMMEDIATE", title: "Keep the vehicle parked if the parking brake is stuck",
      detail: "Follow the vehicle’s warning and keep it secured. Avoid trying to drive through an applied brake. Save the exact message and arrange roadside assistance if the brake remains applied.",
      sources: [{ label: hondaParkingBrakeWarning.title, href: hondaParkingBrakeWarning.href }],
    },
  },
  {
    match: brakePedalChange,
    guidance: {
      urgency: "IMMEDIATE", title: "Stop safely for a change in brake pedal feel",
      detail: "If you’re driving, pull over as soon as it’s safe. Keep the vehicle parked and arrange roadside assistance or towing for a brake inspection. Tell the shop how the pedal changed and whether any brake warning appeared.",
      sources: [{ label: hondaBrakePedalSafety.title, href: hondaBrakePedalSafety.href }],
    },
  },
  {
    match: /\b(?:engine oil (?:is )?(?:pouring|gushing) out|engine (?:is )?(?:pouring|gushing) oil)\b/i,
    guidance: {
      urgency: "IMMEDIATE", title: "Stop safely for rapid engine oil loss",
      detail: "Pull over safely, switch off the engine and arrange roadside assistance. Keep the engine off while the leak and oil level are checked.",
      sources: [mechanic100Sources.gmOilUseAndDilution, mechanic100Sources.hondaOilPressureWarning].map(({ title: label, href }) => ({ label, href })),
    },
  },
  {
    match: oilPressureWarning,
    guidance: oilPressureWarningGuidance,
  },
  {
    match: /\btransmission (?:over[- ]?temp(?:erature)?|overheat\w*|too hot)\b[^.!?]{0,30}\bstop (?:safely|(?:the )?vehicle)\b/i,
    guidance: {
      urgency: "IMMEDIATE", title: "Pull over safely for the transmission temperature warning",
      detail: "Pull over safely and secure the vehicle. Follow the exact display or owner’s manual for cooldown instructions. If the warning remains or returns, keep the vehicle parked and arrange roadside assistance.",
      sources: [{ label: fordTransmissionStop.title, href: fordTransmissionStop.href }],
    },
  },
  {
    match: /\bengine (?:(?:started|began|is) )?knock(?:s|ing)?\b[^.!?]{0,35}\bafter (?:an? |the )?oil(?: and filter)? (?:change|service|replacement)\b/i,
    guidance: {
      urgency: "IMMEDIATE", title: "Keep the engine off after a new knock following oil service",
      detail: "If you’re driving, pull over safely and switch off the engine. Arrange roadside assistance. The shop needs to verify the oil supply and localize the sound before making a repair decision.",
      sources: [{ label: gmInternalOilNoise.title, href: gmInternalOilNoise.href }],
    },
  },
  {
    match: lossOfSafeRoadSpeed,
    guidance: {
      urgency: "IMMEDIATE", title: "Pull over safely for the loss of propulsion",
      detail: "Move out of traffic as soon as it is safe. Once safely parked, arrange roadside assistance and report the loss of power and any warnings.",
      sources: [{ label: "California DMV guidance for a disabled vehicle", href: "https://qr.dmv.ca.gov/portal/handbook/california-driver-handbook/safe-driving-cont2/" }],
    },
  },
  {
    match: cabinExhaust,
    guidance: {
      urgency: "IMMEDIATE", title: "Get everyone into fresh air",
      detail: "If you suspect exhaust is entering the cabin, pull over safely, switch off the engine, and get everyone out. Get emergency help if anyone feels ill. Have the vehicle towed for inspection before driving it again.",
      sources: [{ label: "CDC vehicle exhaust and carbon monoxide guidance", href: "https://www.cdc.gov/carbon-monoxide/about/index.html" }],
    },
  },
  {
    match: /\b(?:(?:ev|hybrid|electric car|electric vehicle)\b[^.!?]{0,40}\b(?:flooded|submerged)|(?:exposed|damaged) (?:orange|high[- ]voltage) (?:cables?|wires?)|(?:high[- ]voltage|traction) battery (?:is |was )?(?:damaged|punctured|submerged))\b/i,
    guidance: {
      urgency: "IMMEDIATE", title: "Keep clear of a damaged high-voltage system",
      detail: "Keep people away from damaged or submerged electric or hybrid vehicles and exposed cables. Leave charging equipment untouched. Tell roadside assistance or emergency responders that it is an electric or hybrid vehicle.",
      sources: [{ label: "NHTSA electric and hybrid vehicle battery safety", href: "https://www.nhtsa.gov/vehicle-safety/electric-and-hybrid-vehicles" }],
    },
  },
];

export function getAdditionalUrgentVehicleGuidance(message: string) {
  const activeReport = bindBrakePedal(message).replace(/\b(?:no|without) (?:red )?(?:low[- ]oil[- ]pressure|oil[- ]pressure|oil) (?:warning|light)\b|\b(?:oil[- ]pressure (?:light|warning)|red oil light) (?:is (?:not on|off)|never came on)\b(?! (?:and on|steadily|continuously))/gi, "");
  const signal = urgentSignals.find(({ match }) => {
    if (match === oilPressureWarning && zeroPressureReading.test(activeReport)
      && /\b(?:engine (?:is )?running|while (?:driving|idling)|during priming|while priming)\b/i.test(activeReport)
      && !/\b(?:if|hypothetically|engine (?:is )?(?:off|not running))\b/i.test(activeReport)) return true;
    if (match === lossOfSafeRoadSpeed) return activeReport.split(/[.!?;,]|\b(?:and|but)\b/i).some(clause => {
      const hit = match.exec(clause);
      return hit && !/\b(?:if|never|suppose|hypothetically)\b/i.test(clause.slice(0, hit.index));
    });
    if (match !== cabinExhaust) return match.test(activeReport);
    return activeReport.split(/[.,;!?]|\b(?:and|but)\b/i).some(clause => {
      const hit = cabinExhaust.exec(clause);
      return hit && !/\b(?:no|without|never|don't|didn't|cannot|can't)\s+(?:(?:notice|smell|detect|any)\s+)*$/i.test(clause.slice(0, hit.index));
    });
  });
  if (signal?.match === oilPressureWarning && /\b(?:before (?:first )?start|during priming|while priming|hasn['’]t (?:been )?(?:started|run)|engine (?:is )?still off)\b/i.test(activeReport)) {
    return { ...signal.guidance, detail: "For a pre-start priming check, keep the engine off until oil delivery and the expected engine-side pressure response are verified. " + signal.guidance.detail };
  }
  if (signal?.match === brakePedalChange &&
      /\b(?:master cylinder|hydraulic bypass|internal bypass)\b/i.test(message)) {
    return { ...signal.guidance,
      detail: signal.guidance.detail + " Pedal travel alone cannot identify a failed master cylinder. Have the shop check for leakage and use the fitted brake system’s approved hydraulic isolation test to distinguish the master cylinder from the downstream circuits.",
      sources: [...signal.guidance.sources, { label: "Centric Parts · low pedal diagnosis", href: "https://www.centricparts.com/media/technical_bulletins_docs/Diagnosis_of_Low_Pedal%2C_Soft_Pedal%2C_or_No_Pedal_Conditions.pdf" }],
    };
  }
  return signal?.guidance;
}
