import { normalizeWheelTireWording } from "./diagnostic-wording";
import type { ConsumerGuidance } from "./consumer-guidance";
import { createFamilyMatcher, describeFamilyGuidance } from "./family-symptom-guidance";
import { mechanic100Sources } from "./mechanic-100-sources";
import { measurementRevision } from "./measurement-report";
import { wheelTireEvidence } from "./wheel-tire-evidence";

const matchFamily = createFamilyMatcher(wheelTireEvidence);
export function matchWheelTire(message: string) {
  return matchFamily(normalizeWheelTireWording(message));
}

const tireContext = /\b(?:tires?|tyres?|tpms|tread|sidewall)\b/i;
const rapidLoss = /\b(?:blowout|(?:tire|tyre) (?:blew out|burst|went flat suddenly|suddenly went flat|is (?:completely )?flat|won't hold (?:any )?air)|(?:tire|tyre) (?:is )?(?:losing air (?:rapidly|fast)|rapidly (?:deflating|losing air)))\b/i;
const structural = /\b(?:sidewall (?:has (?:an? )?|is )?(?:bubbl(?:e|ing)|bulg(?:e|ing))|(?:bubble|bulge) (?:on|in) (?:the |my |its )?(?:(?:tire|tyre) )?sidewall|(?:tire|tyre) (?:has (?:a |an )?)?(?:bulge|bubble)|(?:exposed|visible|showing) (?:tire |tyre |steel )?(?:cords|belts)|(?:cords|steel belts) (?:are )?(?:exposed|visible|showing|sticking out)|tread (?:is )?(?:separating|peeling off))\b/i;
const negative = /\b(?:no|not|never|without|if|whether|didn't|doesn't|isn't)\b/i;

export function getTireDamageGuidance(message: string): ConsumerGuidance | undefined {
  const current = measurementRevision(message)?.text ?? message;
  if (!tireContext.test(message) && !/\bblowout\b/i.test(current)) return undefined;
  for (const clause of current.split(/[.!?;,\n]|\b(?:and|but)\b/i)) {
    if (/^\s*(?:what (?:is|causes)|how (?:do|does)|explain|define)\b/i.test(clause)) continue;
    for (const pattern of [rapidLoss, structural]) {
      const hit = pattern.exec(clause);
      if (!hit || negative.test(clause.slice(0, hit.index)) || /^\s+(?:was |is )?(?:ruled out|repaired)\b/i.test(clause.slice(hit.index + hit[0].length))) continue;
      const source = pattern === rapidLoss ? mechanic100Sources.nhtsaTireSafety : mechanic100Sources.michelinSidewall;
      return { urgency: "IMMEDIATE", title: "Stop safely and keep the damaged tire out of service",
        detail: "If moving, hold the steering wheel steady, avoid abrupt braking and pull over once you have control and can stop safely. Stay parked and arrange roadside assistance. Do not inflate a visibly damaged tire or drive on it to a shop.",
        sources: [{ label: source.title, href: source.href }] };
    }
  }
}

function flashesThenStaysOn(report: string) {
  const pattern = /\b(?:flash\w*|blink\w*)\b[^.!?;]{0,65}?\b(?:stays? (?:on|lit|solid)|(?:goes?|turns?) solid|steady|solid)\b/i;
  const match = pattern.exec(report);
  return Boolean(match && !negative.test(report.slice(0, match.index).split(/[.!?;,]|\bbut\b/i).at(-1) ?? "") && !negative.test(match[0]));
}

export function getWheelTireGuidance(message: string, followUp?: string): ConsumerGuidance | undefined {
  const revision = measurementRevision(message);
  let match = matchWheelTire(message);
  if (!match && followUp && revision && flashesThenStaysOn(revision.text)) {
    const original = matchWheelTire(message.slice(0, -followUp.length));
    if (original?.id === "tire-pressure-warning-with-normal-pressure") match = original;
  }
  if (!match) return undefined;
  if (match.id === "tire-pressure-warning-with-normal-pressure") {
    const report = revision?.text ?? followUp ?? message;
    if (flashesThenStaysOn(report)) return describeFamilyGuidance(match.family, match.family.checks[1]);
    const coldMatch = /\b(?:all (?:four|4)|each tire)\b[^.!?;]{0,70}\bmatch(?:es|ed)? (?:the |their )?(?:door )?placard\b/i;
    const lastReading = report.split(/[.!?;\n]/).filter(part => /\b(?:cold|warm|hot|placard|psi|after driving)\b/i.test(part)).at(-1) ?? "";
    if (coldMatch.test(lastReading) && /\bcold\b/i.test(lastReading) && !/\b(?:not|never|except|warm|hot|after driving|don't|didn't)\b/i.test(lastReading)) {
      return describeFamilyGuidance(match.family, match.family.checks[2]);
    }
    return { ...describeFamilyGuidance(match.family), question: followUp ? undefined : "At startup, does the tire light stay solid, or does it flash first and then stay on?" };
  }
  return describeFamilyGuidance(match.family);
}
