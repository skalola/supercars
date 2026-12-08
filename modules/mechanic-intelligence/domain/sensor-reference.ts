import chapter from "../../../examples/engineering-chapters/model-process-control-feedback.json";
import type { ConsumerGuidance } from "./consumer-guidance";

const sharedSensor = chapter.claims.find(claim => claim.key === "shared-sensor-dependence");
const quantity = "(coolant temperature|wheel speed|oil pressure|boost pressure|actuator position)";
const channel = "([a-z][a-z0-9_]{0,23})";
const lineage = new RegExp(`^(?:on this configuration, |for this vehicle, )?(?:channels? )?${channel} and ${channel} (?:both )?(?:use|read|report) the same ${quantity} sensor[.]?$`, "i");
const comparison = new RegExp(`^${channel} and ${channel} (?:agree|match)[.] (?:does (?:this|that|their agreement) independently (?:verify|confirm) (?:the )?)${quantity}[?]$`, "i");

// The application-specific channel mapping is supplied by the caller. The
// published principle explains what agreement can establish for such signals.
export function sharedSensorFromReference(reference: string, inquiry: string): ConsumerGuidance | undefined {
  const mapping = lineage.exec(reference);
  const reading = comparison.exec(inquiry);
  if (!mapping || !reading || !sharedSensor) return;
  const channels = [mapping[1].toLowerCase(), mapping[2].toLowerCase()];
  const measured = [reading[1].toLowerCase(), reading[2].toLowerCase()];
  const subject = mapping[3].toLowerCase();
  if (channels[0] === channels[1] || measured[0] === measured[1] || !measured.every(name => channels.includes(name))
    || reading[3].toLowerCase() !== subject) return;
  return { topic: "MEASUREMENT", urgency: "UNDETERMINED", title: "The two readings share one sensor",
    detail: `Under the supplied channel mapping, ${reading[1]} and ${reading[2]} use the same ${subject} sensor. ${sharedSensor.statement} Compare an independent measurement of ${subject} under the same conditions.`,
    sources: [{ label: "Adapted from Tony R. Kuphaldt, Introduction to Process Control, chapter 2", href: chapter.url },
      { label: chapter.license, href: chapter.licenseUrl }] };
}
