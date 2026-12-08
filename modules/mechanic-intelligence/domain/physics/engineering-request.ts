import { fixedReductionSpeed } from "./fixed-reduction";
import { publishedStrategies } from "./strategy-memory";
import { indirectMeasurementGap } from "./indirect-measurement";
import { electricalDependency } from "./component-binding";
import {
  engineeringBasis,
  convertPhysicalUnit,
  toolCatalog,
} from "../engineering-tools";
import { directUnitConversion } from "../engineering-perception";
import { units } from "../engineering-units";
import { resolveQuantityRequest } from "../engineering-quantity-request";
import { resolveCircuitRequest } from "../circuit-request-result";
import { verifiedInterpretation } from "../verified-interpretation";
import { resolveBounds, displayInterval, temperatureMagnitude } from "./bounds-request";
import { networkRequest } from "./network-request";
import { describeProblem } from "./problem";
import {
  physicalRelationships,
  physicsEdition,
  authorizedRelationships,
  rearrangedRelation,
} from "./relationships";
import { planPhysicalGoal } from "./goal-planner";
import type { EngineeringAudience } from "../engineering-tools";

function measuredMeanGap(p: ReturnType<typeof describeProblem>) {
  if (!p.explicitRequest || p.unresolved.length ||
      !/\b(?:(?:measured|recorded|observed|actual|time[- ]weighted) (?:mean|average)|(?:mean|average) (?:was |is )?(?:measured|recorded|observed))\b/i.test(p.ask)) return;
  const dimension = p.active[0]?.dimension;
  if (!dimension || !p.active.every(q => q.dimension === dimension &&
      ["SPECIFICATION", "DESIGN_LIMIT", "OPERATING_LIMIT"].includes(q.role))) return;
  return {target: "measured average", returned: dimension,
    detail: "The limits describe allowed values. Their midpoint or difference cannot establish a measured average. Use observed samples from the requested interval and account for the duration each represents when calculating a time average."};
}

