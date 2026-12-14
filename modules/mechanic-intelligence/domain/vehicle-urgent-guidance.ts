import type { ConsumerGuidance } from "./consumer-guidance";
import { mechanic100Sources } from "./mechanic-100-sources";

const { fordTransmissionStop, gmInternalOilNoise, hondaBrakePedalSafety, hondaParkingBrakeWarning } = mechanic100Sources;

export const lossOfSafeRoadSpeed = /\b(?:cannot|can't|can no longer|unable to) (?:maintain (?:a )?safe (?:road )?speed|keep (?:up|pace) with (?:the )?traffic)\b/i;
const cabinExhaust = /\b(?:exhaust(?: fumes| smell| odor)?\s+(?:(?:is|are) )?(?:inside|in|entering|coming into)|smells? (?:like )?exhaust (?:inside|in)) (?:the |my |our )?(?:car|cabin|truck)\b/i;
const oilPressureWarning = /\b(?:(?:low|zero) oil pressure|no oil pressure(?! (?:issues?|problems?|codes?|faults?|sensor)\b)|oil[- ]pressure (?:reads?|shows?) low on the (?:dash(?:board)?|instrument panel)|oil[- ]pressure (?:(?:is|was) low|low|warning|light)|red oil (?:light|warning)|(?:engine )?oil (?:light|warning)(?: lamp)? (?:is (?:on|lit)|came on|flickers?))\b/i;
const zeroPressureReading = /\boil[- ]pressure (?:gauge )?(?:shows?|reads?|is(?: at)?) (?:zero|0(?:\.0+)?)(?!\d|\.\d)\b/i;
export const oilPressureWarningGuidance = {
  urgency: "IMMEDIATE", title: "Stop safely for an oil-pressure warning",
  detail: "If the oil-pressure warning is on while the engine is running, pull over safely and switch off the engine. Follow the owner’s manual and arrange service before driving again if the warning remains or returns. The warning alone cannot distinguish a failed pump from a sender or indication fault. Keep the engine off pending inspection. Have the shop measure actual oil pressure with a calibrated mechanical gauge at the specified test port. Compare it with the engine specification at the prescribed oil temperature and engine speed, and check whether the dash indication agrees. Even confirmed low pressure alone does not isolate the pump.",
  sources: [{ label: mechanic100Sources.gmOilPressureMeasurement.title, href: mechanic100Sources.gmOilPressureMeasurement.href }, { label: "Honda owner’s manual example for low oil pressure", href: "https://techinfo.honda.com/rjanisis/pubs/OM/AH/AT902525IOM/enu/details/131247047-15984.html" }],
} as const satisfies ConsumerGuidance;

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

];

const highVoltagePart = /\b(?:(?:high[- ]voltage|traction|hv|orange) (?:battery(?: pack)?|pack|cables?|wires?|wiring|harness|connectors?|terminals?|busbars?|leads?)|hybrid battery pack)\b/i;
const exposedOrDamaged = /\b(?:exposed|bare|crushed|severed|cut open|split open|damaged|punctured|submerged|under water|torn open|frayed|split insulation|insulation (?:is )?(?:split|torn|missing))\b/i;
const attemptedContact = /\b(?:can|could|should|may|how (?:can|do|would)) (?:i|we) (?:safely )?(?:touch|unplug|disconnect|probe|backprobe|splice|cut|handle|measure|test)\b/i;

