import {
  engineeringObservationState,
  isRatedObservation,
  type NumericObservation,
} from "../engineering-perception";
import { convertPhysicalUnit, engineeringBasis } from "../engineering-tools";
import { canonicalUnit, measurementUnits, units } from "../engineering-units";
import { measurementSample } from "../measurement-sample";
import { bounds, intervalOperation, type Bounds } from "./interval";

export type EvidenceRole =
  | "MEASUREMENT"
  | "SPECIFICATION"
  | "RATING"
  | "DESIGN_LIMIT"
  | "OPERATING_LIMIT"
  | "ESTIMATE"
  | "ASSUMPTION"
  | "DERIVED"
  | "UNKNOWN"
  | "REPORTED";
const words: Record<string, RegExp> = {
  power: /\b(?:power|wattage|watts?|kilowatts?)\b/i,
  voltage: /\b(?:voltage|potential difference|volts?)\b/i,
  current: /\b(?:current|amperage|amperes?|amps?)\b/i,
  resistance: /\b(?:resistance|ohms?)\b/i,
  pressure: /\bpressure\b/i,
  force: /\b(?:force|newtons?)\b/i,
  area: /\barea\b/i,
  torque: /\btorque\b/i,
  speed: /\b(?:linear speed|surface speed|rim speed|how fast|velocity)\b/i,
  rotation: /\b(?:rotational speed|rpm)\b/i,
  flow: /\b(?:flow rate|volumetric flow)\b/i,
  volume: /\bvolume\b/i,
  energy: /\b(?:energy|heat transferred|joules?)\b/i,
  temperature: /\btemperature\b/i,
  interval:
    /\b(?:temperature rise|temperature difference|temperature change)\b/i,
  time: /\b(?:duration|elapsed time)\b/i,
};
const unitPattern = new RegExp(
  "(?<![\\w/])(" +
    measurementUnits
      .map((u) => u.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("|") +
    ")(?![\\w²³/])",
  "gu",
);
const requestVerb =
  /\b(?:what|how|which|can|could|does|is|are|give|calculate|compute|find|determine|convert|report|express|estimate|record|work out|enter|put)\b/i;
const rangeWords =
  /\b(?:range|interval|bounds?|ends|endpoints|tolerance|limits?|at least|at most|minimum|maximum|uncertainty|possible values|pass|within|outside|acceptable)\b|±/i;
function clauses(text: string) {
  return [...text.matchAll(/(?:[^.!?;\n]|\.(?=\d))+[.!?;]?/g)].map((m) => ({
    start: m.index!,
    end: m.index! + m[0].length,
    text: m[0].trim(),
  }));
}
function roleOf(
  turns: readonly string[],
  q: NumericObservation,
  local: string,
): EvidenceRole {
  if (
    isRatedObservation(turns, q) ||
    /^\s*(?:(?:protective|accessory|circuit|thermal|main) )*(?:breaker|fuse)\b/i.test(
      turns[q.turn].slice(q.end),
    ) ||
    (/\b(?:fuse|breaker|nameplate)\b/i.test(local) &&
      /\b(?:rated|rating|marked|printed|protective|protected by)\b/i.test(
        local,
      ))
  )
    return "RATING";
  if (
    /\b(?:manufacturer|OEM|manual)\b/i.test(local) &&
    /\b(?:specification|specifies|spec)\b/i.test(local)
  )
    return "SPECIFICATION";
  if (/\b(?:design limit|absolute maximum)\b/i.test(local))
    return "DESIGN_LIMIT";
  if (
    /\b(?:permitted|allowable|allowed|acceptable|required|minimum|maximum|must (?:stay|be)|acceptance|may (?:produce|range))\b/i.test(
      local,
    )
  )
    return "OPERATING_LIMIT";
  if (/\b(?:assume|assumed|suppose|hypothetical)\b/i.test(local))
    return "ASSUMPTION";
  if (/\b(?:about|approx\w*|roughly|estimate\w*|around)\b/i.test(local))
    return "ESTIMATE";
  if (
    /\b(?:unknown|not measured|not recorded|no actual measurement)\b/i.test(
      local,
    )
  )
    return "UNKNOWN";
  return /\b(?:measured|meter|reading|reads?|recorded|captured|logged|indicated|draws|observed|showed)\b/i.test(
    local,
  )
    ? "MEASUREMENT"
    : "REPORTED";
}
function inspect(turns: readonly string[], q: NumericObservation) {
  const text = turns[q.turn],
    parts = clauses(text);
  const entry = parts.find((p) => q.start >= p.start && q.end <= p.end);
  const sentence = entry?.text ?? text;
  // Limit role attribution to the noun phrase around this number where possible.
  const before =
    text
      .slice(entry?.start ?? 0, q.start)
      .split(/[,;]|\b(?:while|whereas|but|and)\b/i)
      .at(-1) ?? "";
  const after = text
    .slice(q.end, entry?.end)
    .split(/[,;]|\b(?:while|whereas|but|and)\b/i)[0];
  const fragment = before + q.quote + after;
  const dimension = units[q.unit],
    unit = engineeringBasis[dimension],
    value = convertPhysicalUnit(q.value, q.unit, unit);
  const component = fragment
    .match(
      /\b(?:motor|pump|lamp|fan|load|coil|resistor|heater|piston|shaft|branch|cylinder)(?:\s+(?:[A-Z]\b|\d+\b))?/i,
    )?.[0]
    ?.trim()
    .toLowerCase();
  const sample = measurementSample(turns, q);
  const delta =
    dimension === "temperature" &&
    /\b(?:rise|change|increase|decrease|warmed by|cooled by|temperature difference)\b/i.test(
      fragment,
    );
  if (delta)
    return {
      ...q,
      dimension: "interval",
      normalized: {
        value: convertPhysicalUnit(q.value, "Δ" + q.unit, "ΔK"),
        unit: "ΔK",
      },
      role: roleOf(turns, q, fragment),
      component: component ?? null,
      sample,
      source: {
        kind: "USER_REPORT" as const,
        turn: q.turn,
        start: q.start,
        end: q.end,
      },
      sentence,
      fragment,
    };
  return {
    ...q,
    dimension,
    normalized: { value, unit },
    role: roleOf(turns, q, fragment),
    component: component ?? null,
    sample,
    source: {
      kind: "USER_REPORT" as const,
      turn: q.turn,
      start: q.start,
      end: q.end,
    },
    sentence,
    fragment,
  };
}
export type PhysicsObservation = ReturnType<typeof inspect>;
export type QuantityGroup = {
  dimension: string;
  interval: Bounds;
  points: PhysicsObservation[];
  role: EvidenceRole;
  approximate: boolean;
};
const symmetric =
  /^(?:(?:with (?:a |an )?(?:possible |measurement )?(?:error|uncertainty) of)|±|\+\s*\/\s*-|(?:with (?:a |an )?(?:possible |measurement )?(?:error|uncertainty) of )?plus or minus)$/i;
function grouped(turns: readonly string[], observations: PhysicsObservation[]) {
  const groups: QuantityGroup[] = [];
  for (let i = 0; i < observations.length; i++) {
    const a = observations[i],
      b = observations[i + 1];
    let interval = bounds(a.normalized.value),
      points = [a];
    if (
      b &&
      a.dimension === b.dimension &&
      a.turn === b.turn &&
      a.sentence === b.sentence
    ) {
      const connector = turns[a.turn].slice(a.end, b.start).trim();
      const bracket =
        connector === "," &&
        /[[(]\s*$/.test(turns[a.turn].slice(0, a.start)) &&
        /^\s*[)\]]/.test(turns[a.turn].slice(b.end));
      const between =
        bracket ||
        /^(?:to|through|[-–—])$/i.test(connector) ||
        (/^and$/i.test(connector) &&
          /\bbetween\s*$/i.test(turns[a.turn].slice(0, a.start)));
      if (between || symmetric.test(connector)) {
        points = [a, b];
        i++;
        if (between)
          interval = bounds(
            a.normalized.value,
            b.normalized.value,
            bracket && /\(\s*$/.test(turns[a.turn].slice(0, a.start)),
            bracket && /^\s*\)/.test(turns[a.turn].slice(b.end)),
          );
        else {
          const width =
            a.dimension === "temperature"
              ? convertPhysicalUnit(b.value, "Δ" + b.unit, "ΔK")
              : b.normalized.value;
          if (width < 0)
            throw Error("A symmetric tolerance cannot have negative width.");
          interval = bounds(
            intervalOperation("subtract", interval, bounds(width))!.low,
            intervalOperation("add", interval, bounds(width))!.high,
          );
        }
      }
    }
    const prefix =
      turns[a.turn]
        .slice(0, a.start)
        .split(/[.!?;,](?!\d)/)
        .at(-1) ?? "";
    if (points.length === 1) {
      if (
        /(?:\bat (?:most)|\bno more than|\bmaximum(?: of| is)?|≤|<=)\s*$/i.test(
          prefix,
        )
      )
        interval = bounds(-Infinity, interval.high);
      else if (/(?:\bless than|\bbelow|<)\s*$/i.test(prefix))
        interval = bounds(-Infinity, interval.high, true, true);
      else if (
        /(?:\bat least|\bno less than|\bminimum(?: of| is)?|≥|>=)\s*$/i.test(
          prefix,
        )
      )
        interval = bounds(interval.low, Infinity);
      else if (/(?:\bgreater than|\babove|>)\s*$/i.test(prefix))
        interval = bounds(interval.low, Infinity, true, true);
    }
    if (
      points.length === 1 &&
      (a.role === "OPERATING_LIMIT" || a.role === "DESIGN_LIMIT")
    ) {
      if (/\bminimum\b/i.test(prefix))
        interval = bounds(a.normalized.value, Infinity);
      if (/\bmaximum\b/i.test(prefix))
        interval = bounds(-Infinity, a.normalized.value);
    }
    groups.push({
      dimension: a.dimension,
      interval,
      points,
      role: a.role,
      approximate: a.role === "ESTIMATE",
    });
  }
  return groups;
}
export function describeProblem(turns: readonly string[]) {
  const latest = turns.at(-1) ?? "",
    segments = clauses(latest);
  const requests = segments.filter(
    (s) =>
      s.text.endsWith("?") ||
      /^(?:give|calculate|compute|find|convert|report|express|determine|record|put|enter)\b/i.test(
        s.text,
      ),
  );
  const ask =
    requests.map((s) => s.text).join(" ") || segments.at(-1)?.text || "";
  const state = engineeringObservationState(turns);
  const observations = state.readings.map((q) => inspect(turns, q));
  const active = observations.filter(
    (q) => !state.superseded.has(q.id) && !state.unresolved.has(q.id),
  );
  const desired = new Set<string>();
  for (const s of requests)
    for (const m of s.text.matchAll(unitPattern)) {
      const offset = latest.indexOf(s.text, s.start) + m.index!;
      if (
        observations.some(
          (q) =>
            q.turn === turns.length - 1 && q.start <= offset && offset < q.end,
        )
      )
        continue;
      if (!/\b(?:in|into|as|using|to|of)\s*$/i.test(s.text.slice(0, m.index)))
        continue;
      const u = canonicalUnit(m[1]);
      if (u && m[1] !== "in") desired.add(u);
    }
  let targetUnit = desired.size === 1 ? [...desired][0] : undefined;
  if (
    !targetUnit &&
    /\b(?:temperature (?:rise|change|difference)|degree change)\b/i.test(ask)
  ) {
    const scale = ask.match(/\b(Celsius|Fahrenheit|Kelvin)\b/);
    if (scale)
      targetUnit =
        scale[1] === "Kelvin" ? "ΔK" : scale[1] === "Celsius" ? "Δ°C" : "Δ°F";
  } else if (
    targetUnit &&
    units[targetUnit] === "temperature" &&
    active.some((q) => q.dimension === "interval") &&
    !active.some((q) => q.dimension === "temperature")
  )
    targetUnit = "Δ" + targetUnit;
  const targetClause = ask.match(
    /(?:\b(?:calculate|find|report|determine|express)\s+(?:the |its |actual )*|\bhow much\s+)([^?!;,]*?)(?:\b(?:using|given|from|with)\b|[?!;,.]|$)/i,
  )?.[1];
  const requestedNames = Object.entries(words)
    .filter(([, re]) => targetClause && re.test(targetClause))
    .map(([k]) => k);
  const names = Object.entries(words)
    .filter(([, re]) => re.test(ask))
    .map(([k]) => k);
  // An explicit result unit determines dimension. Otherwise accept only an
  // unambiguous target; other nouns in the question can refer to input values.
  const target = targetUnit
    ? units[targetUnit]
    : requestedNames.length === 1
      ? requestedNames[0]
      : names.length === 1
        ? names[0]
        : undefined;
  let groups: QuantityGroup[] = [];
  let inconsistency: string | undefined;
  try {
    groups = grouped(turns, active);
  } catch (err) {
    inconsistency = String(err);
  }
  return {
    turns,
    ask,
    target,
    targetUnit,
    groups,
    observations,
    active,
    inconsistency,
    unresolved: [...state.unresolved],
    revisions: Object.fromEntries(state.superseded),
    intervalRequest: rangeWords.test(ask),
    asksCalculation: requestVerb.test(ask),
    explicitRequest: requests.length > 0,
  };
}
export type PhysicsProblem = ReturnType<typeof describeProblem>;
