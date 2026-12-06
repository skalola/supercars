import { freezeFrameDescription } from "./obd-record-guidance";
import type { ExhaustFamilyId } from "./exhaust-emissions-guidance";
import { exhaustEmissionsEvidence } from "./exhaust-emissions-evidence";
import { describeDiagnosticCheck } from "./family-symptom-guidance";
import { coolingEvidence } from "./cooling-evidence";
import { airAndBoostEvidence } from "./air-and-boost-evidence";
import { MAX_DIAGNOSTIC_CODES } from "./diagnostic-catalog";
import { mechanic100Sources } from "./mechanic-100-sources";
import { defLevelCheck, defSystemCheck, dieselFilterCheck, fuelAndDieselReferences, lowFuelPressureCheck, railPressureCheck } from "./fuel-and-diesel-evidence";

const { subaruCatalystDiagnosis, toyotaCatalystLeak, gmCamReference, gmCamActuatorOil, hyundaiTransmissionTemperatureSensor } = mechanic100Sources;

type DiagnosticSource = { label: string; href: string };

type DiagnosticReference = {
  meaning: string;
  exhaustFamily?: ExhaustFamilyId;
  explanation: string;
  nextChecks: readonly string[];
  sources: readonly DiagnosticSource[];
  family: "COOLING" | "MISFIRE" | "FUEL_TRIM" | "FUEL_PRESSURE" | "EVAP" | "OXYGEN" | "CATALYST" | "BOOST" | "INTAKE_AIR" | "CAM_CRANK" | "TRANSMISSION_TEMPERATURE" | "DIESEL_AFTERTREATMENT";
};

// The references corroborate generic code meanings. Any bulletin procedure or
// affected vehicle list belongs in the separately reviewed vehicle-rule store.
const misfire = {
  family: "MISFIRE",
  explanation: "The engine computer saw uneven combustion. A fault code alone cannot tell which part or system caused it.",
  nextChecks: [
    "Save all the scan codes and any freeze-frame data. " + freezeFrameDescription,
    "A shop can use the misfire pattern and vehicle-specific tests to check ignition, fuel delivery, or compression before replacing parts.",
  ],
  sources: [{ label: "GM misfire code reference (scope listed in bulletin)", href: "https://static.nhtsa.gov/odi/tsbs/2023/MC-10234141-0001.pdf" }],
} satisfies Omit<DiagnosticReference, "meaning">;

