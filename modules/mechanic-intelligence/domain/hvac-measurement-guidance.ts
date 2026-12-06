import { fahrenheitToCelsius } from "./workshop-units";
import type { ConsumerGuidance } from "./consumer-guidance";
import { cabinTemperatureChecks } from "./cabin-temperature-checks";
import { latestMeasurementReport } from "./measurement-report";

export const unevenVentSource = { label: "Mazda example of diagnosing uneven vent temperatures", href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10170816-0001.pdf" };
const testSource = { label: "Manufacturer example of controlled A/C outlet testing", href: "https://static.nhtsa.gov/odi/tsbs/2024/MC-10254376-0001.pdf#page=24" };

const ventReading = /\b(driver(?:['’]s)?|passenger(?:['’]s)?|left|right)\b(?:[ \t]+(?:side|front|cent(?:er|re)|dash|vent|outlet|air|temp(?:erature)?|reads?|measur(?:ed|es)|show(?:s|ed)|blows?|is|was|at))*[ \t]*[:=]?[ \t]*([+-]?\d+(?:[.,]\d+)?)(?:[ \t]*(?:degrees?[ \t]+|°[ \t]*)?(Celsius|Fahrenheit|[CF])\b)?/gi;
const hvacContext = /\b(?:hvac|a\/?c|air con(?:ditioning)?|heater|vents?|outlets?|climate control)\b/i;
const coolingContext = /\b(?:a\/?c|air con(?:ditioning)?|cabin cooling)\b/i;
const identicalSettings = /\b(?:same (?:settings|temperature and fan settings)|matched settings)\b/i;
const sameRun = /\b(?:same (?:test|run)|in one (?:test|run)|back[- ]to[- ]back|at the same time)\b/i;
const comparableOutlets = /\b(?:cent(?:er|re)|matching front|corresponding front) (?:dash )?(?:vents|outlets)\b|\bcent(?:er|re) (?:dash )?(?:vent|outlet)\b.*\bcent(?:er|re) (?:dash )?(?:vent|outlet)\b/i;
const mismatchedConditions = /\b(?:(?:different|changed|unequal) (?:settings|fan speeds?|test runs?|vents?|outlets?)|(?:not|weren['’]t) (?:at )?(?:the )?same (?:settings|test|run|time)|tested (?:separately|on different days)|(?:rear|floor|defrost) vents?)\b/i;

export function hasReportedVentTemperature(message: string) {
  return [...message.matchAll(ventReading)].length > 0;
}

export function readVentMeasurements(report: string) {
  return [...report.matchAll(ventReading)].map(([, side, raw, unit]) => {
    const value = Number(raw.replace(",", "."));
    const scale = unit?.[0].toUpperCase();
    return {
      side: side.toLowerCase().replace(/['’]s$/, ""),
      raw,
      scale,
      celsius: scale === "F" ? fahrenheitToCelsius(value) : value,
    };
  });
}

export function readVentTestContext(report: string) {
  return { sameSettings: identicalSettings.test(report), sameRun: sameRun.test(report),
    matchingOutlets: comparableOutlets.test(report), mismatch: mismatchedConditions.test(report) };
}

export function getHvacMeasurementGuidance(rawSymptom: string, rawFollowUp?: string): ConsumerGuidance | undefined {
  const message = [rawSymptom, rawFollowUp].filter(Boolean).join(". ");
  if (!hvacContext.test(message)) return undefined;
  const report = latestMeasurementReport(rawSymptom, rawFollowUp, hasReportedVentTemperature);
  const measurements = readVentMeasurements(report);
  if (!measurements.length) return undefined;

  const baseline = { urgency: "UNDETERMINED", pendingCheck: "VENT_TEMPERATURES", sources: [testSource] } as const;
  if (measurements.some(({ scale, celsius }) => !scale || !Number.isFinite(celsius) || celsius < -40 || celsius > 100)) return {
    ...baseline,
    title: "Confirm the vent readings and units",
    detail: "Check the thermometer readings and units before comparing the outlets.",
    question: "What did each front vent measure, with °C or °F after each reading?",
  };

  const bySide = new Map<string, (typeof measurements)[number]>();
  for (const measurement of measurements) {
    const previous = bySide.get(measurement.side);
    if (previous && Math.abs(previous.celsius - measurement.celsius) > 0.05) return {
      ...baseline,
      title: "Confirm one set of vent readings",
      detail: "There are different readings for the same side.",
      question: "What did both center vents measure when you tested them again at matching settings?",
    };
    bySide.set(measurement.side, measurement);
  }

  const driver = bySide.get("driver");
  const passenger = bySide.get("passenger");
  const left = bySide.get("left");
  const right = bySide.get("right");
  const [first, second] = driver || passenger ? [driver, passenger] : [left, right];
  if (!first || !second || bySide.size !== 2) return {
    ...baseline,
    title: "Measure the matching front vent",
    detail: "A side-to-side comparison needs one reading from each matching outlet.",
    question: "What are the two center vent readings, labeled driver and passenger, or left and right?",
  };

  const setup = readVentTestContext(report);
  if (!setup.sameSettings || !setup.sameRun || !setup.matchingOutlets || setup.mismatch) return {
    ...baseline,
    title: "Check the vent readings under matching conditions",
    detail: "Set both zones alike and use the same fan setting and corresponding front outlets for one comparison.",
    question: "Were both readings taken at the center vents in the same test with matching settings?",
  };

  const difference = Math.abs(first.celsius - second.celsius);
  const formatReading = ({ side, raw, scale }: typeof first) => `${side} ${raw}°${scale}`;
  const rounded = Math.round(difference * 10) / 10;
  const warmer = first.celsius > second.celsius ? first.side : second.side;
  const next = rounded ? { lead: "If the split persists, ask the shop to verify it against the vehicle’s procedure and", check: cabinTemperatureChecks.zoneResponse }
    : coolingContext.test(message) ? { lead: "If cabin cooling is still weak, ask the shop to", check: cabinTemperatureChecks.coolingOutput }
      : undefined;
  return {
    ...baseline,
    title: "Compare the center vent temperatures",
    detail: `You reported ${formatReading(first)} and ${formatReading(second)}. ${rounded
      ? `The ${warmer} vent was warmer by about ${rounded}°C (${Math.round(difference * 18) / 10}°F).`
      : "The two readings are approximately equal after unit conversion."}`,
    nextChecks: next ? [
      `${next.lead} ${next.check.action[0].toLowerCase()}${next.check.action.slice(1)}`,
      `${next.check.prerequisite} ${next.check.safety}`,
    ] : ["If the cabin still fails to heat or cool, give the shop both readings, the outside temperature, and the test settings so it can check overall performance."],
    sources: rounded ? [testSource, unevenVentSource] : [testSource],
  };
}
