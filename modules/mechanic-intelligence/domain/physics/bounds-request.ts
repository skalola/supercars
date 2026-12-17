import { calculateEngineering, convertPhysicalUnit, engineeringBasis } from "../engineering-tools";
import { convertEndpoint } from "./interval-units";
import { bounds, compareBounds, intervalOperation, type Bounds } from "./interval";
import type { PhysicsProblem, QuantityGroup } from "./problem";

export function displayInterval(v: Bounds, from: string, to: string) {
  const low = convertEndpoint(v.low, from, to, false),
    high = convertEndpoint(v.high, from, to, true);
  if (low === high) return String(Number(low.toPrecision(12))) + " " + to;
  if (low === -Infinity)
    return `${v.openHigh ? "less than" : "at most"} ${high} ${to} (no finite lower bound supplied)`;
  if (high === Infinity)
    return `${v.openLow ? "greater than" : "at least"} ${low} ${to} (no finite upper bound supplied)`;
  return `${v.openLow ? "(" : "["}${low}, ${high}${v.openHigh ? ")" : "]"} ${to}`;
}
const isLimit = (g: QuantityGroup) =>
  ["OPERATING_LIMIT", "DESIGN_LIMIT", "SPECIFICATION"].includes(g.role);
export function resolveBounds(p: PhysicsProblem) {
  if (!p.intervalRequest && !p.targetUnit) return;
  const dimension =
    p.target ??
    (new Set(p.groups.map((g) => g.dimension)).size === 1
      ? p.groups[0]?.dimension
      : undefined);
  if (!dimension) return;
  const unit =
    p.targetUnit ??
    p.groups.find((g) => g.dimension === dimension)?.points[0].unit ??
    engineeringBasis[dimension];
  const groups = p.groups.filter((g) => g.dimension === dimension);
  const limits = groups.filter(isLimit),
    observed = groups.filter(
      (g) => !isLimit(g) && !["UNKNOWN", "RATING"].includes(g.role),
    );
  const req = {
    target: dimension,
    unit,
    observationIds: groups.flatMap((g) => g.points.map((q) => q.id)),
  };
  const missing = (detail: string) => ({
    title: "The bounds cannot be established",
    detail,
    status: "MISSING_EVIDENCE" as const,
    request: { ...req, classification: "UNDERDETERMINED" },
    calculations: [],
  });
  if (/\b(?:confidence|standard deviation|percentile)\b/i.test(p.ask))
    return missing(
      "Hard measurement bounds alone do not specify a probability distribution or confidence level.",
    );
  const askCheck =
    /\b(?:guarantee|certif\w*|pass|fail|within|allowed|acceptable|conform|meets?|satisf\w*|outside|inside|qualif\w*)\b/i.test(
      p.ask,
    );
  if (limits.length && askCheck) {
    if (observed.length !== 1 || limits.length !== 1)
      return missing(
        "Identify the measurement and the applicable acceptance interval for the same component and condition.",
      );
    const m = observed[0],
      l = limits[0];
    if (m.approximate && m.interval.low === m.interval.high)
      return missing(
        "Supply a measurement uncertainty before certifying the approximate reading against the limit.",
      );
    const verdict = compareBounds(m.interval, l.interval);
    const value = displayInterval(
        m.interval,
        engineeringBasis[dimension],
        unit,
      ),
      limit = displayInterval(l.interval, engineeringBasis[dimension], unit);
    let title =
      verdict === "WITHIN"
        ? "The entire measured interval meets the supplied limit"
        : verdict === "OUTSIDE"
          ? "The entire measured interval is outside the supplied limit"
          : "The measurement cannot guarantee a pass";
    // Keep the original interval verdict. A point and a single closed
    // threshold also have an unambiguous margin in the reported units.
    const minimum = l.interval.high === Infinity && !l.interval.openLow;
    const maximum = l.interval.low === -Infinity && !l.interval.openHigh;
    if (m.shape === "SCALAR" && m.interval.low === m.interval.high && (minimum || maximum)) {
      const threshold = minimum ? l.interval.low : l.interval.high;
      const point = m.interval.low;
      const gap = Number.isFinite(point - threshold) && intervalOperation(
        "subtract", bounds(Math.max(point, threshold)), bounds(Math.min(point, threshold)));
      if (gap && Number.isFinite(gap.high)) {
        const margin = displayInterval(gap, dimension === "temperature" ? "ΔK" : engineeringBasis[dimension],
          dimension === "temperature" ? "Δ" + unit : unit);
        const relation = point === threshold ? "equals" : "is " + margin + (point > threshold ? " above" : " below");
        const label = minimum ? "minimum" : "maximum";
        title = "The measurement " + relation + " the supplied " + label + ". It " +
          (verdict === "WITHIN" ? "meets" : "does not meet") + " the supplied " + label + ".";
      }
    }
    const detail = `Measured ${value}; allowed ${limit}. ${verdict === "OVERLAPS" ? "The possible values overlap the acceptance boundary. A tighter measurement is needed for a definite verdict." : "The comparison includes the supplied endpoint restrictions."}`;
    return {
      title,
      detail,
      status: "VALIDATED" as const,
      request: { ...req, classification: "SOLVABLE_WITHIN_BOUNDS", verdict },
      calculations: [
        {
          op: "interval_comparison",
          args: req.observationIds,
          unit,
          result: value,
          limit,
          text: detail,
        },
      ],
    };
  }
  if (limits.length || observed.length !== 1) return;
  const g = observed[0],
    b = g.interval;
  if (b.low === b.high && (!p.targetUnit || p.intervalRequest)) return;
  if (!p.targetUnit && !p.intervalRequest) return;
  if (/\b(?:width|how wide|midpoint|half.width)\b/i.test(p.ask)) {
    if (!Number.isFinite(b.low) || !Number.isFinite(b.high))
      return missing(
        "Both finite endpoints are required for the requested interval statistic.",
      );
    const width = b.high - b.low,
      mid = /midpoint/i.test(p.ask),
      half = /half.width/i.test(p.ask);
    const displayUnit = dimension === "temperature" && !mid ? "Δ" + unit : unit;
    const inputUnit =
      dimension === "temperature" && !mid ? "ΔK" : engineeringBasis[dimension];
    const value = convertPhysicalUnit(
      mid ? b.low / 2 + b.high / 2 : half ? width / 2 : width,
      inputUnit,
      displayUnit,
    );
    const title = `${mid ? "Midpoint" : half ? "Half-width" : "Width"}: ${Number(value.toPrecision(12))} ${displayUnit}`;
    return {
      title,
      detail: `From ${displayInterval(b, engineeringBasis[dimension], unit)}. This uses the reported endpoints.`,
      status: "VALIDATED" as const,
      request: { ...req, classification: "UNIQUELY_SOLVABLE" },
      calculations: [
        {
          op: mid ? "midpoint" : "width",
          args: req.observationIds,
          unit: displayUnit,
          value,
          text: title,
        },
      ],
    };
  }
  const nativeUnit = (q: (typeof g.points)[number]) =>
    q.dimension === "interval" && !q.unit.startsWith("Δ")
      ? "Δ" + q.unit
      : q.unit;
  const displayBounds =
    g.shape === "INTERVAL"
      ? bounds(
          convertEndpoint(
            g.points[0].value,
            nativeUnit(g.points[0]),
            unit,
            false,
            true,
          ),
          convertEndpoint(
            g.points[1].value,
            nativeUnit(g.points[1]),
            unit,
            true,
            true,
          ),
          b.openLow,
          b.openHigh,
        )
      : bounds(
          convertEndpoint(b.low, engineeringBasis[dimension], unit, false),
          convertEndpoint(b.high, engineeringBasis[dimension], unit, true),
          b.openLow,
          b.openHigh,
        );
  const title =
    (g.approximate ? "Approximately " : "") +
    displayInterval(displayBounds, unit, unit);
  const detail = `Reported ${g.points.map((q) => q.quote).join(" and ")}. ${title}. ${Number.isFinite(b.low) && Number.isFinite(b.high) ? "The reported endpoints retain their order and inclusion." : "The unreported opposite endpoint cannot be determined."}`;
  return {
    title,
    detail,
    status: "VALIDATED" as const,
    request: {
      ...req,
      classification:
        b.low === b.high ? "UNIQUELY_SOLVABLE" : "SOLVABLE_WITHIN_BOUNDS",
    },
    calculations: [
      {
        op: "convert",
        args: req.observationIds,
        unit,
        ...(b.low === b.high
          ? {
              value: convertPhysicalUnit(
                b.low,
                engineeringBasis[dimension],
                unit,
              ),
            }
          : {
              bounds: {
                low: Number.isFinite(displayBounds.low)
                  ? displayBounds.low
                  : null,
                high: Number.isFinite(displayBounds.high)
                  ? displayBounds.high
                  : null,
                openLow: b.openLow,
                openHigh: b.openHigh,
              },
            }),
        result: title,
        text: detail,
      },
    ],
  };
}

export function temperatureMagnitude(p: PhysicsProblem) {
  if (p.explicitRequest && p.target === "interval" && /\bmagnitude\b/i.test(p.ask) && !p.unresolved.length &&
    p.groups.length === 2 && p.groups.every(group => group.dimension === "temperature" && group.shape === "SCALAR" &&
      !group.approximate && ["MEASUREMENT","REPORTED"].includes(group.role))) {
    const points = p.groups.map(group => group.points[0]);
    const unit = p.targetUnit ?? (points[0].unit === points[1].unit ? "Δ" + points[0].unit : "ΔK");
    const delta = calculateEngineering("difference", points, unit);
    if (delta.ok) {
      const magnitude = Math.abs(delta.value);
      const args = points.map(point => point.id);
      return {title:`Temperature change magnitude: ${magnitude} ${unit}`,
        detail:`The magnitude is the absolute difference between ${points[0].quote} and ${points[1].quote}.`,
        status:"VALIDATED" as const, request:{target:"interval",classification:"UNIQUELY_SOLVABLE", observations:args},
        calculations:[{op:"absolute_difference",args,value:magnitude,unit,formula:"|T₁ − T₂|"}]};
    }
  }
}