const fuelTrim = {
  family: "FUEL_TRIM",
  explanation: "The engine computer reached its fuel-correction limit on the indicated bank. An air leak or a fuel delivery issue can produce this reading.",
  nextChecks: [
    "Save the other codes and any freeze-frame data. Tell the shop if both banks set lean codes or if the problem is worse at idle.",
    "Have the fuel-trim data and intake system checked before buying a sensor.",
  ],
  sources: [{ label: "Toyota fuel-trim code reference (scope listed in bulletin)", href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10170730-9999.pdf" },
    { label: "GM intake-related lean-code example", href: "https://static.nhtsa.gov/odi/tsbs/2023/MC-10231421-0001.pdf" }],
} satisfies Omit<DiagnosticReference, "meaning">;

function exhaustReference(family: "EVAP" | "OXYGEN", exhaustFamily: ExhaustFamilyId) {
  const evidence = exhaustEmissionsEvidence[exhaustFamily];
  return { family, exhaustFamily, explanation: evidence.requirements[0], ...describeDiagnosticCheck(evidence.checks[0]) };
}
const evaporative = exhaustReference("EVAP", "evap-leak-code");
const purgeFlow = exhaustReference("EVAP", "evap-purge-flow-disagreement");
const oxygenSignal = exhaustReference("OXYGEN", "oxygen-sensor-signal-disagreement");

const catalyst = {
  family: "CATALYST",
  explanation: "The engine computer saw catalyst efficiency below its expected range. A worn converter is one possibility. An exhaust leak or misleading oxygen-sensor signal can affect the monitor, and an active misfire or fuel-mixture fault can damage the converter.",
  nextChecks: [
    "Keep the complete code list. Share any misfire or fuel-mixture codes with the shop before it evaluates the catalyst monitor.",
    "Ask the shop to check for exhaust leaks and verify the relevant sensor signals and completed catalyst monitor result before choosing parts.",
  ],
  sources: [{ label: subaruCatalystDiagnosis.title, href: subaruCatalystDiagnosis.href }, { label: toyotaCatalystLeak.title, href: toyotaCatalystLeak.href }],
} satisfies Omit<DiagnosticReference, "meaning">;

const camCrank = {
  family: "CAM_CRANK",
  explanation: "The engine computer detected an unexpected relationship between crankshaft and camshaft position signals. Possible causes include base mechanical timing, how position is reported, or variable cam control on engines equipped with it.",
  nextChecks: [
    "Share the exact code and note any recent timing or cylinder-head work. Ask the shop to compare base mechanical timing and the position signals. If the engine has variable cam timing, have it compare commanded and actual cam movement.",
  ],
  sources: [{ label: gmCamReference.title, href: gmCamReference.href }, { label: gmCamActuatorOil.title, href: gmCamActuatorOil.href }],
} satisfies Omit<DiagnosticReference, "meaning">;

const transmissionTemperature = {
  family: "TRANSMISSION_TEMPERATURE",
  explanation: "This code describes the transmission fluid temperature signal. Verifying an actual overheat requires a separate check.",
  nextChecks: [
    "Save the exact dash message and any recorded conditions. Ask the shop to verify the temperature signal and fluid temperature using the procedure for the fitted transmission.",
  ],
  sources: [{ label: hyundaiTransmissionTemperatureSensor.title, href: hyundaiTransmissionTemperatureSensor.href }],
} satisfies Omit<DiagnosticReference, "meaning">;

const references: Readonly<Record<string, DiagnosticReference>> = {
  P0128: { family: "COOLING", meaning: "Engine coolant below thermostat regulating temperature",
    explanation: "The engine warmed more slowly than the monitor expected. Compare actual warm-up with the temperature signal before choosing a thermostat.",
    ...describeDiagnosticCheck(coolingEvidence["slow-warm-up"].checks[0]) },
  P0116: { family: "COOLING", meaning: "Engine coolant temperature sensor 1 range or performance",
    explanation: "The controller saw an implausible temperature signal. Comparing it with an independent reference helps distinguish real temperature changes from a sensor or wiring fault.",
    ...describeDiagnosticCheck(coolingEvidence["coolant-temperature-reading-disagreement"].checks[0]) },
  P0480: { family: "COOLING", meaning: "Cooling fan 1 control circuit",
    explanation: "The controller flagged the fan control circuit. The code alone cannot establish whether the fan motor, its supply, or its control path failed.",
    ...describeDiagnosticCheck(coolingEvidence["intermittent-cooling-fan"].checks[0]) },
  P0087: { family: "FUEL_PRESSURE", meaning: "Fuel rail or system pressure below target",
    explanation: "The controller reported low pressure on the monitored fuel circuit. A supply problem, pressure control issue, or inaccurate pressure signal can produce this result.",
    nextChecks: [lowFuelPressureCheck.action, lowFuelPressureCheck.safety], sources: fuelAndDieselReferences(lowFuelPressureCheck.sources) },
  P008A: { family: "FUEL_PRESSURE", meaning: "Low-side fuel supply pressure too low",
    explanation: "This code reports low pressure on the feed side. The applicable tests distinguish a supply restriction or delivery fault from a pressure-sensing problem.",
    nextChecks: [lowFuelPressureCheck.action, lowFuelPressureCheck.safety], sources: fuelAndDieselReferences(lowFuelPressureCheck.sources) },
  P0088: { family: "FUEL_PRESSURE", meaning: "Fuel rail or system pressure above target",
    explanation: "The controller reported pressure above the expected range. The pressure-control system and the signal it relies on both need checking.",
    nextChecks: [railPressureCheck.action, railPressureCheck.safety], sources: fuelAndDieselReferences(railPressureCheck.sources) },
  P0191: { family: "FUEL_PRESSURE", meaning: "Fuel rail pressure sensor circuit range or performance",
    explanation: "The rail pressure signal failed a plausibility or performance check. A real pressure change or a problem in the sensing circuit can produce this result.",
    nextChecks: [railPressureCheck.action, railPressureCheck.safety], sources: fuelAndDieselReferences(railPressureCheck.sources) },
  P2463: { family: "DIESEL_AFTERTREATMENT", meaning: "Diesel particulate filter soot accumulation",
    explanation: "The controller reported high estimated soot loading. The technician checks the fitted system, the quality of its sensor data, and regeneration history before selecting a service procedure.",
    nextChecks: [dieselFilterCheck.action, dieselFilterCheck.safety], sources: fuelAndDieselReferences(dieselFilterCheck.sources) },
  P203F: { family: "DIESEL_AFTERTREATMENT", meaning: "Diesel exhaust fluid level reported low",
    explanation: "The vehicle reported a low reductant level. The actual fluid quantity and what the vehicle reads from the tank each need checking.",
    nextChecks: [defLevelCheck.action, defLevelCheck.safety], sources: fuelAndDieselReferences(defLevelCheck.sources) },
  P207F: { family: "DIESEL_AFTERTREATMENT", meaning: "Diesel exhaust fluid quality performance",
    explanation: "The controller reported a reductant quality performance fault. The relevant monitor can depend on the vehicle’s fluid-quality sensor or other SCR system data.",
    nextChecks: [defSystemCheck.action, defSystemCheck.safety], sources: fuelAndDieselReferences(defSystemCheck.sources) },
  P0711: { ...transmissionTemperature, meaning: "Transmission fluid temperature sensor range or performance" },
  P0712: { ...transmissionTemperature, meaning: "Transmission fluid temperature sensor circuit low input" },
  P0713: { ...transmissionTemperature, meaning: "Transmission fluid temperature sensor circuit high input" },
  P0016: { ...camCrank, meaning: "Camshaft/crankshaft correlation, bank 1 sensor A" },
  P0017: { ...camCrank, meaning: "Camshaft/crankshaft correlation, bank 1 sensor B" },
  P0018: { ...camCrank, meaning: "Camshaft/crankshaft correlation, bank 2 sensor A" },
  P0019: { ...camCrank, meaning: "Camshaft/crankshaft correlation, bank 2 sensor B" },
  P0171: { ...fuelTrim, meaning: "Fuel mixture too lean on bank 1" },
  P0172: {
    family: "FUEL_TRIM", meaning: "Fuel mixture too rich on bank 1",
    explanation: "The engine computer reached its fuel-correction limit while trying to reduce fuel on bank 1.",
    nextChecks: ["Save the other codes and freeze-frame data. Have the fuel trims and vehicle-specific air and fuel measurements checked before choosing a replacement part."],
    sources: [{ label: "Toyota fuel-trim code reference (scope listed in bulletin)", href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10170730-9999.pdf" }],
  },
  P0174: { ...fuelTrim, meaning: "Fuel mixture too lean on bank 2" },
  P0299: {
    family: "BOOST",
    meaning: "Boost pressure below target",
    explanation: "The engine computer detected insufficient boost. A loss of pressure in the air path or a boost-control issue can produce this result.",
    ...describeDiagnosticCheck(airAndBoostEvidence["boost-below-request"].checks[0]),
  },
  P0234: {
    family: "BOOST", meaning: "Boost pressure above target",
    explanation: "The controller detected more boost than expected. Validate the pressure signal and the control response for the installed system before choosing a repair.",
    ...describeDiagnosticCheck(airAndBoostEvidence["boost-above-request"].checks[0]),
  },
  P0101: {
    family: "INTAKE_AIR", meaning: "Mass or volume airflow sensor A range or performance",
    explanation: "The airflow signal fell outside the expected operating range. An air-path fault or misleading measurement can trigger this monitor.",
    ...describeDiagnosticCheck(airAndBoostEvidence["intake-air-measurement-disagreement"].checks[0]),
  },
  P0068: {
    family: "INTAKE_AIR", meaning: "Intake pressure or airflow and throttle position correlation",
    explanation: "The controller saw an unexpected relationship between intake load and throttle position. A code alone cannot identify a failed sensor.",
    ...describeDiagnosticCheck(airAndBoostEvidence["intake-air-measurement-disagreement"].checks[0]),
  },
  P0420: { ...catalyst, meaning: "Catalyst efficiency below threshold on bank 1" },
  P0430: { ...catalyst, meaning: "Catalyst efficiency below threshold on bank 2" },
  P0133: { ...oxygenSignal, meaning: "Slow oxygen-sensor response on bank 1, sensor 1" },
  P0137: { ...oxygenSignal, meaning: "Low oxygen-sensor circuit voltage on bank 1, sensor 2" },
  P0441: { ...purgeFlow, meaning: "Incorrect fuel-vapor purge flow" },
  P0496: { ...purgeFlow, meaning: "Unexpected fuel-vapor flow during non-purge" },
  P0442: { ...evaporative, meaning: "Small fuel-vapor system leak detected" },
  P0455: { ...evaporative, meaning: "Large fuel-vapor leak or no purge flow detected" },
  P0456: { ...evaporative, meaning: "Very small fuel-vapor system leak detected" },
};

export function extractDiagnosticCodes(message: string) {
  return [...new Set(readDiagnosticCodeTokens(message).map((token) => token.base))].slice(0, MAX_DIAGNOSTIC_CODES);
}

export function readDiagnosticCodeTokens(message: string) {
  return [...message.matchAll(/\b([PBCU][0-3][0-9A-F]{3})(?:(?:[ \t]*[-–:][ \t]*)?([0-9A-F]{2})(?:[-–][0-9A-F]{2})?)?\b/gi)]
    .map(([raw, base, detail]) => ({ raw, base: base.toUpperCase(), detail: detail?.toUpperCase() }));
}

export function getDiagnosticCodeReference(code: string): DiagnosticReference | undefined {
  if (code === "P0300") return { ...misfire, meaning: "Random or multiple-cylinder misfire detected" };
  const cylinder = /^P030([1-8])$/.exec(code)?.[1];
  if (cylinder) return { ...misfire, meaning: `Misfire detected in cylinder ${cylinder}` };
  return Object.hasOwn(references, code) ? references[code] : undefined;
}
