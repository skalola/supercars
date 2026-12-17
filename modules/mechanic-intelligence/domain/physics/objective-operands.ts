import { componentBindings, operandComponent, requestedComponent } from "./component-binding";
import { compareEvidence, statisticOf, type EvidenceRequirement } from "./evidence-compatibility";
import type { PhysicsProblem } from "./problem";

const electricalQuantities = new Set(["voltage", "current", "resistance", "power"]);
const measuredObjective = /\b(?:actual|measured|observed|recorded)\b/i;
const premises = /\b(?:assum\w*|hypothetical|if|given|predict\w*|estimate\w*|expected|rated|nominal)\b/i;

function measurementReference(text: string, dimension: string) {
  if (dimension === "voltage") {
    const match = /\b(?:relative to|referenced to|with respect to) (?:the )?((?:[a-z][a-z-]* ){0,4}?(?:ground|negative|return))\b/i.exec(text);
    return match?.[1].toLowerCase().replace(/\s+/g, " ");
  }
  if (dimension === "pressure") {
    const matches = text.match(/\b(?:absolute|gauge|differential)\b/gi);
    if (matches?.length === 1) return matches[0].toLowerCase();
  }
}

// Compare only the evidence actually used. A system-level relationship can
// legitimately use operands from different component families.
export function incompatibleObjectiveOperands(problem: PhysicsProblem, references: readonly unknown[], operation = "") {
  if (!problem.explicitRequest || !problem.target || !references.length) return;
  const used = problem.observations.filter(observation => references.includes(observation.id));
  const component = requestedComponent(problem.ask);
  if ((problem.target === "power" || problem.target === "resistance") && used.length === 2 &&
      used.some(observation => observation.dimension === "voltage") &&
      used.some(observation => observation.dimension === "current")) {
    const identify = (text: string) => [...new Set(componentBindings(text)
      .filter(binding => !["branch"].includes(binding.kind)).map(binding => binding.id))];
    const subjects = used.map(observation => identify(observation.fragment));
    const sentenceSubjects = identify(used[0].sentence);
    const sameSubject = subjects.every(ids => ids.length === 1) && subjects[0][0] === subjects[1][0];
    const singleLoadCapture = used[0].sentence === used[1].sentence && sentenceSubjects.length === 1 &&
      subjects.every(ids => !ids.length || ids.every(id => id === sentenceSubjects[0]));
    const distinctSubjects = subjects.every(ids => ids.length === 1) && subjects[0][0] !== subjects[1][0];
    const explicitSameLoad = used.some(observation =>
      /\b(?:across and through|across|through|under load on) (?:the )?same (?:component|load)\b/i.test(observation.sentence));
    if (distinctSubjects || (problem.target === "resistance" && !sameSubject && !singleLoadCapture && !explicitSameLoad)) {
      const detail = "Obtain the voltage across and current through the same component under the same operating condition. The selected readings do not establish that relationship.";
      return { target: problem.target, detail, issues: used.map(observation => ({
        observation: observation.id, outcome: "INCOMPARABLE", reason: "ELECTRICAL_COMPONENT_UNBOUND", detail,
      })) };
    }
  }
  const asksForActual = measuredObjective.test(problem.ask) && !premises.test(problem.ask);
  const issues = used.flatMap(observation => {
    const invalid = problem.unresolved.includes(observation.id) || Object.hasOwn(problem.revisions, observation.id);
    const isRequestedQuantity = observation.dimension === problem.target;
    // For a directed comparison only the first operand is an observation.
    // The bound must still match the axis, component, revision and test state.
    const limit = references.length === 2 && used.length === 2 && references[1] === observation.id &&
      observation.role === "OPERATING_LIMIT" && isRequestedQuantity &&
      used.some(row => row.id === references[0] && row.dimension === observation.dimension && row.role === "MEASUREMENT") &&
      ((operation === "min_limit" && observation.statistic === "MIN") ||
       (operation === "max_limit" && observation.statistic === "MAX"));
    const actual = !limit && asksForActual && (isRequestedQuantity ||
      electricalQuantities.has(problem.target!) && electricalQuantities.has(observation.dimension) && observation.dimension !== "resistance");
    const local = component && operandComponent(observation.fragment, component.kind);
    const boundComponent = local?.id;
    const requireComponent = component && (boundComponent || actual && isRequestedQuantity && local);
    const direct = used.length === 1 && isRequestedQuantity && !premises.test(problem.ask);
    const statistic = direct ? statisticOf(problem.ask) : "UNSPECIFIED";
    const expectedReference = direct ? measurementReference(problem.ask, observation.dimension) : undefined;
    const localReference = expectedReference ? measurementReference(observation.fragment, observation.dimension) : undefined;
    const requirement: EvidenceRequirement = {dimension: observation.dimension, statistic,
      component: requireComponent ? component.id : undefined,
      location: expectedReference};
    if (!invalid && !requireComponent && !actual && statistic === "UNSPECIFIED" && !requirement.location) return [];
    const prefix = observation.fragment.slice(0, observation.fragment.indexOf(observation.quote)).trimEnd();
    const modeled = /\b(?:expected|predicted|simulated|calculated|commanded) (?:value|voltage|current|pressure|power|force|speed|temperature)(?: (?:is|was|of))?$|\b(?:was |is )?(?:expected|predicted|simulated|calculated|commanded)(?: (?:at|to be))?$/i.test(prefix);
    const role = !actual ? "REPORTED" : modeled && observation.role === "REPORTED" ? "ESTIMATE" : observation.role;
    const result = compareEvidence(requirement, {
      ...observation, role,
      component: boundComponent, location: localReference, superseded: Object.hasOwn(problem.revisions, observation.id),
      conflict: problem.unresolved.includes(observation.id),
    });
    if (result.outcome === "SATISFIES") return [];
    const scope = component ? " for the " + component.id : " for the requested component";
    const reference = expectedReference ? " using " + expectedReference + " as the reference" : "";
    const statisticLabel = statistic === "INSTANT" ? "instantaneous " : statistic === "MEAN" ? "mean " :
      statistic === "MAX" ? "maximum " : statistic === "MIN" ? "minimum " : "";
    const pressureConversion = observation.dimension === "pressure" && expectedReference && localReference &&
      expectedReference !== localReference && [expectedReference, localReference].every(kind => kind === "absolute" || kind === "gauge");
    return [{
      observation: observation.id, outcome: result.outcome, reason: result.reason,
      detail: "Obtain " + statisticLabel + observation.dimension + scope + reference + ". The calculation uses " +
        observation.quote + " (" + result.reason.toLowerCase() + ")." +
        (pressureConversion ? " A conversion requires ambient pressure at the measurement site." : ""),
    }];
  });
  if (!issues.length) return;
  return {target: problem.target, detail: [...new Set(issues.map(issue => issue.detail))].join(" "), issues};
}

