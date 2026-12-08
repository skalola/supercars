import { operandComponent, requestedComponent } from "./component-binding";
import { applicableStrategy, publishedStrategies, strategyShape } from "./strategy-memory";
import { compareEvidence } from "./evidence-compatibility";
import { engineeringBasis } from "../engineering-tools";
import { separateSamples } from "../measurement-sample";
import { bounds, contains, intervalOperation, type Bounds } from "./interval";
import {
  physicalRelationships,
  authorizedRelationships,
} from "./relationships";
import type {
  PhysicsProblem,
  PhysicsObservation,
} from "./problem";
type Stage = "C" | "D" | "E" | "F" | "G";
type Relation = (typeof physicalRelationships)[number];
type Path = {
  dimension: string;
  result: Bounds;
  inputs: PhysicsObservation[];
  steps: string[];
  operations: {
    relation: string;
    target: string;
    inputs: { dimension: string; sourceIds: string[]; bounds: Bounds }[];
    result: Bounds;
  }[];
  approximate: boolean;
  conditional: boolean;
};
const scalar = (x: Bounds) => x.low === x.high;
function consistent(inputs: PhysicsObservation[]) {
  for (let i = 0; i < inputs.length; i++)
    for (let j = 0; j < i; j++) {
      const a = inputs[i],
        b = inputs[j];
      if (
        separateSamples(a.sample, b.sample) ||
        (a.sample.numberedSite &&
          b.sample.numberedSite &&
          a.sample.numberedSite !== b.sample.numberedSite) ||
        (a.component && b.component && a.component !== b.component)
      )
        return false;
    }
  return true;
}
function eligible(rel: Relation, text: string) {
  if (!rel.premise.test(text) || rel.excludes?.test(text)) return false;
  if (
    rel.id === "piston-force" &&
    (!/\b(?:(?:effective|piston|working) area|(?:cm²|mm²|cm2|mm2|square (?:centi|milli)met(?:er|re)s?) piston(?! (?:rod|bore|seal|ring)\b))\b/i.test(text) ||
      !/\b(?:differential|gauge|pressure (?:difference|drop)|above the opposite side|across (?:the|its|both))\b/i.test(
        text,
      ))
  )
    return false;
  if (
    rel.id === "perpendicular-moment" &&
    !/\b(?:lever|arm|pivot|torque)\b/i.test(text)
  )
    return false;
  if (
    rel.id === "rim-velocity" &&
    !/\b(?:rim|surface|circumference|roller|wheel|pulley|sleeve)\b/i.test(text)
  )
    return false;
  return true;
}
// product(variable^exponent) = factor. All installed exponents are +1 or -1.
// Directed bounds provide the same operations for forward and inverse solutions.
function solve(rel: Relation, target: string, inputs: Pick<Path, "result" | "dimension">[]) {
  let numerator = bounds(rel.variables[target] === 1 ? (rel.factor ?? 1) : 1);
  let denominator = bounds(rel.variables[target] === 1 ? 1 : (rel.factor ?? 1));
  for (const input of inputs) {
    if (
      rel.positive?.includes(input.dimension) &&
      (input.result.low < 0 || contains(input.result, 0))
    )
      return;
    if (rel.variables[input.dimension] === rel.variables[target])
      denominator = intervalOperation("multiply", denominator, input.result)!;
    else numerator = intervalOperation("multiply", numerator, input.result)!;
  }
  let result: Bounds;
  if (inputs.every((c) => scalar(c.result))) {
    let n = rel.variables[target] === 1 ? (rel.factor ?? 1) : 1,
      d = rel.variables[target] === 1 ? 1 : (rel.factor ?? 1);
    for (const input of inputs) {
      if (rel.variables[input.dimension] === rel.variables[target])
        d *= input.result.low;
      else n *= input.result.low;
    }
    if (!d || !Number.isFinite(n / d)) return;
    const x = n / d;
    const residual = Math.abs(x * d - n);
    if (residual > 16 * Number.EPSILON * Math.max(Math.abs(n), Math.abs(x * d)))
      return;
    result = bounds(x);
  } else {
    const enclosure = intervalOperation("divide", numerator, denominator);
    if (!enclosure) return;
    result = enclosure;
  }
  if (rel.positive?.includes(target) && (result.low < 0 || contains(result, 0)))
    return;
  return result;
}
const dedupe = (items: PhysicsObservation[]) => [
  ...new Map(items.map((q) => [q.id, q])).values(),
];
export function planPhysicalGoal(p: PhysicsProblem, stage: Stage, strategies = publishedStrategies, registry = authorizedRelationships()) {
  const target = p.target!;
  const text = p.turns.join(" ");
  const candidates = registry.filter((r) => eligible(r, text));
  const temperatures = [...new Set(p.ask.toLowerCase().match(/\b(?:cold|cool|warm|hot|heated)\b/g) ?? [])];
  const requestedTemperature = temperatures.length === 1 ? temperatures[0] : undefined;
  const component = stage === "G" && requestedComponent(p.ask);
  const evidence = p.groups.map(group => {
    const decisions = group.points.map(point => {
      const binding = component ? operandComponent(point.fragment, component.kind) : undefined;
      return compareEvidence({
        dimension:group.dimension, statistic:["MEAN","MIN","MAX","TOTAL"].includes(point.statistic) ? "INSTANT" : "UNSPECIFIED",
        condition:requestedTemperature, component:component && binding?.id ? component.id : undefined,
      }, {dimension:point.dimension,role:point.role,statistic:point.statistic,
        component:binding?.id ?? point.component,condition:point.sample.temperatureState,window:point.window});
    });
    const rejected = decisions.find(d => d.outcome !== "SATISFIES" && d.outcome !== "CONDITIONAL");
    const rejection = rejected?.reason === "Different condition" ? "DIFFERENT_OPERATING_CONDITION" :
      rejected?.reason ?? (stage === "D" && !scalar(group.interval) ? "NON_SCALAR_OPERAND" : undefined);
    return { group, rejection };
  });
  const leaves = evidence.filter(item => !item.rejection).map(item => item.group);
  // Keep requirements grouped by equation. A flat union of recursive
  // failures wrongly asks for every operand of mutually alternative paths.
  const shape = strategyShape(target, leaves.map(g => g.dimension), candidates);
  const reusable = stage === "G" && evidence.every(item => !item.rejection) &&
    leaves.every(g => scalar(g.interval) && !g.approximate && ["MEASUREMENT","REPORTED"].includes(g.role))
    ? applicableStrategy(shape, candidates, strategies) : undefined;
  // Expand one unresolved operand at a time. Keeping every other operand
  // in the set prevents two mutually dependent unknowns from proving each other.
  const known = new Set(leaves.map(group => group.dimension));
  const requirements = candidates.filter(r => target in r.variables).flatMap(r => {
    const initial = Object.keys(r.variables).filter(d => d !== target);
    const routes = [{ inputs: initial, chain: [r.id], expanded: [target] }];
    const signatures = new Set([initial.slice().sort().join("|")]);
    for (const route of routes) {
      if (route.chain.length >= 3) continue;
      for (const operand of route.inputs.filter(d => !known.has(d))) {
        for (const next of candidates) {
          if (!(operand in next.variables) || route.chain.includes(next.id)) continue;
          const dependencies = Object.keys(next.variables).filter(d => d !== operand);
          if (dependencies.some(d => route.expanded.includes(d))) continue;
          const inputs = [...new Set([...route.inputs.filter(d => d !== operand), ...dependencies])];
          const signature = inputs.slice().sort().join("|");
          if (signatures.has(signature) || routes.length >= 24) continue;
          signatures.add(signature);
          routes.push({inputs, chain: [...route.chain, next.id], expanded: [...route.expanded, operand]});
        }
      }
    }
    return routes.map(({inputs, chain}) => {
      const missing = inputs.filter(d => !known.has(d));
      const bindings = evidence.filter(item => inputs.includes(item.group.dimension)).flatMap(({group,rejection}) =>
        group.points.map(point => ({
          dimension: group.dimension, observation: point.id, component: point.component,
          event: point.source.turn, source: point.source, condition: point.sample.temperatureState,
          role: point.role, statistic:point.statistic, window:point.window, rejection,
        })));
      const obligations = missing.map(dimension => ({dimension, role:"OPERATING_MEASUREMENT", condition:requestedTemperature,
        component:component ? component.id : undefined,
        rejected:bindings.filter(binding => binding.dimension === dimension && binding.rejection)}));
      const learned = stage === "G" && missing.length === 1 && chain.length > 1 &&
        evidence.every(item => !item.rejection) && shape.inputs.length === inputs.length - 1 &&
        shape.inputs.every(d => inputs.includes(d)) &&
        applicableStrategy({...shape, inputs:[...shape.inputs, missing[0]].sort()}, candidates, strategies)
          ?.verifiedMissing?.includes(missing[0]) === true;
      return { relationship: r.id, chain, inputs, missing, obligations, requestedTemperature, bindings, learned };
    });
  }).sort((a,b) => a.missing.length - b.missing.length || Number(b.learned) - Number(a.learned) || a.chain.length - b.chain.length);
  const reasons = new Set<string>();
  let visits = 0,
    steps = 0,
    exhausted = false;
  const deadline = performance.now() + 35;
  const seek = (dim: string, seen: Set<string>, depth: number): Path[] => {
    if (++visits > 96 || performance.now() > deadline) {
      exhausted = true;
      return [];
    }
    const direct = leaves
      .filter((g) => g.dimension === dim)
      .map((g) => ({
        dimension: dim,
        result: g.interval,
        inputs: g.points,
        steps: [] as string[],
        operations: [] as Path["operations"],
        approximate: g.approximate,
        conditional: g.role === "ASSUMPTION",
      }));
    if (depth >= 3 || seen.has(dim)) return direct;
    if (direct.length && depth > 0) return direct;
    const paths: Path[] = [...direct];
    const nextSeen = new Set(seen).add(dim);
    for (const rel of candidates) {
      if (reusable && !reusable.steps.some(step => step.target === dim && step.relation === rel.id)) continue;
      if (!(dim in rel.variables) || seen.has(rel.id)) continue;
      const dims = Object.keys(rel.variables).filter((k) => k !== dim);
      let combinations: Path[][] = [[]];
      for (const d of dims) {
        if (nextSeen.has(d)) {
          combinations = [];
          break;
        }
        const choices = seek(d, new Set(nextSeen).add(rel.id), depth + 1);
        if (!choices.length) {
          reasons.add(d);
          combinations = [];
          break;
        }
        combinations = combinations.flatMap((parts) =>
          choices.map((c) => [...parts, c]),
        );
        if (combinations.length > 24) {
          exhausted = true;
          return [];
        }
      }
      for (const combo of combinations) {
        if (++steps > 64 || performance.now() > deadline) {
          exhausted = true;
          return [];
        }
        const inputs = dedupe(combo.flatMap((c) => c.inputs));
        if (!consistent(inputs)) {
          reasons.add("matched component and operating condition");
          continue;
        }
        const result = solve(rel, dim, combo);
        if (!result) {
          reasons.add("valid nonzero denominator or positive physical input");
          continue;
        }
        paths.push({
          dimension: dim,
          result,
          inputs,
          steps: [...combo.flatMap((c) => c.steps), rel.id],
          operations: [
            ...combo.flatMap((c) => c.operations),
            {
              relation: rel.id,
              target: dim,
              inputs: combo.map((c) => ({
                dimension: c.dimension,
                sourceIds: c.inputs.map((q) => q.id),
                bounds: c.result,
              })),
              result,
            },
          ],
          approximate: combo.some((c) => c.approximate),
          conditional:
            combo.some((c) => c.conditional) ||
            (rel.id === "piston-force" &&
              !/\b(?:ideal|neglect|ignore|disregard|frictionless)/i.test(text)),
        });
      }
    }
    return paths;
  };
  const paths = seek(target, new Set(), 0).filter(
    (x) =>
      x.steps.length &&
      x.result.low !== -Infinity &&
      x.result.high !== Infinity,
  );
  // Independent valid routes must not imply mutually exclusive outputs. Allow
  // only numeric roundoff, never an invented engineering tolerance.
  const contradict = (a: Bounds, b: Bounds) =>
    Math.max(a.low, b.low) - Math.min(a.high, b.high) >
    32 *
      Number.EPSILON *
      Math.max(
        1,
        Math.abs(a.low),
        Math.abs(a.high),
        Math.abs(b.low),
        Math.abs(b.high),
      );
  const ambiguous = leaves.some((g) =>
    leaves.some(
      (h) =>
        h !== g &&
        h.dimension === g.dimension &&
        (!consistent([...h.points, ...g.points]) ||
          g.points[0].turn !== h.points[0].turn),
    ),
  );
  // A directly measured intermediate can hide a contradictory constraint:
  // check fully observed eligible equations sharing evidence with the answer.
  const used = new Set(paths.flatMap(path => path.inputs.map(point => point.id)));
  const violatesConstraint = () => candidates.some(relation => {
    const dimensions = Object.keys(relation.variables);
    const observations = dimensions.map(d => leaves.filter(g => g.dimension === d));
    if (observations.some(matches => matches.length !== 1)) return false;
    const groups = observations.map(([group]) => group);
    const points = groups.flatMap(group => group.points);
    if (!points.some(point => used.has(point.id)) || !consistent(points)) return false;
    const [observed, ...operands] = groups;
    const predicted = solve(relation, observed.dimension,
      operands.map(group => ({dimension: group.dimension, result: group.interval})));
    return predicted !== undefined && contradict(observed.interval, predicted);
  });
  const conflict =
    (stage === "F" || stage === "G") &&
    (violatesConstraint() || paths.some((x, i) =>
      paths.slice(0, i).some((y) => contradict(x.result, y.result)),
    ));
  const observedTarget = leaves.filter((g) => g.dimension === target);
  const inconsistentTarget =
    (stage === "F" || stage === "G") &&
    paths.some((x) =>
      observedTarget.some(
        (g) =>
          consistent([...g.points, ...x.inputs]) &&
          contradict(g.interval, x.result),
      ),
    );
  const selected = paths.sort((a, b) => a.steps.length - b.steps.length)[0];
  return {
    selected:
      exhausted || conflict || inconsistentTarget || ambiguous
        ? undefined
        : selected,
    strategyShape: shape,
    reused: Boolean(reusable && selected && !ambiguous && !conflict && !inconsistentTarget && !exhausted),
    paths,
    conflict: conflict || inconsistentTarget,
    ambiguous,
    exhausted,
    reasons: [...reasons],
    requirements,
    visits,
    steps,
    unit: engineeringBasis[target],
  };
}