export type PhysicsStage = "C" | "D" | "E" | "F" | "G";
type PerObjectiveStatus<T> = T extends { status: infer S } ? Omit<T, "status"> & { status: S | "MISSING_EVIDENCE" } : never;
type EngineeringFinding = PerObjectiveStatus<NonNullable<ReturnType<typeof solveEngineeringRequest>>> & {
  outcomeHypothesis?:string;
  objectives?: {question: string; status: "CALCULATED" | "NOT_ESTABLISHED_BY_CALCULATION"; requiredEvidence?: string}[];
};
export function resolveEngineeringRequest(
  turns: readonly string[],
  audience: EngineeringAudience,
  stage: PhysicsStage = "G",
  strategies = publishedStrategies,
  registry = authorizedRelationships(),
): EngineeringFinding | undefined {
  const text = turns.join(" ");
  if (
    !text ||
    text.length > 3500 ||
    turns.length > 8 ||
    /\b(?:safe|drive home|drive it|tow|smoke|fire|pedal|diagnos\w*|symptom|fault|replace|repair|install|what failed|where should|fault code|OEM procedure|part number)\b/i.test(
      text,
    )
  )
    return;
  if (stage === "G") {
    const last = turns.at(-1) ?? "";
    // Independent questions can introduce independent experiments. Solve each
    // against its own observations so values cannot leak between components.
    const experiments = last.trim().split(/(?<=\?)\s+/);
    if (turns.length === 1 && experiments.length > 1 && experiments.length <= 4
        && experiments.every(part => part.endsWith("?") && /[.!]\s+/.test(part))) {
      const findings = experiments.map(part => solveEngineeringRequest([part], audience, stage, strategies, registry));
      const resolved = findings.flatMap(result => result ? [result] : []);
      if (resolved.length === experiments.length) {
        const incomplete = resolved.find(result => result.status !== "VALIDATED");
        const first = incomplete ?? resolved[0];
        return { ...first, title: resolved.map(result => result.title).join(" · "),
          detail: resolved.map(result => result.detail).join("\n\n"),
          calculations: resolved.flatMap(result => [...result.calculations] as EngineeringFinding["calculations"][number][]),
          objectives: resolved.map((result, index) => ({
            question: experiments[index], status: result.status === "VALIDATED" ? "CALCULATED" : "NOT_ESTABLISHED_BY_CALCULATION",
            ...(result.status === "VALIDATED" ? {} : { requiredEvidence: result.detail }),
          })) } as EngineeringFinding;
      }
    }
    // A conclusion proposed in a question is not another measurement.
    const clauses = /^([\s\S]*?\b(?:what|calculate|compute|find)\b[^?]*)[,?]\s*(?:and\s+)?does (?:that|this)(?: calculation| result)? (?:alone )?(?:prove|establish|confirm) ([^?]+)\?$/i.exec(last);
    if (clauses) {
      const primary = [...turns.slice(0, -1), clauses[1] + "?"];
      const result = solveEngineeringRequest(primary, audience, stage, strategies, registry);
      const claim = clauses[2];
      const terminal = result?.calculations.at(-1);
      const unit = terminal && "unit" in terminal ? terminal.unit : undefined;
      const thermal = unit === "W" && /\b(?:surface|temperature)\b/i.test(claim) &&
        /\b(?:temperature|degrees)\b|°[CF]/i.test(claim);
      const rotation = unit === "rpm" && /\bactual (?:input|output) shaft\b/i.test(claim);
      if (result?.status === "VALIDATED" && (thermal || rotation)) {
        const dependency = thermal ? "Measure the surface temperature under the same operating conditions."
          : "Measure the actual shaft speed at the same operating point.";
        const limitation = thermal ? "Electrical input power alone cannot establish the surface temperature."
          : "An ideal ratio predicts speed; it cannot verify the shaft actually attained it.";
        return {...result, detail:result.detail + " " + limitation + " " + dependency,
          objectives:[{question:clauses[1].split(/[.!]\s+/).at(-1) ?? clauses[1],status:"CALCULATED"},
            {question:claim,status:"NOT_ESTABLISHED_BY_CALCULATION",requiredEvidence:dependency}]};
      }
      if (result?.status === "VALIDATED") {
        // The second objective needs its own proof. A valid input calculation
        // cannot certify an arbitrary proposed downstream observation.
        const requiredEvidence = "Independent evidence for the proposed conclusion: “" + claim.trim() + "”.";
        return { ...result, outcomeHypothesis:claim, status:"MISSING_EVIDENCE", detail:result.detail +
          " The calculation does not verify the separate claim that " + claim.trim() + ".",
          objectives:[{question:clauses[1],status:"CALCULATED"},
            {question:claim,status:"NOT_ESTABLISHED_BY_CALCULATION",requiredEvidence}] };
      }
    }
  }
  return solveEngineeringRequest(turns, audience, stage, strategies, registry);
}