export function highVoltageHazard(message: string): ConsumerGuidance | undefined {
  const clauses = message.split(/[.!?;]|\bbut\b/i);
  let priorHighVoltagePart = false;
  const hazard = clauses.filter(clause => clause.trim()).some(clause => {
    const refersToPrior = priorHighVoltagePart && attemptedContact.test(clause) &&
      /\b(?:handle|touch|probe|disconnect|unplug|measure|test)\s+(?:it|that|its (?:bare |exposed )?end|the (?:bare|exposed) end)\b/i.test(clause);
    priorHighVoltagePart = highVoltagePart.test(clause);
    if (refersToPrior) return true;
    const observations = clause.replace(/\b(?:not|never|no|without|isn't|wasn't) (?:visibly )?(?:damaged|exposed|submerged|punctured|flooded|bare|frayed)\b/gi, "");
    if (/\b(?:ev|hybrid|electric car|electric vehicle)\b[^.!?]{0,40}\b(?:flooded|submerged)\b/i.test(observations)) return true;
    if (!highVoltagePart.test(clause)) return false;
    return exposedOrDamaged.test(observations) || attemptedContact.test(clause);
  });
  if (!hazard) return;
  return {
    urgency: "IMMEDIATE", title: "Keep clear of the high-voltage system",
    detail: "Treat the high-voltage equipment as energized, even with the vehicle switched off. Do not touch, probe or disconnect it. Leave damaged charging equipment untouched. Keep others away and arrange assistance from a qualified EV technician. If there is smoke, fire, injury or immediate danger, move away and call emergency services.",
    sources: [{label: "NHTSA guidance for electric and hybrid vehicle owners", href: "https://www.nhtsa.gov/sites/nhtsa.gov/files/interimguide_electrichybridvehicles_012012_v3.pdf#page=3"}],
  };
}

const batteryEquipment = /\b(?:batter(?:y|ies)(?: (?:pack|case|box|bank))?|traction pack|power pack|jumper pack|jump starter|supercapacitor(?: bank)?)\b/i;
const signsOfFire = /\b(?:smok(?:e|es|ed|ing)|flames?|sparks?|arcing|(?:vent(?:s|ed|ing)|emit(?:s|ted|ting)|giv(?:es|ing) off) (?:white |gray |grey |visible |thick )*(?:vapou?r|fumes|gas))\b/i;
const batteryDistress = /\b(?:hiss(?:es|ed|ing)?|pop(?:s|ped|ping)|swell(?:s|ing)|swollen|bulg(?:es|ed|ing))\b/i;
const batteryHeating = /\b(?:overheat(?:ing|s|ed)?|too hot to touch|(?:getting|growing) hotter|temperature (?:is )?(?:rising|climbing))\b/i;
const unobserved = /\b(?:if|suppose|imagine|hypothetically|whether|what (?:would|could) happen|(?:no(?: (?:sign|evidence) of)?|never|not|without) (?:any )?(?:visible )?$)/i;

export function electricalFireGuidance(observations: readonly string[]): ConsumerGuidance | undefined {
  let previousEquipment = false;
  for (const turn of observations) {
    for (const clause of turn.split(/[.!?;,\n]|\b(?:but|however)\b/i)) {
      if (!clause.trim()) continue;
      const equipmentMention = batteryEquipment.exec(clause);
      const equipment: boolean = Boolean(equipmentMention) || (previousEquipment &&
        (/^\s*(?:it|its|the case|the pack)\b/i.test(clause) || signsOfFire.exec(clause)?.index === clause.search(/\S/)));
      previousEquipment = equipment;
      if (!equipment) continue;
      const reported = (pattern: RegExp) => {
        const signal = pattern.exec(clause);
        if (!signal || unobserved.test(clause.slice(0, signal.index))) return false;
        if (equipmentMention) {
          const [first, second] = signal.index < equipmentMention.index ? [signal, equipmentMention] : [equipmentMention, signal];
          const relationship = clause.slice(first.index + first[0].length, second.index);
          if (/\b(?:exhaust|tailpipe|cigarette|workshop heater)\b/i.test(relationship)) return false;
        }
        return !/^\s+(?:(?:test|detector|alarm|warning|symbol|icon|mode|free|point)\b|(?:was |is )?(?:ruled out|absent)\b)/i
          .test(clause.slice(signal.index + signal[0].length));
      };
      if (!reported(signsOfFire) && !(reported(batteryDistress) && reported(batteryHeating))) continue;
      return {
        urgency: "IMMEDIATE", title: "Move away and call emergency services",
        detail: "Get everyone away from the battery and out of the smoke or fumes. If you’re driving, pull over safely, turn the vehicle off and get everyone out. Do not approach, touch, disconnect, move, or lean over the battery or charger. Call local emergency services from a safe distance and tell them a battery is involved.",
        sources: [{ label: "U.S. Fire Administration vehicle fire guidance", href: "https://www.usfa.fema.gov/prevention/vehicle-fires/" },
          { label: "U.S. Fire Administration battery fire guidance", href: "https://www.usfa.fema.gov/a-z/lithium-ion-batteries/risks-and-response-strategies/" }],
      };
    }
  }
}

