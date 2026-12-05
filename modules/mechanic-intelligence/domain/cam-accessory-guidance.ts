import { camAccessoryEvidence as evidence } from "./cam-accessory-evidence";
import type { ConsumerGuidance } from "./consumer-guidance";
import { measurementQuestionStem } from "./measurement-report";

const drive = /\b(?:cam(?:shaft)?s?|lobes?|followers?|tappets?)\b/i;
const pumps = {
  fuel: /\b(?:fuel pump|hpfp)\b/i,
  vacuum: /\bvacuum pump\b/i,
  coolant: /\b(?:water|coolant) pump\b/i,
};
type Pump = keyof typeof pumps;
const observations: Record<Pump, RegExp> = {
  fuel: /\b(?:follower|plunger|rail pressure|low[- ]side|lobe)\b/i,
  vacuum: /\b(?:coupling|drive tang|oil feed|seized|seizure)\b/i,
  coolant: /\b(?:pulley|impeller|pump belt|circulation)\b/i,
};
const otherDrive = /\b(?:in[- ]tank|electric(?:al(?:ly)?)?|serpentine|auxiliary)\b/i;
const unspecified = /\bcam(?:shaft)?[- ]driven pump\b/i;

function advice(key: keyof typeof evidence, title: string, question: string): ConsumerGuidance {
  const { relationship, source } = evidence[key];
  return { urgency: "UNDETERMINED", title, detail: relationship, question,
    sources: [{ label: source.publisher + " — " + source.revision, href: source.url }] };
}

function pumpIn(text: string) {
  const matched = (Object.keys(pumps) as Pump[]).filter(pump => pumps[pump].test(text));
  return matched.length === 1 ? matched[0] : undefined;
}

function identifyPump(text: string, previous: Pump | "unknown" | undefined) {
  const current = pumpIn(text);
  if (otherDrive.test(text) && !(current === "fuel" && /\b(?:cam[- ]driven hpfp|cam[- ]driven high[- ]pressure fuel pump)\b/i.test(text))) return;
  if (current && (drive.test(text) || previous === "unknown" || previous === current)) return current;
  if (unspecified.test(text)) return "unknown";
  if (!current && previous && previous !== "unknown" && observations[previous].test(text)
    && !/\b(?:valve (?:lift|spring|lash)|another|different|unrelated)\b/i.test(text)) return previous;
}

export function camAccessoryGuidance(reports: readonly string[]) {
  // Follow a pump across adjacent relevant observations. A topic change drops
  // its identity, even when the consumer conversation retains earlier turns.
  let pump: Pump | "unknown" | undefined;
  let text = "";
  for (const report of reports) {
    text = measurementQuestionStem(report).trim();
    pump = identifyPump(text, pump);
  }
  if (!pump) return;
  return { pump, guidance: describePump(pump, text) };
}

function describePump(pump: Pump | "unknown", text: string): ConsumerGuidance {
  if (pump === "unknown") return { urgency: "UNDETERMINED", title: "Identify the cam-driven pump",
    detail: "The inspection depends on what the camshaft drives and how the pump receives motion.",
    question: "Is it the high-pressure fuel pump, the coolant pump or the vacuum pump?", sources: [] };
  if (pump === "fuel") {
    if (/\b(?:normal (?:surface )?wear|normal follower face|follower (?:face|base) (?:looks|is) normal)\b/i.test(text)
      && !/\b(?:not|concave|perforated|hole|if)\b|\?/i.test(text)) {
      return advice("normalFace", "Use the inspected follower condition", "Was low-side supply within specification when rail pressure fell short?");
    }
    if (/\b(?:holed|hole|concave|worn through|perforated|plunger tip)\b/i.test(text)) {
      return advice("follower", "Inspect the contact surfaces through the pump drive", "What do the plunger tip and its matching drive lobe look like on inspection?");
    }
    return advice("fuelStroke", "Check how much stroke reaches the fuel pump", "What did the inspection show at the pump follower and its drive lobe?");
  }
  if (pump === "vacuum") {
    if (/\b(?:seiz\w*|jammed|oil feed|oil supply|gall(?:ed|ing)|lubrication)\b/i.test(text)) {
      return advice("lubrication", "Check oil delivery and drive damage", "Was oil delivery verified at the pump, and what condition was the drive coupling in?");
    }
    return advice("coupling", "Inspect both sides of the vacuum pump drive", "Is the camshaft coupling intact on both mating faces?");
  }
  if (/\b(?:pulley|impeller|circulation|flow)\b/i.test(text)) {
    return advice("flow", "Verify coolant delivery beyond the drive pulley", "Was movement verified only at the pulley, or was coolant circulation tested as well?");
  }
  return advice("belt", "Trace the coolant pump’s own drive", "Does this engine have a separate pump belt, and was its engagement checked?");
}
