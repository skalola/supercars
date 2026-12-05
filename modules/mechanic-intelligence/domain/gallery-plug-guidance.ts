import { blockPlugReplacement, plugOpening } from "./block-plug-replacement";
import type { ConsumerGuidance } from "./consumer-guidance";
import { galleryPlugEvidence as evidence } from "./gallery-plug-evidence";
import { measurementQuestionStem } from "./measurement-report";

const rocker = /\brocker(?: arm)?[- ]shaft (?:end )?plugs?\b/;
const feed = /\b(?:oil[- ]feed (?:orifice|restrictor)|head (?:feed orifice|oil feed))\b/;
const subject = (text: string) => plugOpening.test(text) || rocker.test(text) || feed.test(text);
const followUp = /^(?:(?:it['’]s|it is|the fluid is|i see) )?(?:engine oil|oil|antifreeze|coolant|block pressure|head pressure|both (?:gauges|readings|at)|gen(?:eration)? 5 dd15|the (?:bore|rim|plug edge))\b/;
const repair = /\b(?:thread(?:ed|ing)?|tap(?:ping)?|convert|conversion|drill(?:ing)?|24csa-16)\b/;

function answer(key: keyof typeof evidence, title: string, question: string): ConsumerGuidance {
  const { source, relationship } = evidence[key];
  return { urgency: "UNDETERMINED", title, detail: relationship, question,
    sources: [{ label: source.publisher + " — " + source.revision, href: source.url }] };
}

export function galleryPlugGuidance(text: string, earlier?: string, observations?: readonly string[]): ConsumerGuidance | undefined {
  const replacement = blockPlugReplacement(observations ?? (earlier ? [earlier, text] : [text]));
  if (replacement) return replacement;
  const prior = measurementQuestionStem(earlier ?? "").toLowerCase();
  const continuation = !subject(text) && subject(prior) && followUp.test(text.trim())
    && !/\b(?:another|different|radiator|hose|reservoir|oil pan|drain plug|spark plug)\b/.test(text);
  if ((!subject(text) && !continuation) || /\b(?:transmission|gearbox|fuel rail|differential)\b/.test(text)) return;
  const report = continuation ? prior + ". " + text : text;
  if (rocker.test(report)) return answer("internal", "Check where the rocker shaft retains pressure",
    "Does the lubrication diagram show a plug at that shaft end, and is it present and seated?");
  const portComparison = /\b(?:block|head|lower end|upper end) (?:oil )?pressure|\bpressure at the (?:head|block)\b/.test(report);
  if (feed.test(report) || (portComparison && /\boil\b/.test(report))) {
    if (portComparison || /\b(?:pressure|gauges?|psi|kpa)\b/.test(report)) {
      const lower = /\b(?:block|lower end) (?:oil )?pressure (?:is |was |measured )?(below spec(?:ification)?|within spec(?:ification)?|in spec(?:ification)?)\b/g;
      const lowerReadings = [...report.matchAll(lower)];
      const nearZero = /\b(?:head pressure|pressure at the head) (?:is |was |reads? )?(?:near[- ]zero|near 0|zero)\b/.test(report);
      // A conditional, negated, corrected or conflicting report is a request to
      // explain the comparison. It cannot establish the verified supply state.
      if (lowerReadings.length === 1 && !/[?]|\b(?:if|maybe|not|either|correction|different|instead|or)\b/.test(report)) {
        if (lowerReadings[0][1].startsWith("below")) return answer("pressure", "Investigate the lower-end oil supply first",
          "At what oil temperature and RPM was the below-specification block reading confirmed?");
        if (nearZero) return answer("pressure", "Localize the loss between the block and the head",
          "Were both gauge readings taken at the specified ports at the same RPM and temperature?");
      }
      return answer("pressure", "Compare pressure on both sides of the head feed",
        "Which ports were measured at the same RPM and temperature, and did block pressure meet the service specification?");
    }
    return answer("orifice", "Identify the metered oil feed", "Does the diagram show this opening feeding the valve train or closing an access port?");
  }
  if (repair.test(report)) {
    const headRepair = /\bgen(?:eration)?[- ]5 dd15\b/.test(report) && /\b(?:coolant|water[- ]jacket)\b/.test(report)
      && /\bexhaust\b/.test(report) && /\bhead\b/.test(report) && !/\b(?:block|oil|other|different)\b/.test(report);
    return headRepair ? answer("headRepair", "Match the water-jacket plug to the head repair", "Is this one of the six specified 24 mm plugs?")
      : answer("conversion", "Verify the repair for this plug location", "Which engine, casting and fluid passage does this plug belong to?");
  }
  const coolant = /\b(?:coolant|antifreeze|water[- ]jacket)\b/.test(text);
  if (coolant && !/\b(?:oil|above|elsewhere)\b/.test(text)) return answer("seat", "Check the coolant seal at the plug bore",
    "Where does fresh coolant first appear after the area is cleaned and the cooling circuit is checked under its specified conditions?");
  return answer("origin", "Trace the fluid to its first wet point", "Is it engine oil or coolant, and does it appear first at the plug rim or run down from above?");
}
