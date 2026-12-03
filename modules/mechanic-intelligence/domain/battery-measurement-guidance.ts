import type { ConsumerGuidance } from "./consumer-guidance";
import { latestMeasurementReport } from "./measurement-report";

const batterySource = { label: "AAA guide to 12-volt battery checks", href: "https://northampton.aaa.com/getmedia/4972d13e-b2d5-43aa-aa79-b4fba3c09827/NC-4182-24JUL-FLY-DIY-Battery-Guide.pdf#page=1" };
const starterSource = { label: "DENSO starter troubleshooting", href: "https://www.denso-am.eu/news/starter-troubleshooting" };
const leadAcidSource = { label: "ODYSSEY example of battery-specific rest and voltage requirements", href: "https://www.odysseybattery.com/wp-content/uploads/AMER-EN-TM-ODY.pdf#page=8" };
const dropSource = { label: "Fluke starter circuit voltage-drop reference", href: "https://www.fluke.com/en-ca/learn/blog/digital-multimeters/how-to-check-starter-circuit-voltage-drop-with-a-multimeter" };
const chargingSource = { label: "GM example of regulated charging voltage", href: "https://static.nhtsa.gov/odi/tsbs/2015/MC-10139409-9999.pdf#page=1" };

const voltagePattern = /(?<![\w.,])[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)[ \t]*(?:millivolts?|mV|volts?|VDC|V)\b/gi;
const measurementContext = /\b(?:batter(?:y|ies)|alternator|crank\w*|starter|multimeter|volt(?:age)? drop|test (?:at|across) the posts|no[- ]start|(?:won['’]t|doesn['’]t) start)\b/i;
const postLocation = /\b(?:across|at|on|directly on) (?:both |the )?(?:battery )?(?:posts|terminals)\b/i;
const otherLocation = /\b(?:OBD|scan(?:ner| tool)|dash(?:board)?|jump posts?|clamps?|cigarette lighter|accessory socket)\b/i;
const nonStartingBattery = /\b(?:traction (?:battery|pack)|high[- ]voltage|orange cables?|lithium|(?:24|48)[ -]?(?:V|volt) (?:system|battery|pack|bank))\b/i;
const statedFlooded = /\b(?:flooded|wet[- ]cell)\b/i;
const otherChemistry = /\b(?:AGM|gel(?: cell)?|EFB|lithium)\b/i;
const rested = /\b(?:at rest|rested|sitting overnight|parked overnight|off overnight|open[- ]circuit)\b/i;
const chargeOrLoad = /\b(?:just (?:charged|drove|unplugged|shut)|right after (?:charging|driving|shutting)|(?:lights|accessories|charger) (?:were |was |are |is )?(?:on|connected))\b/i;
const conditions = [
  { phase: "rest", words: /\b(?:engine (?:was |is )?off|ignition (?:was |is )?off|at rest|rested|sitting overnight|parked overnight|off overnight|open[- ]circuit)\b/i },
  { phase: "crank", words: /\b(?:(?:while|during|when) (?:it |the engine |I )?crank\w*|during (?:an? |the )?start attempt)\b/i },
  { phase: "running", words: /\b(?:at idle|engine (?:is |was )?running|while (?:it(?:’s|'s| is) )?running)\b/i },
] as const;

function voltageReadings(message: string) {
  return [...message.matchAll(voltagePattern)].filter(({ 0: raw, index }) =>
    !/^[- ]?(?:starter |lead-acid |flooded |AGM |battery |auxiliary )*(?:battery|system|charger|alternator|pack|jump starter)\b/i.test(message.slice(index + raw.length).trimStart()));
}

export function hasReportedBatteryVoltage(message: string) {
  return voltageReadings(message).length > 0;
}

export function readBatteryTestContext(report: string) {
  const location = otherLocation.test(report) ? "OTHER" : postLocation.test(report) ? "BATTERY_POSTS" : "UNKNOWN";
  return { location, phases: conditions.filter(({ words }) => words.test(report)).map(({ phase }) => phase), rested: rested.test(report), recentChargeOrLoad: chargeOrLoad.test(report) } as const;
}

export function readBatteryMeasurements(report: string) {
  const { location, phases: allPhases } = readBatteryTestContext(report);
  const readings = report.split(/\.(?=\s|$)|[!?;\n]|,(?=\s)/).flatMap((part) => {
    const phases = conditions.filter(({ words }) => words.test(part));
    return voltageReadings(part).map(([raw]) => ({
      raw,
      unit: /mV|millivolt/i.test(raw) ? "mV" as const : "V" as const,
      volts: Number.parseFloat(raw.replace(",", ".")) / (/mV|millivolt/i.test(raw) ? 1000 : 1),
      phase: phases.length === 1 ? phases[0].phase : undefined,
    }));
  });
  return readings.map((reading) => ({
    ...reading,
    location,
    phase: reading.phase ?? (readings.length === 1 && allPhases.length === 1 ? allPhases[0] : undefined),
  }));
}

export function getBatteryMeasurementGuidance(rawSymptom: string, rawFollowUp?: string): ConsumerGuidance | undefined {
  const combined = [rawSymptom, rawFollowUp].filter(Boolean).join(". ");
  if (!measurementContext.test(combined) || !hasReportedBatteryVoltage(combined)) return undefined;
  const report = latestMeasurementReport(rawSymptom, rawFollowUp, hasReportedBatteryVoltage);
  const readings = readBatteryMeasurements(report);
  if (!readings.length) return undefined;
  if (nonStartingBattery.test(combined) && !/\b(?:12[ -]?(?:V|volt) (?:auxiliary|starter|starting) battery)\b/i.test(combined)) return undefined;

  const baseline = { urgency: "UNDETERMINED", pendingCheck: "BATTERY_TESTS" } as const;
  const conflict = conditions.some(({ phase }) => new Set(readings.filter((reading) => reading.phase === phase).map(({ volts }) => volts)).size > 1);
  const invalid = readings.some(({ volts }) => !Number.isFinite(volts) || volts <= 0 || volts > 18);
  if (invalid || conflict || readings.some(({ phase, location }) => !phase || location !== "BATTERY_POSTS")) return {
    ...baseline,
    title: "Confirm how the battery voltage was measured",
    detail: invalid ? "Verify the unit, meter polarity, and whether this was the vehicle’s 12-volt starting battery."
      : conflict ? "The readings differ under the same stated condition. Use the most recent reading and describe exactly how it was taken."
        : "Voltage at the battery posts, at a socket, and on a scan tool can mean different things. A reading also depends on whether the engine was off, cranking, or running.",
    question: "What voltage did you measure directly at the battery posts, and was the engine off, cranking, or running?",
    sources: [starterSource],
  };

  const resting = readings.find(({ phase }) => phase === "rest");
  const cranking = readings.find(({ phase }) => phase === "crank");
  const running = readings.find(({ phase }) => phase === "running");
  const display = readings.map(({ phase, raw }) => `${raw} ${phase === "rest" ? "with the engine off" : phase === "crank" ? "during cranking" : "with the engine running"}`).join(", ");
  if (cranking || running) return {
    ...baseline,
    title: cranking ? "Use the cranking reading to guide a starting-system test" : "Check charging under the vehicle’s test conditions",
    detail: `You reported ${display}. ${cranking ? "Cranking voltage depends on the battery, starter load, and connections." : "Running voltage varies with electrical load and the vehicle’s charging strategy."}`,
    nextChecks: [cranking
      ? "Ask a shop to check battery performance under load and measure voltage drop in the starting circuit during the same test."
      : "Give the shop the measured voltage and the electrical loads that were on. Ask it to compare charging performance with the vehicle’s procedure."],
    sources: cranking ? [starterSource, dropSource] : [chargingSource],
  };

  if (!resting) return undefined;
  const comparable = /\b12[ -]?(?:V|volt)\b/i.test(combined) && rested.test(report) && !chargeOrLoad.test(report)
    && statedFlooded.test(combined) && !otherChemistry.test(combined);
  if (!comparable) return {
    ...baseline,
    title: "Check the resting-voltage conditions",
    detail: `You reported ${resting.raw} with the engine off. Battery chemistry, recent charging, and electrical loads affect how to interpret it.`,
    question: "What type of 12-volt battery is it, and had it rested with the charger and accessories off before the measurement?",
    sources: [batterySource, leadAcidSource],
  };

  return {
    ...baseline,
    title: resting.volts < 12.4 ? "Check charge before judging battery health" : "Check how the battery performs under load",
    detail: `You reported ${resting.raw} at rest. ${resting.volts < 12.4
      ? "That is below the usual resting range for a conventional flooded 12-volt battery and can indicate a low state of charge."
      : "A rested reading alone cannot establish how much current the battery can deliver during a start."}`,
    nextChecks: [resting.volts < 12.4
      ? "Ask the shop to charge and test the battery to its specification and check why it lost charge before choosing parts."
      : "Ask the shop to test the battery under load and check the starting-circuit connections if the symptom continues."],
    sources: [batterySource, starterSource],
  };
}
