import { diagnosticComparison } from "./diagnostic-comparison";
import { recallEngineeringObservation } from "./recall-engineering-observation";
import { informationalObjective } from "./informational-objective";
import { physicalActionSafety, publishSafeGuidance } from "./physical-action-safety";
import { roadNoiseComparison } from "./road-noise-comparison";
import { readInquiryMessage } from "./inquiry-context";
import { referencedMeasurement } from "./referenced-measurement";
import { choiceLabels, chooseExamAnswer, type ExamChoice } from "./exam-choice";
import type { ServiceDecision } from "./service-decision";
import { reportsNoise, startAttemptEvidence, startingLightObservation, type OwnerObservationPrompt } from "./owner-observation";
import { transmissionModuleConfiguration } from "./transmission-module-configuration";
import { continueEngineeringInvestigation, engineeringCalculation } from "./engineering-calculation";
import { obdRecordGuidance } from "./obd-record-guidance";
import type { PressureAction } from "./transmission-line-pressure";
import type { ReportedPressure } from "./line-pressure-observations";
import type { circuitTestPlan } from "./circuit-test-plan";
import { voltagePathGuidance } from "./voltage-path-guidance";
import { measurementEvidenceGuidance } from "./measurement-evidence-guidance";
import { circuitMeasurementGuidance } from "./circuit-measurement-guidance";
import { pistonOilDelivery } from "./piston-oil-delivery";
import { engineFastenerReuse } from "./engine-fastener-reuse";
import { blockDeckGuidance } from "./block-deck-guidance";
import { blockTeardownGuidance } from "./block-teardown-guidance";
import { engineInstallationGuidance } from "./engine-installation-guidance";
import { headRemovalGuidance } from "./head-removal-guidance";
import { camAccessoryGuidance } from "./cam-accessory-guidance";
import { valveStemSealGuidance } from "./valve-stem-seal-guidance";
import { valveRetentionGuidance } from "./valve-retention-guidance";
import { getMechanicalMeasurementGuidance } from "./mechanical-measurement-guidance";
import { getStartAttemptGuidance } from "./start-attempt-guidance";
import { getDriverObservationGuidance } from "./driver-observation-guidance";
import { getElectricPropulsionGuidance } from "./electric-propulsion-guidance";
import { getExhaustGuidance } from "./exhaust-emissions-guidance";
import { getHvacFamilyGuidance, getWindshieldVisibilityGuidance } from "./hvac-family-guidance";
import { getTireDamageGuidance } from "./wheel-tire-guidance";
import { getSteeringSuspensionGuidance } from "./steering-suspension-guidance";
import { reportsBrakeLoss } from "./brake-safety";
import { getBrakeGuidance } from "./brake-guidance";
import { fuseProtectionGuidance, getElectricalCircuitGuidance, reportsElectricalSmoke } from "./electrical-circuit-guidance";
import { getStartingChargingGuidance } from "./starting-charging-guidance";
import { getCoolingConfigurationQuestion, reportsActiveTemperatureWarning } from "./cooling-guidance";
import { getAirAndBoostGuidance, getAirConfigurationQuestion } from "./air-and-boost-guidance";
import { getEngineCombustionGuidance } from "./engine-combustion-guidance";
import { getFuelDeliveryGuidance, getFuelSafetyGuidance } from "./fuel-delivery-guidance";
import { getDiagnosticCodeGuidance } from "./diagnostic-code-guidance";
import { getJ1939Guidance } from "./j1939-guidance";
import { getLegacyScanGuidance } from "./legacy-scan-guidance";
import { getBatteryMeasurementGuidance } from "./battery-measurement-guidance";
import { getHvacMeasurementGuidance } from "./hvac-measurement-guidance";
import type { DiagnosticCatalogEntries } from "./diagnostic-catalog";
import { triageUnresolvedSymptom } from "./symptom-triage";
import { getVehicleSystemGuidance } from "./vehicle-system-guidance";
import { reportsCoolingSafetyChange, type PendingVehicleCheck } from "./vehicle-check-follow-up";
import { hasLostTransmissionDrive, transmissionStopSource } from "./powertrain-check-follow-up";
import { getDieselCheckProgress, getDieselEvUrgency, getEvCheckProgress } from "./diesel-ev-check-follow-up";
import { candidateComparison } from "./candidate-comparison";
import { getAdditionalUrgentVehicleGuidance, oilPressureWarningGuidance } from "./vehicle-urgent-guidance";
import { hasAmbiguousScanCode, normalizeDiagnosticWording } from "./diagnostic-wording";
import { findVehicleDiagnosticReferences, type DiagnosticBulletinLink, type DiagnosticVehicleIdentity } from "./vehicle-diagnostic-references";
import { capabilityAllowed, isDiagnosticObjective } from "@/modules/intelligence-orchestration/domain/agent-capability-policy";
import { MECHANIC_GENERAL_PROFILES } from "./assistant-profiles";
import { networkIsolationInquiry } from "./network-isolation-inquiry";
import { getModuleNetworkGuidance } from "./module-network-guidance";
import { getDieselColdStartGuidance } from "./diesel-cold-start-guidance";