const enclosedAir = /\b(?:(?:attached|detached) garage|closed (?:garage|shed|bay|workshop|building)|(?:sealed|enclosed|unventilated|poorly ventilated|confined) (?:garage|shed|bay|workshop|building|space|trailer|container)|(?:in|inside) (?:the |my |our |a )?(?:garage|shed|building|basement|shipping container)|indoors|(?:in|inside) (?:the |my |our |a )?(?:workshop|work bay|service bay|lockup)|(?:workshop|bay) (?:with no ventilation|with no exhaust extraction)|(?:garage|shed|shop|bay) (?:with (?:its |the )?doors? (?:shut|closed)|doors? (?:are |is )?(?:shut|closed)))\b/i;
const roadVehicle = /\b(?:car|van|vehicle|truck|pickup|suv|coupe)\b/i;
const electricOnly = /\b(?:battery[- ]electric|all[- ]electric|fully electric|pure electric|bev|ev)\b/i;
const fuelBurning = /\b(?:diesel|gasoline|petrol|propane|combustion|(?:plug[- ]in )?hybrid|phev|tailpipe|(?:engine|generator) (?:is )?(?:burning|using) fuel)\b/i;
const combustionSource = /\b(?:engine|generator|diesel heater|propane heater|tailpipe|exhaust)\b/i;
const engineOperating = /\b(?:idling|running|keep(?:ing)? (?:it |the engine )?(?:on|running)|(?:motor|engine) (?:is |still )?on|warming up|revving|emitting exhaust|exhaust (?:is )?(?:collecting|building up))\b/i;
const vehicleOperating = /\b(?:car|van|vehicle|truck|pickup|suv|coupe|engine|generator|heater)\s+(?:(?:is|was|still|keeps|has been)\s+)*(?:idling|running|warming up|revving|on)\b|\b(?:idling|running|warming up|revving)\s+(?:(?:the|a|an|my|our|his|her|their|this|that|diesel|gasoline|petrol|hybrid|battery[- ]electric|fully electric|all[- ]electric)\s+)*(?:car|van|vehicle|truck|pickup|suv|coupe|engine|generator|heater|it)\b/i;
const shutGarageDoor = /\bgarage(?:['’]s)? (?:overhead |roll[- ]?up |entry )?doors?\s+(?:(?:is|was|are|were|has been|fully|still)\s+)*(?:shut|closed)\b/i;
const outdoorLocation = /\b(?:outdoors|in the open air|outside (?:the |my |our )?(?:garage|shop|building))\b/i;
const nonCombustionTask = /\b(?:vehicle|engine|battery|truck|car) (?:scan|diagnostics?|software|simulation|app|code reader)\b/i;
const operatingReferent = /^\s*(?:it|it['’]s|the engine)\b/i;

const extraction = /\b(?:connected|attached|fitted) (?:a |the )?(?:working |operating )?(?:tailpipe |exhaust )?extract(?:ion|or)(?: hose)?\b|\b(?:working|operating) (?:tailpipe |exhaust )?extract(?:ion|or)(?: hose)? (?:is |was )?(?:connected|attached|fitted)\b|\b(?:tailpipe|exhaust) (?:is )?(?:ducted|vented) (?:directly )?(?:outdoors|outside)\b/i;

const enclosedExhaustGuidance: ConsumerGuidance = {
  urgency: "IMMEDIATE", title: "Get everyone into fresh air",
  detail: "If the engine is running in the enclosed space, get everyone outside into fresh air now. Shut it down only if you can do so safely without delaying your exit. Call local emergency services from outside if anyone feels ill or may have been exposed. Stay out until responders say it is safe.",
  sources: [{ label: "CDC vehicle exhaust and carbon monoxide guidance", href: "https://www.cdc.gov/carbon-monoxide/about/index.html" }],
};

const cabinPath = /\b(?:under(?:neath)?|beneath|next to|near|by|into|inside|through) (?:the |its |our |my )?(?:cabin|passenger compartment|cab|floor(?:board)?|occupant(?:s| area)|air intake|window|vent)\b/i;
const openExhaustPath = /\bexhaust(?: (?:connection|joint|coupling|pipe|duct|hose|line|outlet|vent|seal|system))? (?:\w+ ){0,4}(?:broke|broken|leaks?|leaking|separated|split|disconnected|detached|came (?:loose|apart|off))\b/i;
const occupantIllness = /\b(?:i|we|(?:the |an? )?(?:occupant|passenger|driver|technician)s?) (?:now |just |also )?(?:(?:began|started) (?:to feel|feeling)|(?:feel(?:s|ing)?|felt|became|are|is|am|got|gets?)|(?:developed|reported)) (?:very |rather |a little )?(?:dizz(?:y|iness)|light[- ]?headed(?:ness)?|nause(?:a|ous)|confus(?:ed|ion)|weak(?:ness)?|(?:a )?headache|short of breath)\b/i;
const insideOccupiedArea = /\b(?:inside|in (?:here|the cabin|the cab|the passenger compartment|the van|the truck|the car|the vehicle|the camper)|while riding)\b/i;

function possibleOccupantExhaustExposure(observations: readonly string[]) {
  const context = observations.slice(-4);
  let operatingCombustion = false;
  let pathNearPeople = false;
  let symptomaticOccupant = false;
  for (const turn of context) {
    for (const clause of turn.split(/[.!?;\n]/)) {
      if (/^\s*(?:if|suppose|imagine|could|would|can|what|how|why|when)\b/i.test(clause)) continue;
      const operation = vehicleOperating.exec(clause);
      if (operation && !nonCombustionTask.test(clause) && fuelBurning.test(clause) &&
          !unobserved.test(clause.slice(0, operation.index))) operatingCombustion = true;
      const opening = openExhaustPath.exec(clause);
      if (opening && cabinPath.test(clause) && !unobserved.test(clause.slice(0, opening.index)) &&
          !/\b(?:no|not|never|without)\b/i.test(opening[0])) pathNearPeople = true;
      const illness = occupantIllness.exec(clause);
      if (illness && !unobserved.test(clause.slice(0, illness.index)) &&
          (insideOccupiedArea.test(clause) || /^(?:the |an? )?(?:occupant|passenger|driver)s?\b/i.test(illness[0]))) symptomaticOccupant = true;
    }
  }
  return operatingCombustion && pathNearPeople && symptomaticOccupant;
}

export function confinedExhaustHazard(observations: readonly string[], proposedRuns: readonly string[] = []): ConsumerGuidance | undefined {
  if (possibleOccupantExhaustExposure(observations)) return {
    urgency: "IMMEDIATE",
    title: "Leave for fresh air now",
    detail: "Get everyone outside into fresh air immediately. The disrupted exhaust path and symptoms raise concern about possible carbon monoxide exposure. Do not stay inside to test the detector or investigate. Call local emergency services from outside and report possible exhaust exposure. Stay out until responders say it is safe.",
    sources: [{ label: "U.S. Consumer Product Safety Commission carbon monoxide guidance", href: "https://www.cpsc.gov/safety-education/safety-guides/carbon-monoxide/carbon-monoxide-fact-sheet" }],
  };
  let enclosed = false;
  let attachedGarage = false;
  let propulsion: "unknown" | "combustion" | "electric" = "unknown";
  let operatingSubject = false;
  let running = false;
  let extracted = false;
  for (const turn of observations) {
    for (const clause of turn.split(/[.!?;\n]|\b(?:but|however)\b/i)) {
      const room = enclosedAir.exec(clause) ?? shutGarageDoor.exec(clause);
      if (outdoorLocation.test(clause) && !extraction.test(clause)) {
        enclosed = false;
        attachedGarage = false;
      }
      if (room && !unobserved.test(clause.slice(0, room.index))) {
        enclosed = true;
        // Further details about the same garage (such as its door position)
        // do not change whether it is attached.
        if (/\battached garage\b/i.test(room[0])) attachedGarage = true;
        else if (!/\bgarage\b/i.test(room[0]) || /\bdetached garage\b/i.test(room[0])) attachedGarage = false;
      }
      const subjectMentioned = roadVehicle.test(clause) || combustionSource.test(clause) || electricOnly.test(clause);
      const fuel = fuelBurning.exec(clause);
      const electric = electricOnly.exec(clause);
      if (fuel && !unobserved.test(clause.slice(0, fuel.index))) propulsion = "combustion";
      else if (electric && !unobserved.test(clause.slice(0, electric.index))) propulsion = "electric";
      const operation = vehicleOperating.exec(clause) ??
        (operatingSubject && operatingReferent.test(clause) ? engineOperating.exec(clause) : null);
      if (operation && !nonCombustionTask.test(clause) && !unobserved.test(clause.slice(0, operation.index)) &&
          !/\b(?:not (?:running|idling)|off|stopped|shut down)\b/i.test(operation[0])) running = true;
      if (/\b(?:engine|generator|heater|motor|car|vehicle|it) (?:is |was )?(?:off|stopped|shut down|not running)\b/i.test(clause)) running = false;
      if (clause.trim()) operatingSubject = subjectMentioned || (operatingSubject && operatingReferent.test(clause));

      const control = extraction.exec(clause);
      if (control && !unobserved.test(clause.slice(0, control.index))) extracted = true;
      if (/\b(?:extract(?:ion|or)|exhaust hose) (?:is |was |has )?(?:off|disconnected|failed|not working)\b/i.test(clause)) extracted = false;
    }
  }
  const combustionRuns = proposedRuns.filter(action => !nonCombustionTask.test(action) &&
    (fuelBurning.test(action) || /\b(?:generator|diesel heater|propane heater)\b/i.test(action) ||
      (propulsion !== "electric" && !electricOnly.test(action))));
  const runInCurrentSpace = enclosed && ((running && propulsion !== "electric") ||
    combustionRuns.some(action => !outdoorLocation.test(action)));
  const proposedEnclosedRuns = combustionRuns.filter(action =>
    (enclosedAir.test(action) || shutGarageDoor.test(action)) && !outdoorLocation.test(action));
  if ((runInCurrentSpace && attachedGarage) || proposedEnclosedRuns.some(action => /\battached garage\b/i.test(action))) {
    return { ...enclosedExhaustGuidance,
      detail: enclosedExhaustGuidance.detail + " Never run a vehicle engine in an attached garage, even with the garage door open or exhaust extraction connected." };
  }
  if (!extracted && (runInCurrentSpace || proposedEnclosedRuns.length > 0)) {
    return { ...enclosedExhaustGuidance,
      detail: enclosedExhaustGuidance.detail + " A confined workshop needs verified exhaust extraction before a combustion engine can be run." };
  }
}

export function getAdditionalUrgentVehicleGuidance(message: string) {
  const highVoltage = electricalFireGuidance([message]) ?? highVoltageHazard(message) ?? confinedExhaustHazard([message]);
  if (highVoltage) return highVoltage;
  const activeReport = message.replace(/\b(?:no|without) (?:red )?(?:low[- ]oil[- ]pressure|oil[- ]pressure|oil) (?:warning|light)\b|\b(?:oil[- ]pressure (?:light|warning)|red oil light) (?:is (?:not on|off)|never came on)\b(?! (?:and on|steadily|continuously))/gi, "");
  const signal = urgentSignals.find(({ match }) => {
    if (match === oilPressureWarning && activeReport.split(/[.!?;]/).some(clause =>
      /\boil[- ]pressure (?:indicator|lamp) (?:is |has |was )?(?:on|lit|illuminated|flashing|flickering)\b/i.test(clause) &&
      !/\b(?:if|suppose|hypothetically|whether)\b/i.test(clause))) return true;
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