// A report containing only measurements of the requested dimension cannot
// supply a missing operating measurement through an independent relationship.
export function directObjectiveEvidenceGap(problem: PhysicsProblem) {
  if (!problem.explicitRequest || !problem.target || premises.test(problem.ask) ||
      !/\b(?:actual|measured|observed|recorded|instantaneous|mean|average|minimum|maximum|relative to|referenced to|absolute|gauge|differential)\b/i.test(problem.ask)) return;
  const observations = problem.active.filter(observation => !observation.sentence.endsWith("?"));
  if (observations.length !== 1 || observations[0].dimension !== problem.target) return;
  const mismatch = incompatibleObjectiveOperands(problem, [observations[0].id]);
  if (!mismatch) return;
  return {
    title: "The requested measurement is undetermined",
    detail: mismatch.detail,
    status: "MISSING_EVIDENCE" as const, calculations: [],
    request: {kind: "OBJECTIVE_EVIDENCE_GAP", target: mismatch.target, issues: mismatch.issues},
  };
}

export function describeMeasurementPrerequisite(dimension: string, relationships: readonly string[] = []) {
  const scoped: Record<string, Record<string, string>> = {
    "piston-force": {area: "effective piston area", pressure: "differential pressure across the piston"},
    "perpendicular-moment": {length: "perpendicular moment arm", force: "applied force"},
    "constant-torque-work": {angle: "angular displacement during application of torque"},
    "volume-flow": {volume: "volume transferred during the sample", time: "elapsed collection time"},
    "rim-velocity": {length: "effective diameter", rotation: "rotational speed"},
    "sensible-heat": {heatcapacity: "specific heat of the material", interval: "temperature change"},
  };
  for (const relationship of relationships) {
    const description = scoped[relationship]?.[dimension];
    if (description) return description;
  }
  const general: Record<string, string> = {
    voltage: "voltage across the load", current: "current through the load",
    resistance: "the operating resistance of the same component",
  };
  return general[dimension] ?? dimension;
}