export const CONSUMER_GUIDANCE_LIMIT = 500;
const recallSource = { label: "NHTSA recall lookup", href: "https://www.nhtsa.gov/recalls" };
const fireSource = { label: "U.S. Fire Administration vehicle fire safety", href: "https://www.usfa.fema.gov/prevention/vehicle-fires/" };
const startingSource = { label: "AAA guide to starting problems", href: "https://ww1.aaa.com/autorepair/articles/14-reasons-why-your-car-wont-start" };
const circuitSource = { label: "OpenStax vehicle-independent electrical fundamentals", href: "https://openstax.org/books/university-physics-volume-2/pages/9-4-ohms-law" };
const coolingSource = { label: "Honda owner’s manual example for overheating", href: "https://techinfo.honda.com/rjanisis/pubs/OM/AH/AT202626IOM/enu/details/131265047-15886.html" };

export type ConsumerGuidance = {
  urgency: "IMMEDIATE" | "UNDETERMINED";
  informationalObjective?: true;
  diagnosticComparison?: string;
  title: string;
  examChoice?: ExamChoice;
  equivalentAnswers?: readonly string[];
  serviceDecision?: ServiceDecision;
  detail: string;
  topic?: "DIAGNOSTIC_CODE" | "MEASUREMENT" | "OBD_RECORD";
  nextChecks?: readonly string[];
  nextTest?: ReturnType<typeof circuitTestPlan>["nextTest"] | PressureAction;
  electricalPathFinding?: "UNLOADED_VOLTAGE" | "LOADED_COMPARISON";
  testComparisonStatus?: "MISSING_CONTROL" | "MISSING_RESPONSE" | "INCOMPARABLE";
  pressureReadings?: { command?: ReportedPressure; gauge?: ReportedPressure };
  repairPaths?: readonly string[];
  otherCodes?: readonly string[];
  vehicleReferences?: readonly DiagnosticBulletinLink[];
  question?: string;
  pendingCheck?: PendingVehicleCheck;
  ownerPrompt?: OwnerObservationPrompt;
  observationsUnavailable?: true;
  showParts?: boolean;
  sources: readonly { label: string; href: string }[];
};

