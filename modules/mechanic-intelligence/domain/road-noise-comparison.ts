import type { ConsumerGuidance } from "./consumer-guidance";
import { drivelineMotionSources } from "./driveline-motion-sources";
import { locatedWorkshopReport } from "./workshop-report";
import { workshopObservations } from "./workshop-observations";

const correction = /^(?:correction\b|actually\b|i meant\b)\s*[:,]?\s*/i;
const noiseQuestion = /\b(?:bearings?|hub|whine|hum|noise|rattle|vibration|cause|source|mean|next|check)\b/i;
const otherRequest = /\b(?:cost|price|buy|safe|drive it|part number|how to|replac(?:e|ing|ement)|torque|oil|brakes?|light|scanner|dyno|lift|stands)\b/i;
const source = drivelineMotionSources.gmVibrationOrders;

// Compare a single reported symptom under two conditions. Only an explicit
// correction replaces an observation; disagreeing reports otherwise stay unresolved.
export function roadNoiseComparison(turns: readonly string[]): ConsumerGuidance | undefined {
  if (!turns.some(turn => /\b(?:hum|whine|rattle|noise|vibration)\b/i.test(turn))) return;
  const readings = new Map<string, Set<string>>();
  let signal: string | undefined;
  for (const turn of turns) {
    const revised = correction.test(turn.trim());
    const text = turn.trim().replace(correction, "");
    const clauses = locatedWorkshopReport(text);
    const { facts } = workshopObservations([text]);
    if (!clauses.length || clauses.some(c => c.role === "question" ? !noiseQuestion.test(c.text) || otherRequest.test(c.text)
      : !facts.some(f => f.test === "noise" && f.source.start === c.start && f.source.end === c.end))) return;
    if (revised && facts.length !== 1) return;
    for (const fact of facts) {
      if (!fact.condition || !fact.response || (!signal && !fact.signal) || (signal && fact.signal && signal !== fact.signal)) return;
      signal ??= fact.signal;
      const results = revised ? new Set<string>() : readings.get(fact.condition) ?? new Set<string>();
      results.add(fact.response);
      readings.set(fact.condition, results);
    }
  }
  if (!signal) return;
  const base = { topic: "MEASUREMENT" as const, urgency: "UNDETERMINED" as const, sources: [{ label: source.title, href: source.href }] };
  for (const [condition, values] of readings) {
    if (values.size > 1) return { ...base, title: "Clarify the conflicting observations", detail: `The ${signal} was reported both present and absent with the vehicle ${condition}.`,
      question: `Which observation of the ${signal} at that operating point is correct?`, testComparisonStatus: "MISSING_CONTROL" };
  }
  const parked = readings.get("stationary");
  if (parked?.has("present")) return { ...base, title: "Localize the sound with the vehicle stationary",
    detail: `You reported the ${signal} at a standstill. Road-wheel rotation cannot explain that occurrence with the wheels stopped. Have the shop localize the stationary sound and check whether it follows engine speed before attributing it to a specific component.`,
    equivalentAnswers: ["Localize the stationary occurrence"] };
  if (readings.get("moving")?.has("present") && parked?.has("absent")) return { ...base, title: "Localize the noise that occurs in motion",
    detail: `You heard the ${signal} while moving and it was absent at a standstill. Tires, wheel bearings and driveline components can all produce speed-related noise. Have the shop check tire wear and localize the sound while comparing it with road speed and engine speed before choosing a part.`,
    equivalentAnswers: ["Localize the motion-dependent sound"] };
  if (readings.get("moving")?.has("present")) return { ...base, title: "Compare the sound while moving and stopped",
    detail: `The ${signal} occurred while the vehicle was moving. Its behavior at a standstill helps narrow the source.`,
    question: `From what you already noticed, was the same ${signal} present or absent when the car was stopped?`, testComparisonStatus: "MISSING_CONTROL" };
}
