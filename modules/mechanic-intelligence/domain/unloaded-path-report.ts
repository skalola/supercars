import { actionAfterMeasurement } from "./workshop-event-order";
import type { ConsumerGuidance } from "./consumer-guidance";
import { circuitReportFacts } from "./circuit-report-facts";
import { circuitTestPlan } from "./circuit-test-plan";
import { electricalCircuitSources } from "./electrical-circuit-sources";
import { voltagePattern, voltsFromReading } from "./voltage-reading";
import { workshopReport } from "./workshop-report";

const pathLabel = /\bacross (?:the |a |an |its |both ends of the )?(?:(headlamp|headlight|lamp|blower|starter|fan|pump|motor) )?(ground|return|feed|supply|positive|negative)(?:[- ]side)? (strap|wire|cable|connection|path)\b/;
function recordedZero(text: string) {
  const readings = [...text.replace(/\bzero(?=\s+(?:volts?|millivolts?)\b)/g, "0").matchAll(voltagePattern)];
  return readings.length === 1 && voltsFromReading(readings[0][0]) === 0;
}
const capacityQuestion = /\b(?:under load|good|prove|clear|trust|carry|capacity|conclusion|settle|valid|retest|repeat|rule out)\b/;

export function unloadedPathReport(report: string, question: string): ConsumerGuidance | undefined {
  if (!capacityQuestion.test(question)) return;
  const continuity = /^(?:the |my )?(ground|return) (?:wire|path|connection) (?:shows|has|showed|had) continuity (?:with|while) the (motor|blower|fan|lamp|pump) (?:was |is )?(?:unplugged|disconnected)$/.exec(report);
  if (continuity && /\b(?:ground|return|under load)\b/.test(question)) {
    const device = continuity[2];
    const source = electricalCircuitSources.flukeCircuitDrop;
    return { topic: "MEASUREMENT", urgency: "UNDETERMINED", informationalObjective: true,
      title: "Verify the ground with operating current flowing",
      detail: `Continuity with the ${device} disconnected does not establish that its ground can carry operating current. Use the vehicle’s specified loaded voltage-drop test: measure from the ${device} ground terminal to battery negative while the circuit carries its normal load. Compare the drop with the applicable limit before clearing the connection.`,
      nextTest: circuitTestPlan("capacityReturn").nextTest, sources: [{ label: source.title, href: source.href }] };
  }
  if (!pathLabel.test(report)) return;
  const statements = workshopReport(report);
  const observations = statements.filter(s => s.role === "observation").map(s => s.text);
  const samples = observations.filter(s => pathLabel.test(s) && recordedZero(s));
  if (samples.length !== 1 || statements.some(s => s.role === "unconfirmed")) return;
  const sample = samples[0];
  const [, device, side, path] = pathLabel.exec(sample)!;
  // A disconnected device elsewhere in the circuit doesn't establish that
  // the measured conductor was unloaded. Bind the load condition to this test.
  const off = /\b(?:while|with|when) (?:the |its )?(?:(headlamp|headlight|lamp|blower|starter|fan|pump|motor|load|circuit) (?:was |is )?(?:unplugged|disconnected|off)|no (?:load|current)(?: applied| flowing)?)\b/.exec(sample);
  if (!off || (off[1] && device && off[1] !== device && !["load", "circuit"].includes(off[1])
    && !([off[1], device].every(v => ["headlamp", "headlight", "lamp"].includes(v))))) return;
  const later = observations.filter(s => s !== sample);
  let laterAction: string | undefined;
  if (later.length) {
    const action = later.length === 1 && actionAfterMeasurement(later[0]);
    if (!action || !device) return;
    const reconnect = new RegExp(`^(?:(?:the )?${device} was (?:reconnected|plugged (?:back )?in|switched on)|(?:we|i|they|the technician) (?:reconnected|switched on) the ${device})$`);
    if (!reconnect.test(action)) return;
    laterAction = action.includes("switched on") ? "switched on" : "reconnected";
  }
  if (/\b(?:test lamp|substitute load|another load|bypass|parallel|earlier|later|before|after|yesterday|not|didn't|never)\b/.test(sample)) return;
  const facts = circuitReportFacts(sample.replace(/\b(?:while|with|when) (?:the )?(?:load|circuit|headlamp|headlight|lamp|blower|starter|fan|pump|motor) (?:was |is )?off\b/, "with no load"));
  if (facts.load !== "UNLOADED" || facts.uncertainLoad) return;
  const target = side + " " + path;
  const plan = circuitTestPlan(/ground|return|negative/.test(side) ? "capacityReturn" : "capacityFeed");
  const source = electricalCircuitSources.flukeCircuitDrop;
  return { topic: "MEASUREMENT", urgency: "UNDETERMINED", title: "Repeat the voltage-drop test under load",
    detail: (laterAction ? `The ${device} was ${laterAction} after the measurement. ` : "") + `A zero reading across the ${target} without operating current cannot establish its current-carrying capacity. Measure voltage drop across the same ${target} while the circuit carries its prescribed operating load and compare with the applicable limit.`,
    nextTest: plan.nextTest, sources: [{ label: source.title, href: source.href }] };
}
