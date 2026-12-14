import { calculateEngineering } from "./engineering-tools";
import { canonicalUnit, type Reading } from "./engineering-units";

const pressure = String.raw`MPa|kPa|Pa|bar|psi`;
const area = String.raw`(?:mm|cm|m)(?:²|\^?2)`;
const force = String.raw`kN|N|lbf`;
const connector = String.raw`\s*(?:[:=]|(?:is|was|measured|reads?|at)\b)?\s*`;
const rated = /\b(?:rated|rating|maximum|nominal|design|specified|target|estimated|hypothetical|assumed|would|could|not measured|not recorded|unmeasured)\b/i;

/** Extract a single role-labelled quantity without borrowing a neighbouring operand. */
function reading(clauses: readonly string[], role: string, unit: string): Reading | undefined {
  const pattern = new RegExp(String.raw`\b(?:${role})${connector}([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*(${unit})(?![\w²^·/])`, "gi");
  const matches = clauses.flatMap(clause => rated.test(clause) ? [] : [...clause.matchAll(pattern)]);
  if (matches.length !== 1) return;
  const normalized = canonicalUnit(matches[0][2].replace("^", ""));
  const value = Number(matches[0][1]);
  if (normalized && Number.isFinite(value)) return { unit: normalized, value };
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

  const effectiveArea = reading(clauses, String.raw`effective (?:piston |actuator )?area`, area);
  const resistingLoad = reading(clauses, String.raw`(?:(?:actual|measured) )?(?:opposing|resisting) (?:(?:spring|mechanical) )?(?:load|force)`, force);
  const differential = reading(clauses, String.raw`(?:(?:actual|measured) )?(?:differential pressure|pressure (?:difference|differential) across (?:the )?piston)`, pressure);
  const working = reading(clauses, String.raw`(?:(?:actual|measured) )?(?:apply|working|drive|active|cap[- ]end|chamber|piston)[ -]pressure(?: \(gauge\)| \(absolute\)| gauge| absolute)?`, pressure);
  const opposing = reading(clauses, String.raw`(?:(?:actual|measured) )?(?:return|opposing|rod[- ]end|back)[ -]pressure(?: \(gauge\)| \(absolute\)| gauge| absolute)?`, pressure);
  const returnVented = clauses.some(clause =>
    /\b(?:return|opposing (?:face|side|chamber)) (?:is |was )?(?:open|vented) to (?:the )?atmosphere\b/i.test(clause) &&
    !/\b(?:before|formerly|only when|if|may|might|should|disputed|believed)\b/i.test(clause));
  const commonReference = /\b(?:both pressures (?:are|were) (?:gauge|absolute)|same pressure reference|common pressure reference)\b/i.test(evidence);
  const workingGauge = /\b(?:apply|working|drive|active|cap[- ]end|chamber|piston)[ -]pressure\s*(?:\(gauge\)|gauge|(?:is |was )?[+-]?(?:\d+(?:\.\d+)?|\.\d+)\s*(?:MPa|kPa|Pa|bar|psi) gauge)\b/i.test(evidence);
  const equalAreas = /\b(?:equal effective areas|same effective area on both (?:faces|sides))\b/i.test(evidence);
  const singleEvent = /\b(?:while (?:applying|commanded|actuated|loaded)|at (?:the )?same (?:operating point|load|time)|simultaneous(?:ly)?|during (?:the )?same (?:application|stroke|hold|event)|under (?:the )?same load)\b/i.test(evidence);

  let appliedDifferential = differential;
  if (!differential && working && opposing && commonReference && equalAreas && !returnVented) {
    const difference = calculateEngineering("difference", [working, opposing], "Pa");
    if (difference.ok) appliedDifferential = difference;
  } else if (!differential && working && !opposing && workingGauge && returnVented) {
    appliedDifferential = working;
  }
  if (differential && (working || opposing)) appliedDifferential = undefined;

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
