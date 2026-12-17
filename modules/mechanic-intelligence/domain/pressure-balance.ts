import type { Reading } from "./engineering-units";
import { calculateEngineering } from "./engineering-tools";
import { bindPhysicalMeasurements } from "./physical-measurement-binding";

function observedReading(clauses: readonly string[], role: string, dimension: "pressure" | "area" | "force") {
  const observed = bindPhysicalMeasurements(clauses, role, dimension).filter(reading => reading.kind === "OBSERVED");
  return observed.length === 1 ? observed[0] : undefined;
}

export function pressureBalance(turns: readonly string[]): { title: string; detail: string; nextChecks: string[] } | undefined {
  const text = turns.join(" ");
  const clauses = text.split(/(?<=[.!?;])\s+/);
  const question = clauses.pop() ?? "";
  const evidence = clauses.join(" ");
  if (turns.length > 8 || text.length > 1800 || !question.endsWith("?") ||
      !/\b(?:piston|actuator|cylinder|hydraulic)\b/i.test(text) ||
      !/\b(?:shortfall|surplus|margin|force balance|how much (?:actual |ideal |hydraulic )?force|what (?:actual |ideal |hydraulic |net )?force|(?:calculate|compute|quantify) [^.!?]{0,30}force|overcome (?:the |this |that )?(?:(?:resisting|opposing) )?(?:load|spring|resistance)|(?:enough|sufficient) [^.!?]{0,35}against (?:the |this )?(?:load|spring|resistance))\b/i.test(question) ||
      !/\b(?:load|spring|resistance|overcome|shortfall|margin)\b/i.test(question) ||
      /\b(?:safe to|how (?:do|can|should) (?:i|we) (?:apply|pressuri[sz]e|test|repair)|bypass)\b/i.test(question)) return;

  const effectiveArea = observedReading(clauses, String.raw`effective (?:piston |actuator )?area`, "area");
  const resistingLoad = observedReading(clauses, String.raw`(?:(?:actual|measured) )?(?:opposing|resisting) (?:(?:spring|mechanical) )?(?:load|force)|(?:spring|external) (?:opposing |resisting )?(?:load|force)`, "force");
  const differential = observedReading(clauses, String.raw`(?:(?:actual|measured) )?(?:differential pressure|pressure (?:difference|differential) across (?:the )?piston)`, "pressure");
  const working = observedReading(clauses, String.raw`(?:(?:actual|measured) )?(?:apply|working|drive|active|cap[- ]end|chamber|piston)[ -]pressure`, "pressure");
  const opposing = observedReading(clauses, String.raw`(?:(?:actual|measured) )?(?:return|opposing|rod[- ]end|back)[ -]pressure`, "pressure");
  const returnVented = clauses.some(clause =>
    /\b(?:return|opposing (?:face|side|chamber)) (?:is |was )?(?:open|vented) to (?:the )?atmosphere\b/i.test(clause) &&
    !/\b(?:before|formerly|only when|if|may|might|should|disputed|believed|not|never|no)\b/i.test(clause));
  const commonReference = !/\b(?:no common|not (?:a |the )?same|not (?:a )?common|different) pressure reference\b/i.test(evidence) && /\b(?:both pressures (?:are|were) (?:gauge|absolute)|same pressure reference|common pressure reference)\b/i.test(evidence);
  const workingGauge = working?.reference === "gauge";
  const incompatibleReferences = working?.reference && opposing?.reference && working.reference !== opposing.reference;
  const equalAreas = /\b(?:equal effective areas|same effective area on both (?:faces|sides))\b/i.test(evidence);
  const unmatchedEvent = /\b(?:different|separate|successive|unmatched) (?:commanded )?(?:events?|strokes?|runs?|tests?|holds?|loads?|operating points?)\b|\b(?:not|never) (?:recorded |measured )?(?:simultaneous\w*|at the same (?:time|load|operating point)|during the same (?:run|stroke|event))\b/i.test(evidence);
  const singleEvent = !unmatchedEvent && /\b(?:while (?:applying|commanded|actuated|loaded)|at (?:the )?same (?:operating point|load|time)|simultaneous(?:ly)?|during (?:the )?same (?:application|stroke|hold|event)|under (?:the )?same load)\b/i.test(evidence);

  let appliedDifferential: Reading | undefined = differential;
  if (!differential && working && opposing && (commonReference || (working.reference && working.reference === opposing.reference)) && !incompatibleReferences && equalAreas && !returnVented) {
    const difference = calculateEngineering("difference", [working, opposing], "Pa");
    if (difference.ok) appliedDifferential = difference;
  } else if (!differential && working && !opposing && workingGauge && returnVented) {
    appliedDifferential = working;
  }
  const sharedOperand = working && opposing && working.origin === opposing.origin;
  if ((differential && (working || opposing)) || sharedOperand) appliedDifferential = undefined;

  const forceResult = appliedDifferential && effectiveArea && appliedDifferential.value >= 0 &&
    calculateEngineering("hydraulic_force", [appliedDifferential, effectiveArea], "N");
  const margin = forceResult && forceResult.ok && resistingLoad && resistingLoad.value >= 0 &&
    calculateEngineering("difference", [forceResult, resistingLoad], "N");
  if (!forceResult || !forceResult.ok || !margin || !margin.ok || !singleEvent) {
    const unsupportedReference = /\b(?:absolute|vacuum|differential)\b/i.test(evidence);
    if (!appliedDifferential && !workingGauge && !unsupportedReference && working && working.value >= 0 &&
        !opposing && returnVented && effectiveArea && resistingLoad && resistingLoad.value >= 0 && singleEvent) {
      const estimate = calculateEngineering("hydraulic_force", [working, effectiveArea], "N");
      const conditionalMargin = estimate.ok && calculateEngineering("difference", [estimate, resistingLoad], "N");
      if (estimate.ok && conditionalMargin && conditionalMargin.ok) {
        return {
          title: "Estimate the piston margin if the working pressure is gauge",
          detail: `If the reported working pressure is gauge pressure relative to the vented return, ideal hydraulic force would be ${estimate.value} N, with ${describeMargin(conditionalMargin.value)} against the reported load. The pressure reference is unconfirmed, so this is a conditional estimate. It does not establish actual motion or a component fault.`,
          nextChecks: ["Confirm whether the working-chamber reading is gauge, absolute, or differential pressure before treating the margin as established."],
        };
      }
    }
    const checks: string[] = [];
    if (!appliedDifferential || appliedDifferential.value < 0) {
      checks.push("Confirm differential pressure across the piston at the loaded actuator. A remote supply reading does not establish chamber pressure. For separate chamber readings, bind the reference and effective area for each face.");
    }
    if (!effectiveArea || effectiveArea.value <= 0) checks.push("Confirm the effective piston area for the direction of force.");
    if (!resistingLoad || resistingLoad.value < 0) checks.push("Confirm the opposing load in force units at the same operating point.");
    if (!singleEvent) checks.push("Match the pressure and opposing load to the same commanded event.");
    return { title: "The piston force balance needs matched evidence", detail: "The reported data do not establish the ideal force margin against the resisting load.", nextChecks: checks };
  }

  return {
    title: "Compare ideal piston force with the opposing load",
    detail: `Differential pressure × effective piston area gives ${forceResult.value} N of ideal hydraulic force, with ${describeMargin(margin.value)} against the reported load. This excludes unmeasured friction or other resistance and does not establish actual movement or identify a failed component.`,
    nextChecks: ["Check independent travel or position evidence from the same operating point before concluding the actuator moved."],
  };
}

function describeMargin(value: number) {
  if (value < 0) return `a ${-value} N shortfall`;
  if (value > 0) return `a ${value} N surplus`;
  return "no force margin";
}
