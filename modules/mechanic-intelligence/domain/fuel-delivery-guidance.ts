import type { ConsumerGuidance } from "./consumer-guidance";
import { fuelDeliveryEvidence } from "./fuel-delivery-evidence";
import { mechanic100Sources } from "./mechanic-100-sources";

type FuelFamily = keyof typeof fuelDeliveryEvidence;

const fuelLeak = /\b(?:(?:gas(?:oline)?|petrol|diesel|fuel) (?:is )?(?:leak(?:s|ing)?|drip(?:s|ping)?|spray(?:s|ing)?|odor|smell)|(?:leak(?:s|ing)?|drip(?:s|ping)?) (?:raw )?(?:gasoline|gas|petrol|diesel|fuel)|smell(?:s|ing)? (?:strongly )?(?:of |like )?(?:raw )?(?:gasoline|gas|petrol|diesel|fuel)|(?:fuel (?:tank|rail|line|hose)|gas tank) (?:is )?(?:leak(?:s|ing)?|drip(?:s|ping)?)|(?:puddle|pool) of (?:gasoline|gas|petrol|diesel|fuel))\b/i;
const wrongFuel = /\b(?:wrong fuel(?! (?:pump|filter|injector|sensor|cap|gauge|line|rail|pressure|part)\b)|misfuel(?:ed|led|ing|ling)?|(?:gas(?:oline)?|petrol) (?:in(?:to)?|instead of) (?:my |the |a )?diesel|diesel (?:fuel )?(?:in(?:to)?|instead of) (?:my |the |a )?(?:gas(?:oline)?|petrol))\b/i;
const contamination = /\b(?:contaminated (?:fuel|gasoline|diesel)|bad (?:gasoline|gas|fuel)|water in (?:my |the )?(?:fuel|gas tank))\b/i;
const imbalance = /\b(?:uneven injector delivery|injector (?:flow|delivery) (?:imbalance|uneven)|injector balance (?:test )?(?:failed|uneven|out of range)|one injector (?:flows|delivers) less)\b/i;
const slowOrAbsent = /\b(?:slow(?:ly)? crank\w*|crank\w* (?:very )?slowly|no crank|(?:doesn't|does not|won't|will not) (?:crank|turn over)|(?:just|only) clicks?)\b/i;
const hot = /\b(?:hot restart difficulty|hard hot restart|(?:hard to|won't|will not|struggles? to|difficult to) (?:re)?start (?:when|while) (?:it's |the engine is )?(?:hot|warm)|hard (?:hot|warm) start)\b/i;
const parked = /\b(?:long crank|extended crank(?:ing)?|crank\w* (?:for )?a long time|takes (?:longer|forever|a long time) to start)\b[^.!?]{0,45}\b(?:overnight|sitting|park(?:ed|ing)?)\b/i;

function reports(text: string, pattern: RegExp) {
  return text.split(/[.!?;,\n]|\b(?:but|however)\b/i).some((clause) => {
    return Array.from(clause.matchAll(new RegExp(pattern.source, "gi"))).some((match) => {
      const before = clause.slice(0, match.index);
      const after = clause.slice(match.index + match[0].length);
      if (/\b(?:no|without|neither)\b[^,;.!?]{0,50}\b(?:or|nor)\s+(?:a |any )?$/i.test(before)) return false;
      return !/\b(?:no|never|without|ruled out|not|don't|didn't|doesn't|cannot|can't)\s+(?:(?:a|the|any|visible|raw|put|use|notice|see|have|detect|smell|think|it['’]s)\s+){0,3}$/i.test(before)
        && !/^\s+(?:(?:is|was|has been) )?(?:ruled out|fixed|repaired|gone)\b/i.test(after);
    });
  });
}

function advice(id: FuelFamily, urgency: ConsumerGuidance["urgency"], detail: string): ConsumerGuidance {
  const family = fuelDeliveryEvidence[id];
  const check = family.checks[0];
  return {
    urgency, title: family.title, detail, nextChecks: [check.action],
    sources: check.sources.map((id) => ({ label: mechanic100Sources[id].title, href: mechanic100Sources[id].href })),
  };
}

export function getFuelSafetyGuidance(message: string) {
  if (reports(message, fuelLeak)) {
    return advice("fuel-odor-or-visible-leak", "IMMEDIATE", fuelDeliveryEvidence["fuel-odor-or-visible-leak"].escalation);
  }
  if (reports(message, wrongFuel)) {
    return advice("incorrect-or-contaminated-fuel", "IMMEDIATE", fuelDeliveryEvidence["incorrect-or-contaminated-fuel"].escalation);
  }
}

export function getFuelDeliveryGuidance(message: string): ConsumerGuidance | undefined {
  if (reports(message, contamination)) {
    return advice("incorrect-or-contaminated-fuel", "UNDETERMINED", "The timing of a rough run after filling up is a clue. The fuel type on the receipt and a professional fuel-quality check can narrow the cause. If you suspect the wrong fuel went in, keep the engine off.");
  }
  if (reports(message, imbalance)) {
    return advice("uneven-injector-delivery", "UNDETERMINED", "A cylinder can misfire for several reasons. An injector balance test can show whether one cylinder receives a different amount of fuel under the same conditions.");
  }
  if (slowOrAbsent.test(message)) return undefined;
  if (reports(message, hot)) {
    return advice("hot-restart-difficulty", "UNDETERMINED", "A warm restart can fail even when the engine starts easily cold. Note how long it was parked after shutdown and whether the starter turned at its usual speed.");
  }
  if (reports(message, parked)) {
    return advice("extended-cranking-after-park", "UNDETERMINED", "The first start after parking matters. If the starter turns slowly, have the battery and starting circuit checked first. If it turns normally, pressure during that first attempt is more useful than a reading after startup.");
  }
}
