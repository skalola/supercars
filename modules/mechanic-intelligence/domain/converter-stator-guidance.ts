import { measurementRevision } from "./measurement-report";
import type { ConsumerGuidance } from "./consumer-guidance";
import { transmissionServiceEvidence as knowledge } from "./mechanical-measurement-evidence";

const converter = /\b(?:torque[- ]convert[eo]r|converter (?:stator|sprag|one-way clutch))\b/i;
const stator = /\b(?:stator|sprag|one[- ]way clutch)\b/i;
const otherComponent = /\b(?:alternator|traction motor|electric motor|winding|magneto|water pump|wheel bearing|starter motor|pulley|stator support (?:bushing|seal)|fixed stator|spragless|statorless|(?:no|without a) (?:torque converter|stator))\b/i;
const direction = /\b(?:ways|directions?|clockwise|counterclockwise|anticlockwise|holding|overrun|freewheel\w*)\b/;
const weakLaunch = /\b(?:weak|poor|sluggish|slow) (?:takeoff|launch|acceleration from (?:rest|a stop))\b|\bbogs? (?:off the line|at launch)\b/;
const normalLaunch = /\b(?:normal (?:launch|takeoff)|(?:launch|takeoff) (?:is |feels )?normal)\b/;
const weakCruise = /\b(?:drags?|loses power|overheats?) (?:at cruise|at (?:highway|higher) speeds?)\b/;

const states = {
  hold: {
    evidence: knowledge.statorHold,
    motion: /\b(?:(?:freewheels?|spins?|turns?|rotates?) (?:freely )?(?:in )?(?:both|either) (?:ways?|directions?)|(?:spins?|turns?|freewheels?) in the (?:specified )?holding direction)\b/,
    fault: /\b(?:fail(?:s|ed)? to hold|cannot hold|can't hold|always freewheels?)\b/,
    bench: "This motion indicates a failure to hold",
    symptom: "Loss of stator holding action could explain a weak launch",
    check: "Verify engine output and the actual starting gear. On a removed converter, compare both directions of stator travel with its service procedure.",
  },
  release: {
    evidence: knowledge.statorRelease,
    motion: /\b(?:(?:locks?|locked|binds?|seized) (?:up )?(?:in )?(?:both|either) (?:ways?|directions?)|(?:locks?|binds?) in the (?:specified )?(?:freewheel|overrun) direction)\b/,
    fault: /\b(?:fail(?:s|ed)? to (?:release|freewheel)|cannot freewheel|can't freewheel|stays locked|stuck locked)\b/,
    bench: "This motion indicates a failure to freewheel",
    symptom: "A stator that stays locked could explain drag near coupling",
    check: "Check converter charge and cooling, along with commanded lockup and measured slip. Confirm the stator can overrun using the applicable service procedure.",
  },
} as const;

export function converterStatorGuidance(text: string, earlier?: string): ConsumerGuidance | undefined {
  const prior = earlier?.split(/(?:^|\s)A[.)]\s+/i)[0] ?? "";
  const launch = weakLaunch.test(text);
  const cruise = normalLaunch.test(text) && weakCruise.test(text);
  const stall = /\bstall (?:speed|rpm|test)\b/.test(text);
  const related = converter.test(prior) && stator.test(prior) && !otherComponent.test(prior)
    && (direction.test(text) || launch || cruise || stall);
  if (otherComponent.test(text) || !(converter.test(text) || related)) return undefined;
  if (!(stator.test(text) || related || launch || cruise || stall)) return undefined;

  const base = knowledge.statorOperation;
  const sources = [{ label: "Sonnax converter operating principles", href: base.source.url }];
  const common = { urgency: "UNDETERMINED", sources } as const;
  if (stall) return { ...common, title: "Interpret stall speed for this engine and converter",
    detail: "Recorded stall speed depends on engine torque and converter geometry. A low value can come from weak engine output or loss of stator holding action.",
    question: "What stall-speed range and test conditions does the service information specify, and was engine output verified?" };

  // Only use a directional result given as an observation. Possible answers,
  // hypothetical findings and contradictory reports cannot establish a failure.
  const latest = measurementRevision(text)?.text ?? text;
  const observed = latest.replace(/\b(?:does not|doesn't|won't|will not|cannot|can't) (?:turn|spin|rotate) (?:in )?either direction\b/g, "locks in both directions");
  const reports = observed.match(/[^.!?;]+[.!?;]?/g)?.filter(clause =>
    !clause.endsWith("?")
    && !/\b(?:if|might|maybe|possibly|could|should|would|whether|or|either it|unsure|no|not|never|instead|didn't|doesn't|cannot confirm|can't confirm|supposed|expected)\b/.test(clause)
    && !/^\s*(?:does|did|can|is it|what)\b/.test(clause)) ?? [];
  const findings = Object.values(states).filter(state => reports.some(report => state.motion.test(report)));
  if (!findings.length && /\b(?:what (?:if|happens)|how would|what would)\b/.test(latest)) {
    const possible = Object.values(states).filter(state => state.motion.test(observed) || state.fault.test(observed));
    if (possible.length === 1) {
      const source = possible[0].evidence.source;
      return { ...common, title: "What that stator behavior would mean", detail: possible[0].evidence.relationship,
        sources: [...sources, { label: source.revision, href: source.url }] };
    }
  }
  const expectedHold = /\b(?:holds?|locks?) in the (?:specified )?holding direction\b/;
  const expectedOverrun = /\b(?:freewheels?|turns? freely|spins? freely) in the (?:specified )?(?:freewheel|overrun) direction\b/;
  if (!findings.length && reports.some(report => expectedHold.test(report)) && reports.some(report => expectedOverrun.test(report))) {
    return { ...common, title: "Both directions match the specified stator check", detail: base.relationship,
      nextChecks: ["This confirms the reported directional check. For a persistent complaint, review engine output, starting gear and converter clutch operation under the conditions where it occurs."] };
  }
  const describesMotion = direction.test(text);
  const symptomOnly = !describesMotion && !/\b(?:not|never|no|denies|without|doesn't)\b/.test(text);
  const suspected = symptomOnly && launch !== cruise && (launch ? states.hold : states.release);
  const state = findings.length === 1 ? findings[0] : suspected;
  if (state) return { ...common, title: findings.length ? state.bench : state.symptom,
    detail: state.evidence.relationship,
    nextChecks: [state.check], sources: [...sources, { label: state.evidence.source.revision, href: state.evidence.source.url }] };

  return { ...common, title: "How the torque-converter stator holds and releases",
    detail: base.relationship,
    question: /\b(?:bench|race|clockwise|counterclockwise|anticlockwise|direction|ways)\b/.test(text)
      ? "With the race held in the orientation specified by the service procedure, what happened in both directions?"
      : "Is the issue during takeoff or at steady cruise, and what has been measured?" };
}