function solveEngineeringRequest(turns: readonly string[], audience: EngineeringAudience, stage: PhysicsStage,
  strategies: typeof publishedStrategies, registry: typeof physicalRelationships) {
  const text = turns.join(" ");
  // The existing single-observation route checks source permission and can reuse
  // a published conversion. Its before/after receipts share one numeric contract.
  const scalar = directUnitConversion(turns);
  if (scalar && units[scalar.from] === units[scalar.to]) return;
  const p = describeProblem(turns);
  const shaft = fixedReductionSpeed(p);
  if (shaft) return shaft;
  const difference = temperatureMagnitude(p);
  if (difference) return difference;
  const statisticGap = stage === "G" && measuredMeanGap(p);
  if (statisticGap) return {title: "The measured average is undetermined", detail: statisticGap.detail,
    status: "MISSING_EVIDENCE" as const, calculations: [],
    request: {target: statisticGap.target, classification: "BOUND_ONLY", inputs: p.active.map(q => q.id)}};
  const indirect = stage === "G" && indirectMeasurementGap(p);
  if (indirect) return indirect;
  const dependency = electricalDependency(turns, p.ask, p.target);
  if (dependency && p.explicitRequest && !p.unresolved.length) {
    const quantity = dependency.missing[0];
    return {
      title: `The requested ${p.target} is undetermined`,
      detail: `The reported ${quantity} belongs to a different component. Obtain the ${quantity} for the ${dependency.entity} at the same operating point, or measure the requested quantity directly.`,
      status: "MISSING_EVIDENCE" as const,
      request: {target:p.target, classification:"INAPPLICABLE", unresolvedDependency:dependency},
      calculations: [],
    };
  }
  if (
    stage !== "C" &&
    !p.observations.length &&
    p.target &&
    /\b(?:symbolically|in terms of|rearrang\w* the equation)\b/i.test(p.ask)
  ) {
    const relations = registry.filter(
      (r) =>
        p.target! in r.variables &&
        r.premise.test(text) &&
        !r.excludes?.test(text) &&
        Object.keys(r.variables)
          .filter((k) => k !== p.target)
          .every((k) => new RegExp("\\b" + k + "\\b", "i").test(text)),
    );
    if (relations.length === 1) {
      const r = relations[0],
        equation = rearrangedRelation(r, p.target)!;
      return {
        title: equation,
        detail:
          r.assumptions +
          " For an inverse calculation the denominator must be nonzero.",
        status: "VALIDATED" as const,
        request: {
          target: p.target,
          classification: "CONDITIONALLY_SOLVABLE",
          source: r.source,
          edition: r.edition,
        },
        calculations: [
          {
            op: "symbolic_rearrangement",
            args: [] as string[],
            equation,
            relationship: r.id,
          },
        ],
      };
    }
  }
  if (
    !p.asksCalculation ||
    !p.explicitRequest ||
    p.active.length > 20 ||
    (!p.observations.length && !(p.target === "resistance" && /\b(?:equivalent|net|combined|total) resistance\b/i.test(p.ask))) ||
    p.unresolved.length
  )
    return;
  // The older compound interpreter binds limits, denominators and follow-up
  // questions. Preserve its validated multi-output answers before scalar search.
  const compound =
    /\b(?:by how much|by how many|percent|headroom|margin|difference between|voltage drop|supply.side|return.side)\b/i.test(
      p.ask,
    );
  if (compound) return;
  const problem = {
    target: p.target,
    unit: p.targetUnit,
    turnCount: turns.length,
    request: p.ask,
    edition: physicsEdition,
    observations: p.observations.map((q) => ({
      id: q.id,
      source: q.source,
      role: q.role,
      dimension: q.dimension,
      value: q.value,
      unit: q.unit,
      normalized: q.normalized,
      component: q.component,
      operatingCondition: q.sample,
      supersededBy: p.revisions[q.id] ?? null,
    })),
  };
  const missing = (
    title: string,
    detail: string,
    classification = "UNDERDETERMINED",
  ) => ({
    title,
    detail,
    status: "MISSING_EVIDENCE" as const,
    request: { ...problem, classification },
    calculations: [],
  });
  if (
    p.target &&
    !p.targetUnit &&
    /\b(?:report|convert|express|record|give)\b[^?.!]*?\b(?:into|in units of)\s+[A-Za-zµ°]/i.test(
      p.ask,
    )
  )
    return missing(
      "Confirm the requested unit",
      "The destination unit could not be bound. Supply a supported unit for the requested physical dimension.",
    );
  if (
    p.target === "power" &&
    /\b(?:unsure|unclear|cannot tell|can.t tell|unknown whether)\b/i.test(
      text,
    ) &&
    /\b(?:rated|rating|protection|breaker|fuse)\b/i.test(text)
  )
    return missing(
      "Actual power is undetermined",
      "Confirm that the current is a measurement through the same load, rather than a protection or nameplate rating.",
    );
  if (p.inconsistency)
    return missing(
      "Check the interval endpoints",
      "The stated bounds are inconsistent. Confirm the limits and their order.",
      "CONTRADICTORY",
    );
  if (stage !== "C" && stage !== "D") {
    const net = networkRequest(p);
    if (net) return { ...net, request: { ...problem, ...net.request } };
    if (
      (p.intervalRequest || p.targetUnit) &&
      (!p.target || p.groups.some((g) => g.dimension === p.target))
    ) {
      if (p.groups.some((g) => g.shape !== "SCALAR")) {
        const verifiedBounds = resolveBounds(p);
        if (verifiedBounds)
          return {
            ...verifiedBounds,
            request: { ...problem, ...verifiedBounds.request },
          };
      }
      const prior = p.groups.some(
        (g) =>
          g.dimension === "interval" ||
          g.interval.openLow ||
          g.interval.openHigh,
      )
        ? undefined
        : resolveQuantityRequest(turns, audience);
      if (
        prior?.status === "VALIDATED" &&
        p.groups.every((g) => !g.interval.openLow && !g.interval.openHigh) &&
        !/\b(?:above|below|less than|greater than|strictly|at least|at most|minimum|maximum)\b/i.test(
          text,
        )
      )
        return prior;
      const result = resolveBounds(p);
      if (result)
        return { ...result, request: { ...problem, ...result.request } };
    }
  }
  if (
    !p.target ||
    !registry.some((r) => p.target! in r.variables) ||
    (p.intervalRequest && p.groups.some((g) => g.dimension === p.target))
  )
    return;
  // An identified relationship can explain its prerequisites even when its
  // physical premise is too weak to authorize a calculation.
  const incomplete = registry.find(r =>
    r.missingPremise && r.missingPremise.target === p.target && r.missingPremise.context.test(text) &&
    (!r.premise.test(text) || r.excludes?.test(text)));
  if (stage === "G" && incomplete?.missingPremise) {
    const premise = incomplete.missingPremise;
    const hasOperand = p.active.some(q => q.dimension === premise.operand &&
      (q.role === "MEASUREMENT" || q.role === "REPORTED"));
    return missing(`The requested ${premise.target} is undetermined`,
      (hasOperand ? "" : premise.operandRequest + " ") + premise.requirement);
  }
  // Electrical measurements alone do not identify the waveform or meter basis.
  if (stage === "G" && p.target === "power" && /\b(?:heating|heater|ohmic|resistive) element\b/i.test(text) &&
      !/\b(?:DC|direct current|battery|AC|alternating current|RMS|PWM|duty cycle)\b/i.test(text) &&
      ["voltage", "current"].every(d => p.groups.some(g => g.dimension === d))) {
    return missing("Confirm the electrical supply and measurement basis",
      "Is this steady DC, or are these RMS readings across and through the same purely resistive element? Average power depends on what the voltage and current readings represent.");
  }
  const hasApplicable = registry.some(
    (r) => p.target! in r.variables && r.premise.test(text),
  );
  function operatingConditionGap() {
    if (stage !== "G") return;
    const conditions = [...new Set(p.ask.toLowerCase().match(/\b(?:cold|hot|warm|cool|heated)\b/g) ?? [])];
    const condition = conditions.length === 1 ? conditions[0] : undefined;
    const relation = registry.find(r => r.id === "ohmic-branch" && p.target! in r.variables);
    if (condition && relation) {
      const inputs = Object.keys(relation.variables).filter(d => d !== p.target);
      const measurements = p.active.filter(q => ["MEASUREMENT","REPORTED"].includes(q.role));
      const matched = inputs.filter(d => measurements.some(q => q.dimension === d && q.sample.temperatureState === condition));
      const missingInputs = inputs.filter(d => !matched.includes(d));
      if (matched.length && missingInputs.length && missingInputs.every(d => measurements.some(q =>
          q.dimension === d && q.sample.temperatureState && q.sample.temperatureState !== condition))) {
        return missing(`The requested ${p.target} is undetermined`,
          `For an ohmic element, obtain ${missingInputs.join(" and ")} for the same component during the ${condition} run. A reading from the other operating condition cannot supply that input.`);
      }
    }
  }
  if (!hasApplicable) return operatingConditionGap();
  // An explicit reference to the original run already has a scoped interpreter.
  if (
    turns.length > 1 &&
    /\b(?:original|initial|first)\b/i.test(p.ask + " " + turns.at(-1))
  ) {
    const result = resolveCircuitRequest(turns, audience);
    if (result) return result;
  }
  if (
    /\b(?:AC|power factor|duty cycle|PWM)\b/i.test(text) &&
    p.target === "power"
  )
    return missing(
      "Actual real power is undetermined",
      "DC multiplication is inapplicable here. Supply the applicable waveform and real-power basis or a measured real-power value.",
      "INAPPLICABLE",
    );
  const rated = p.groups.filter(
    (g) => g.role === "RATING" || g.role === "UNKNOWN",
  );
  if (stage === "C" && !rated.length) return;
  if (stage === "C") {
    if (
      p.target === "power" &&
      !p.groups.some((g) => g.dimension === "current" && !rated.includes(g)) &&
      !p.groups.some((g) => g.dimension === "resistance" && !rated.includes(g))
    )
      return missing(
        "Actual electrical power is undetermined",
        "A protective rating cannot establish operating current. Supply actual voltage across and current through the same load at the same operating point.",
      );
    return;
  }
  if (/\b(?:ratio|revolutions per|gear ratio)\b/i.test(p.ask)) return;
  const planned = planPhysicalGoal(p, stage, strategies, registry);
  if (planned.exhausted)
    return missing(
      "A verified result could not be obtained",
      "The bounded calculation budget was exhausted.",
      "EXECUTION_FAILURE",
    );
  if (planned.conflict)
    return missing(
      "The observations imply inconsistent results",
      "Independent bindings disagree for the requested output. Confirm the readings, their units and the operating point.",
      "CONTRADICTORY",
    );
  if (planned.ambiguous)
    return missing(
      "Identify the applicable operating point",
      "Multiple observations describe different samples. Identify the component and matched operating condition.",
    );
  const solution = planned.selected;
  if (!solution) {
    const conditionGap = operatingConditionGap();
    if (conditionGap) return conditionGap;
    if (p.groups.some((g) => g.dimension === p.target) && !rated.length) return;
    const existing = resolveCircuitRequest(turns, audience);
    if (existing?.status === "MISSING_EVIDENCE" && !planned.requirements.some(route => route.chain.length > 1)) return existing;
    // Preserve independently validated legacy results (including relative units)
    // only if their terminal operation actually yields the requested dimension.
    const existingVerified = verifiedInterpretation(turns, [], audience);
    if (
      existingVerified?.calculations.length &&
      existingVerified.calculations.at(-1)?.unit === engineeringBasis[p.target]
    )
      return;
    const path = planned.requirements[0];
    const missingInputs = path?.missing ?? [];
    const measurements: Record<string,string> = {
      voltage: "voltage across the load", current: "current through the load",
      resistance: "the operating resistance of the same component",
      area: "effective piston area", pressure: "differential pressure across the piston",
    };
    const required = missingInputs.map(d => measurements[d] ?? d).join(" and ");
    const other = required && planned.requirements.find(route =>
      route.missing.length > 0 && (path?.learned || route.chain.length > 1) &&
      route.missing.some(d => !missingInputs.includes(d)));
    const alternative = other ? other.missing.map(d => measurements[d] ?? d).join(" and ") : "";
    const condition = path?.requestedTemperature ? ` under the requested ${path.requestedTemperature} condition` : " at the same operating point";
    const failure = missing(
      `The requested ${p.target} is undetermined`,
      [p.active.length ? `Reported ${p.active.map(q => q.quote).join(", ")}.` : "",
       rated.length ? "A rating or unobserved figure cannot substitute for an operating measurement." : "",
       required ? `Obtain ${required}${condition} to calculate ${p.target}.${alternative ? ` Alternatively, obtain ${alternative}${condition}.` : ""}`
         : path ? "Confirm the component identity, compatible operating conditions and validity of the supplied operands."
         : "Identify an applicable verified relationship and its independent measurements."].filter(Boolean).join(" "),
    );
    return {...failure, request:{...failure.request, unresolvedDependency:{
      kind: required ? "MISSING_MEASUREMENT" : path ? "UNRESOLVED_BINDING" : "MISSING_RELATIONSHIP",
      alternatives: planned.requirements,
    }}};

  }
  const unit = p.targetUnit ?? planned.unit;
  const value = displayInterval(solution.result, planned.unit, unit);
  const relations = solution.steps.map(
    (id) => registry.find((r) => r.id === id)!,
  );
  const assumptions = [...new Set(relations.map((r) => r.assumptions))].join(
    " ",
  );
  const receipt = {
    ...problem,
    classification: solution.conditional
      ? "CONDITIONALLY_SOLVABLE"
      : solution.result.low !== solution.result.high
        ? "SOLVABLE_WITHIN_BOUNDS"
        : "UNIQUELY_SOLVABLE",
    pathways: planned.paths.map((s) => ({
      relationships: s.steps,
      observations: s.inputs.map((q) => q.id),
    })),
    expanded: planned.visits,
    strategyShape: planned.strategyShape,
    reusedStrategy: planned.reused,
    computation: solution.operations,
    sources: relations.map((r) => ({
      id: r.id,
      version: r.version,
      source: r.source,
    })),
  };
  const title = `${solution.conditional ? "Conditional " : ""}${p.target}: ${solution.approximate ? "approximately " : ""}${value}`;
  const heat =
    p.target === "power" &&
    /\bheat\b/i.test(p.ask) &&
    /\bresistive\b/i.test(text)
      ? " In the stated resistive load the electrical input is dissipated as heat."
      : "";
  const detail = `${solution.inputs.map((q) => q.quote).join(" and ")} give ${value} using ${relations.map((r) => r.equation).join("; ")}. ${assumptions}${heat}`;
  return {
    title,
    detail,
    request: receipt,
    status: "VALIDATED" as const,
    calculations: [
      {
        op:
          relations.length === 1 &&
          toolCatalog.some(
            (t) => t.id === relations[0].tool && t.outputUnit === planned.unit,
          )
            ? relations[0].tool
            : "verified_relationship",
        ...(solution.result.low === solution.result.high
          ? {
              value: convertPhysicalUnit(
                solution.result.low,
                planned.unit,
                unit,
              ),
            }
          : {
              bounds: {
                low: convertPhysicalUnit(
                  solution.result.low,
                  planned.unit,
                  unit,
                ),
                high: convertPhysicalUnit(
                  solution.result.high,
                  planned.unit,
                  unit,
                ),
                openLow: solution.result.openLow,
                openHigh: solution.result.openHigh,
              },
            }),
        relationships: solution.steps,
        args: solution.inputs.map((q) => q.id),
        unit,
        result: value,
        text: detail,
      },
    ],
  };
}