const startingSymptom = /\b(?:won['’]t start|doesn['’]t start|no[- ]start|crank\w*|click\w* (?:when (?:i )?(?:try to )?start|at startup))\b/i;
const cranks = /\b(?:cranks?|turns? over) (?:normally|but (?:won['’]t|doesn['’]t) start)\b/i;
const partsRequest = /^(?:can you |please |help me )?(?:find|browse|look up|search for|shop for|buy)\s+(?:(?:me|an?|some|the|replacement)\s+)*(?:(?:[\w-]+\s+){0,5})(?:parts?|filters?|pads?|rotors?|wipers?|plugs?|belts?|batter(?:y|ies)|sensors?)\b/i;
const unavailableSymptom = /\b(?:(?:could(?: not|n't)|can(?: not|'t)) describe (?:it|the (?:issue|problem|symptoms?))|(?:no|don['’]t have any) (?:usable |specific )?(?:details|symptom description|firsthand observations?)|(?:nobody|no one) (?:knows|could say) what (?:happened|the issue was))\b/i;

const topics: { match: RegExp; question: string }[] = [
  { match: /\b(?:rattle|noise|sound|tick|knock|squeal|vibration|shake)\w*\b/i,
    question: "When do you notice it most, such as at startup, while braking, or at a particular speed?" },
  { match: /\b(?:vacuum|intake|boost|unmetered air|charge air|air) (?:system )?leaks?\b/i,
    question: "What first pointed you toward an air leak, such as a hiss, a change in idle quality, or a scan reading?" },
  { match: /\b(?:fluid|puddle|drips?|dripping)\b|\b(?:oil|coolant|fuel|water) leak\w*\b/i,
    question: "From a safe distance, where did you first notice the fluid, and were there any warning lights?" },
  { match: /\bleak\w*\b/i,
    question: "What did you observe that suggested a leak?" },
  { match: /\b(?:warning|check engine|dashboard)\b/i,
    question: "What did you notice about how the car started, ran, or drove when the light appeared?" },
];

export function getConsumerGuidance(rawSymptom: string, rawFollowUp?: string, vehicle?: DiagnosticVehicleIdentity, codeCatalog?: DiagnosticCatalogEntries, observations: readonly string[] = rawFollowUp ? [rawSymptom, rawFollowUp] : [rawSymptom]): ConsumerGuidance {
  const initial = readInquiryMessage(rawSymptom);
  const update = rawFollowUp ? readInquiryMessage(rawFollowUp) : undefined;
  const turns = observations.map(text => readInquiryMessage(text));
  const latest = turns.at(-1);
  const referenced = update && latest?.references.length ? referencedMeasurement(latest.references, latest.stem)
    : referencedMeasurement(initial.references, initial.stem, update?.stem);
  const { serviceDecision, ...guidance } = evaluateConsumerGuidance(initial.stem, update?.stem, vehicle, codeCatalog, turns.map(turn => turn.stem), referenced);
  const reports = turns.map(turn => turn.stem);
  const comparison = guidance.urgency !== "IMMEDIATE" && !guidance.electricalPathFinding && !guidance.testComparisonStatus &&
    !turns.some(turn => turn.choices || turn.references.length) ? diagnosticComparison(reports) : undefined;
  const safe = publishSafeGuidance(reports, comparison ?? guidance);
  if (safe !== guidance || update || !initial.choices || turns.length !== 1 || guidance.question || guidance.urgency === "IMMEDIATE") return safe;
  const choice = chooseExamAnswer(initial.stem, initial.choices, guidance.title, guidance.equivalentAnswers, serviceDecision);
  return choice ? { ...guidance, examChoice: choice, title: choice + ") " + initial.choices[choiceLabels.indexOf(choice)] } : guidance;
}

function evaluateConsumerGuidance(rawSymptom: string, rawFollowUp: string | undefined, vehicle: DiagnosticVehicleIdentity | undefined,
  codeCatalog: DiagnosticCatalogEntries | undefined, observations: readonly string[], referenced?: ConsumerGuidance): ConsumerGuidance {
  const symptom = normalizeDiagnosticWording(rawSymptom);
  const followUp = rawFollowUp ? normalizeDiagnosticWording(rawFollowUp) : undefined;
  const message = [symptom, followUp].filter(Boolean).join(". ");
  if (/\b(?:on fire|caught fire|flames|smoke (?:pouring |coming )?(?:from|out of) (?:under )?(?:the )?(?:hood|bonnet|dashboard|battery|engine bay))\b/i.test(message) || reportsElectricalSmoke(message)) {
    return {
      urgency: "IMMEDIATE", title: "Get away from the vehicle",
      detail: "If you’re driving, pull over as soon as it’s safe. Turn off the vehicle, get everyone out, move well away from the vehicle and traffic, and call local emergency services. Leave the hood closed.",
      sources: [fireSource],
    };
  }
  const accessHazard = physicalActionSafety([message]);
  if (accessHazard) return accessHazard;
  if (reportsBrakeLoss(message) || /\b(?:(?:lost|loss of) steering|no steering(?! (?:warnings?|lights?|codes?|issues?|problems?)\b)|can['’]t steer|steering (?:failed|stopped working))\b/i.test(message)) {
    return {
      urgency: "IMMEDIATE", title: "Stop driving as soon as it’s safe",
      detail: "Get to a safe location and arrange roadside assistance or towing. Call local emergency services if anyone is in immediate danger.",
      sources: [],
    };
  }

  // Opening a hot system can be dangerous before a warning lamp comes on.
  const coolingAccess = /\b(?:radiator|coolant|expansion (?:tank|bottle)|surge tank|cooling system)\b/i.test(message)
    && /\b(?:open|loosen|crack|undo|unscrew|remove|take off|lift)\b[^.!?]{0,44}\b(?:cap|reservoir|expansion tank|surge tank)\b|\bcap off\b/i.test(message);
  const reportedHeat = coolingAccess && message.replace(/\b(?:not|no longer|never|isn['’]t) (?:hot|hissing|steaming|boiling|overheated)\b/gi, "");
  if (reportedHeat && /\b(?:hot|steaming|hissing|boiling|overheated|just (?:stopped|shut (?:it |the engine )?off))\b/i.test(reportedHeat)) return {
    urgency: "IMMEDIATE", title: "Leave the hot cooling system closed",
    detail: "Do not open or loosen the cap while the cooling system is hot. Opening it lowers the pressure and the coolant’s boiling point. Hot coolant can flash to steam and spray out. Stop safely and let the engine and radiator cool completely before checking the level as directed by the vehicle manual. If steam is escaping, stay clear.",
    sources: [coolingSource, {label: "TM 9-8000, radiator pressure cap, section 9-10", href: "https://www.radionerds.com/images/e/ea/TM_9-8000_PRINCIPLES_OF_AUTOMOTIVE_VEHICLES.pdf#page=242"}],
  };

  if (/\b(?:engine (?:is )?(?:overheating|temperature (?:is )?too hot)|temperature gauge (?:is |went )?(?:in|into|at) the red|steam (?:is )?(?:coming |pouring )?(?:from|out of) (?:under )?(?:the )?(?:hood|bonnet))\b/i.test(message)
    || reportsActiveTemperatureWarning(message) || reportsCoolingSafetyChange(message, followUp)) return {
    urgency: "IMMEDIATE", title: "Pull over safely for an overheating engine",
    detail: "Stop driving and follow the overheating instructions in your owner’s manual. Leave the hood closed if steam is coming out, and leave cooling-system caps closed while the engine is hot. Arrange roadside help if the warning persists or there is a leak.",
    sources: [coolingSource],
  };

  const urgent = getAdditionalUrgentVehicleGuidance(message) ?? getFuelSafetyGuidance(message) ?? getDieselEvUrgency(message);
  if (urgent) {
    if (urgent === oilPressureWarningGuidance && !rawFollowUp) {
      const check = candidateComparison(rawSymptom);
      if (check?.urgency === "IMMEDIATE") return check;
    }
    return urgent;
  }
  if (hasLostTransmissionDrive(message)) return {
    urgency: "IMMEDIATE", title: "Stop safely if the vehicle loses drive",
    detail: "If the vehicle can’t reliably engage a gear or the dash says not to drive, stop in a safe place and arrange roadside assistance or towing. Avoid forcing a shift or continuing to test it on the road.",
    sources: [transmissionStopSource],
  };

  const visibility = getWindshieldVisibilityGuidance(message);
  if (visibility) return visibility;
  const damagedTire = getTireDamageGuidance(message);
  if (damagedTire) return damagedTire;
  const brake = getBrakeGuidance(message);
  if (brake?.urgency === "IMMEDIATE") return brake;
  const steering = getSteeringSuspensionGuidance(message, followUp);
  if (steering?.urgency === "IMMEDIATE") return steering;
  const electricalCircuit = getElectricalCircuitGuidance(message, followUp);
  if (electricalCircuit?.urgency === "IMMEDIATE") return electricalCircuit;
  const accessory = camAccessoryGuidance(observations);
  const codeGuidance = getDiagnosticCodeGuidance(symptom, followUp, vehicle, codeCatalog, [rawSymptom, rawFollowUp].filter(Boolean).join(". "),
    accessory?.pump === "fuel" ? accessory.guidance : undefined);
  if (codeGuidance?.urgency === "IMMEDIATE") return codeGuidance;
  const propulsion = getElectricPropulsionGuidance(symptom, followUp, vehicle);
  if (propulsion?.urgency === "IMMEDIATE") return propulsion;
  const heavyDuty = getJ1939Guidance(rawSymptom, rawFollowUp);
  if (heavyDuty?.urgency === "IMMEDIATE") return heavyDuty;
  const reported = recallEngineeringObservation(observations);
  if (reported) return {title:reported.title,detail:reported.detail,informationalObjective:true,urgency:"UNDETERMINED",sources:[]};
  const information = informationalObjective(observations.at(-1) ?? rawSymptom);
  if (information) return {...information, informationalObjective:true, urgency:"UNDETERMINED", sources:[]};
  const legacy = getLegacyScanGuidance(rawSymptom, rawFollowUp);
  if (legacy) return legacy;
  if (heavyDuty) return heavyDuty;
  const startingCharging = getStartingChargingGuidance(message);
  if (startingCharging?.urgency === "IMMEDIATE") return startingCharging;
  const retention = valveRetentionGuidance(rawFollowUp ?? rawSymptom, rawFollowUp ? rawSymptom : undefined);
  if (retention?.urgency === "IMMEDIATE") return retention;
  const record = obdRecordGuidance(rawSymptom, rawFollowUp) ?? (rawFollowUp ? obdRecordGuidance(rawFollowUp) : undefined);
  if (record) return record;
  const coolingConfiguration = getCoolingConfigurationQuestion(message);
  if (coolingConfiguration) return coolingConfiguration;
  const airConfiguration = getAirConfigurationQuestion(message);
  if (airConfiguration) return airConfiguration;
  const network = networkIsolationInquiry(observations[0], observations.slice(1)) ?? getModuleNetworkGuidance(message);
  if (network) return codeGuidance ? {
    ...codeGuidance, ...network,
    sources: [...new Map([...codeGuidance.sources, ...network.sources].map((source) => [source.href, source])).values()],
  } : network;
  if (codeGuidance) {
    const diesel = getDieselCheckProgress(message);
    const progress = diesel ?? getEvCheckProgress(message);
    return progress ? {
      ...codeGuidance,
      detail: `${codeGuidance.detail} ${progress.detail}`,
      nextChecks: progress.nextChecks,
      question: progress.question,
      pendingCheck: diesel ? "DIESEL_WARNING" : "EV_CHARGING_RESULT",
      sources: [...new Map([...codeGuidance.sources, ...progress.sources].map((source) => [source.href, source])).values()],
    } : codeGuidance;
  }
  if (hasAmbiguousScanCode(message)) return {
    urgency: "UNDETERMINED", title: "Confirm the code on the scanner",
    detail: "The code you typed contains an ambiguous character. Check the scanner for zero versus O, or one versus I, and copy the full code and module name before we use a definition.",
    question: "What exact code and module does the scanner show?",
    sources: [],
  };

  const calculated = transmissionModuleConfiguration(observations[0], observations.slice(1), vehicle)
    ?? roadNoiseComparison(observations)
    ?? continueEngineeringInvestigation(observations)
    ?? engineeringCalculation(observations.at(-1) ?? rawSymptom, observations.at(-2));
  if (calculated) return calculated;
  if (referenced) return referenced;
  const comparison = !rawFollowUp && candidateComparison(rawSymptom);
  if (comparison) return comparison;
  if (propulsion) return propulsion;
  const stemSeal = valveStemSealGuidance(rawFollowUp ?? rawSymptom, rawFollowUp ? rawSymptom : undefined);
  if (stemSeal) return stemSeal;
  if (retention) return retention;
  const voltagePath = voltagePathGuidance(observations);
  if (voltagePath) return voltagePath;
  const circuitMeasurement = circuitMeasurementGuidance(observations);
  // An explicit request for a circuit limit can mention the engine installation as context.
  if (circuitMeasurement?.nextTest === "IDENTIFY_CONFIGURATION_AND_SOURCE") return circuitMeasurement;
  if (accessory) return accessory.guidance;
  const pistonOil = pistonOilDelivery(observations);
  if (pistonOil) return pistonOil;
  const fastener = engineFastenerReuse(observations);
  if (fastener) return fastener;
  const teardown = blockTeardownGuidance(observations);
  if (teardown) return teardown;
  const installation = engineInstallationGuidance(observations);
  if (installation) return installation;
  const removal = headRemovalGuidance(observations);
  if (removal) return removal;
  const blockDeck = blockDeckGuidance(observations);
  if (blockDeck) return blockDeck;
  const mechanicalMeasurement = getMechanicalMeasurementGuidance(rawFollowUp ?? rawSymptom, rawFollowUp ? rawSymptom : undefined, observations);
  if (mechanicalMeasurement) return mechanicalMeasurement;
  const protection = fuseProtectionGuidance(followUp ?? symptom, symptom);
  if (protection) return protection;
  if (electricalCircuit) return electricalCircuit;
  if (startingCharging) return startingCharging;
  // A capacity question with a confirmed unloaded reading already has a next
  // check, including on the starter, blower and fuel-pump circuits.
  if (circuitMeasurement && circuitMeasurement.nextTest !== "CHECK_LOADED_PATHS") return circuitMeasurement;
  const method = measurementEvidenceGuidance(observations);
  if (method?.electricalPathFinding) return method;
  if (circuitMeasurement) return circuitMeasurement;
  if (method) return method;
  const batteryMeasurement = getBatteryMeasurementGuidance(rawSymptom, rawFollowUp);
  if (batteryMeasurement) return batteryMeasurement;
  const hvacMeasurement = getHvacMeasurementGuidance(rawSymptom, rawFollowUp);
  if (hvacMeasurement) {
    const references = findVehicleDiagnosticReferences(message, [], vehicle, "hvac");
    return references.length ? { ...hvacMeasurement, vehicleReferences: references } : hvacMeasurement;
  }

  const dieselColdStart = getDieselColdStartGuidance(message);
  if (dieselColdStart) return dieselColdStart;

  const fuel = getFuelDeliveryGuidance(message);
  if (fuel) return fuel;

  const startAttempt = getStartAttemptGuidance(symptom, followUp);
  if (startAttempt) return startAttempt;
  if (startingSymptom.test(message)) {
    const startEvidence = startAttemptEvidence(message);
    if (startEvidence) {
      const lights = startingLightObservation(message);
      if (lights) {
        const lostPower = lights === "lost power";
        return {
          urgency: "UNDETERMINED",
          title: lostPower ? "Have the battery and connections tested" : "Ask for a starting-circuit test",
          detail: lostPower
            ? "The lights losing power during the attempt is a useful clue. A battery test and a voltage-drop check across the starting-circuit connections under load can help distinguish a weak battery from a poor connection."
            : startEvidence === "CLICK_ONLY" ? "You heard clicking while the lights stayed on. Have the shop verify whether the starter turns the engine and check the circuit under load before choosing a part."
              : "The lights stayed on while the engine did not turn over. Have the shop test the battery, connections, and starting circuit before choosing a part.",
          nextChecks: [lostPower ? "Ask for loaded battery and cable tests during the start attempt." : "Have the shop check starter command and power delivery during the attempt."],
          pendingCheck: "BATTERY_TESTS",
          sources: [startingSource, circuitSource],
        };
      }
      return {
        urgency: "UNDETERMINED", title: "Start with the electrical checks",
        detail: startEvidence === "CLICK_ONLY"
          ? "Clicking during a failed start points to a starting-system check. Ask roadside assistance or a shop to test the battery and connections before replacing a starter."
          : "When the engine does not turn over, the battery, its connections, and the starter circuit are worth checking. Ask roadside assistance or a shop to test the battery and connections before replacing a starter.",
        ownerPrompt: "DASH_LIGHTS",
        question: /\b(?:not sure|don['’]t know|didn['’]t notice)\b/i.test(followUp ?? "")
          ? undefined : "On the last attempt, did the dashboard lights dim, go out, or stay bright?",
        sources: [startingSource],
      };
    }
    const engine = getEngineCombustionGuidance(message);
    if (engine) return engine;
    if (cranks.test(message)) {
      return {
        urgency: "UNDETERMINED", title: "The engine turns but doesn’t start",
        detail: "The starter is turning the engine. The next check is whether the engine ever fires during the attempt.",
        question: followUp ? undefined : "Did it briefly catch and die, or keep turning without firing?",
        sources: [startingSource],
      };
    }
    if (!followUp) return {
      urgency: "UNDETERMINED", title: "What happened when you tried to start it?",
      detail: "That first observation helps narrow down what to check.",
      question: "Did the engine turn over, click, or stay silent?", ownerPrompt: /\b(?:won't start|doesn't start|no[- ]start)\b/.test(symptom) ? "NO_START_ACTION" : "START_ACTION",
      sources: [],
    };
  }

  if (partsRequest.test(symptom) && !isDiagnosticObjective(message) && !topics.some(({ match }) => match.test(message)) && !/\b(?:because|after|fix|problem|symptom|failed|failing|broken|smell)\b/i.test(message)
    && capabilityAllowed({ profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "SHOPPING", grants: ["FIND_PART"] }, "FIND_PART")) return {
    urgency: "UNDETERMINED", title: "Browse the parts catalog",
    detail: "Add your vehicle to narrow the catalog by make and model. Check the exact year, trim, and fitment before ordering.",
    showParts: true,
    sources: [],
  };

  if (/\b(?:recall|recalls|recalled)\b/i.test(message)) return {
    urgency: "UNDETERMINED", title: "Check for an open recall",
    detail: "For a U.S. vehicle, use the NHTSA lookup to check for open recalls with your VIN.",
    sources: [recallSource],
  };

  const scopedReferences = findVehicleDiagnosticReferences(message, [], vehicle);
  if (scopedReferences.length) {
    const missing = [...new Set(scopedReferences.flatMap(({ missingDetails }) => missingDetails))];
    return {
      urgency: "UNDETERMINED",
      title: "Check the vehicle-specific reference",
      detail: "The reported conditions point to a manufacturer reference a shop can use to narrow the investigation.",
      vehicleReferences: scopedReferences,
      nextChecks: scopedReferences.flatMap(({ nextCheck }) => nextCheck ? [nextCheck] : []),
      question: missing.length ? `Can you confirm the ${missing.join(" and ")} for this vehicle?` : undefined,
      sources: [],
    };
  }

  const symptomGuidance = brake ?? steering ?? getAirAndBoostGuidance(message) ?? getEngineCombustionGuidance(message) ?? getExhaustGuidance(message, followUp) ?? getHvacFamilyGuidance(message, followUp) ?? triageUnresolvedSymptom(message, followUp) ?? getVehicleSystemGuidance(message, followUp, vehicle);
  if (symptomGuidance) return symptomGuidance;
  const observed = getDriverObservationGuidance(symptom, followUp);
  if (observed) return observed;

  const topic = topics.find(({ match }) => match.test(message.replace(/\b(?:no|without (?:a |any )?)\s*(?:check[- ]engine (?:light|warning)|warning lights?)\b/gi, "")));
  if (!topic && unavailableSymptom.test(message)) return {
    urgency: "UNDETERMINED", title: "There isn’t enough information to assess the vehicle",
    detail: "An unspecified problem doesn’t point to a system or a test. Check whether there’s a written inspection, warning message, or service note. If you’re evaluating the vehicle and can’t verify its condition, arrange an independent inspection.",
    observationsUnavailable: true,
    sources: [],
  };

  if (!followUp) return {
    urgency: "UNDETERMINED", title: "Gather one more detail",
    detail: "There’s too little information to identify a cause or determine whether the vehicle is safe to drive.",
    ...(reportsNoise(symptom) ? { ownerPrompt: "NOISE_TIMING" as const } : {}),
    question: topic?.question ?? "What do you notice when you start, idle, or drive the car?",
    sources: [],
  };

  return {
    urgency: "UNDETERMINED", title: "Share these observations with a mechanic",
    detail: "A confirmed cause requires a vehicle-specific inspection. Share what happened, when it occurs, and any warning messages. Wait for a confirmed finding before selecting a replacement part.",
    sources: [],
  };
}