// Check a legacy or learned pathway at the final publication boundary as well.
// Intermediate values remain available in the trace without becoming the headline.
export function incompatiblePublishedQuantity(
  turns: readonly string[],
  calculations: readonly unknown[],
) {
  if (!calculations.length || !turns.length || turns.join("").length > 3500)
    return;
  const terminal = calculations.at(-1);
  if (
    !terminal ||
    typeof terminal !== "object" ||
    !("unit" in terminal) ||
    typeof terminal.unit !== "string" ||
    !units[terminal.unit]
  )
    return;
  const p = describeProblem(turns);
  const statisticGap = measuredMeanGap(p);
  if (statisticGap) return statisticGap;
  // Provider nominations and learned calculations must meet the same
  // operand eligibility rules as the physical planner.
  if ("args" in terminal && Array.isArray(terminal.args) && "op" in terminal &&
      ["power","current","resistance","voltage"].includes(String(terminal.op))) {
    const ids = terminal.args;
    const invalid = p.observations.find(q => ids.includes(q.id) && ["RATING","UNKNOWN"].includes(q.role));
    const explicitlyRated = /\b(?:calculate|find|report|determine)\s+(?:the )?(?:maximum|nominal|rated|nameplate)\b/i.test(p.ask);
    if (invalid && !explicitlyRated)
      return {target:p.target ?? "operating result", returned:units[terminal.unit],
        detail:`The supplied ${invalid.quote} does not establish operating ${invalid.dimension}. Obtain actual ${invalid.dimension} for the same component and operating point before calculating the result.`};
  }
  if (
    !p.explicitRequest ||
    !p.target ||
    !p.asksCalculation ||
    /\b(?:why|fault|cause|diagnos\w*|which component|next test)\b/i.test(p.ask)
  )
    return;
  if (p.target === units[terminal.unit]) return;
  return {
    target: p.target,
    returned: units[terminal.unit],
    detail: `The available calculation yields ${units[terminal.unit]}, while the requested result is ${p.target}. Establish an applicable relationship and measurements for ${p.target} before reporting a value.`,
  };
}
