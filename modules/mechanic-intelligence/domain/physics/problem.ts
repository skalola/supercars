import { statisticOf } from "./evidence-compatibility";
import { componentBindings } from "./component-binding";
import { convertEndpoint } from "./interval-units";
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
  | "NOMINAL"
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
  energy: /\b(?:energy|(?:mechanical|rotational|linear|total|net) work|work (?:done|transferred)|work in (?:j|joules?)|heat transferred|joules?)\b/i,
  temperature: /\btemperature\b(?! (?:rise|increase|fall|drop|decrease|change|difference)\b)/i,
  interval:
    /\b(?:temperature (?:rise|increase|fall|drop|decrease|difference|change))\b/i,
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
  /\b(?:range|interval|bounds?|ends|endpoints|tolerance|limits?|at least|at most|minimum|maximum|uncertainty|possible values|certif\w*|compliance|pass|within|outside|acceptable)\b|±/i;
function clauses(text: string) {
  return [...text.matchAll(/(?:[^.!?;\n]|\.(?=\d))+[.!?;]?/g)].map((m) => ({
    start: m.index!,
    end: m.index! + m[0].length,
    text: m[0].trim(),
  }));
}
// Electrical ratings can be attributed before or after their numeric value.
// Use the nearest numeric boundaries so a later fuse label cannot reclassify
// an earlier load reading, even when both are written in one sentence.
const electricalLabel = "(?:nameplate|name-plate|(?:motor |relay |pump |fan |heater |device |panel )?label|datasheet|data sheet)";
const electricalQuantityNoun = "(?:current(?: draw)?|draw|voltage|power|wattage|amperage|(?:current|voltage|power) capacity|capacity|load|input|output)";
const electricalRatingField = "(?:rating|fuse size|breaker setting|(?:circuit )?protection setting)";
const ratingPrefix = new RegExp([
  // An explicit field label can precede the value directly or use a copula.
  "\\b(?:(?:rated|nameplate|name-plate) " + electricalQuantityNoun +
    "|rated (?:to (?:draw|carry|supply)|for(?: a)? " + electricalQuantityNoun + "))" +
    "(?:\\s+(?:is|was|of|at|as))?\\s*[:=]?$",
  "\\b" + electricalRatingField + "(?: (?:for|of|on) (?:[a-z0-9-]+ ){1,7})?\\s*(?:is|was|of|:|=)$",
  "\\b" + electricalLabel + "(?: on (?:[a-z0-9-]+ ){1,6})?\\s*(?:lists?|reads?|states?|says|shows?|specifies)" +
    "(?: (?:a |the |its )?(?:rated )?(?:" + electricalQuantityNoun + "|setting|rating)){0,2}(?: (?:as|of))?$",
  "\\b(?:fuse|breaker)(?: [a-z0-9-]+){0,3} (?:(?:sized|specified|selected|set) (?:for|at)|(?:set|configured) to trip at)$",
].join("|"), "i");
const ratingSuffix = new RegExp(
  "^(?:per|according to|listed on|as shown on|from) (?:the |its )?" + electricalLabel + "\\b", "i",
);

function electricalQualifier(prefix: string, suffix: string): EvidenceRole | undefined {
  const after = suffix.trimStart().replace(/^,\s*/, "");
  if (ratingPrefix.test(prefix.trimEnd()) || ratingSuffix.test(after)) return "RATING";
  if (/^(?:(?:as )?(?:actually )?measured(?: by| on| with| through| under)?\b|(?:per|from) (?:the )?(?:meter|scope|scan tool|logger)\b)/i.test(after)) {
    return "MEASUREMENT";
  }
}

function roleOf(
  turns: readonly string[],
  q: NumericObservation,
  local: string,
  near: { before: string; after: string; includesAnotherReading: boolean },
): EvidenceRole {
  const electrical = ["current", "voltage", "power", "resistance"].includes(units[q.unit]);
  const qualifier = electrical ? electricalQualifier(near.before, near.after) : undefined;
  if (qualifier === "RATING") return qualifier;
  const localPrefix = local.slice(0, local.indexOf(q.quote)).trimEnd();
  if (
    isRatedObservation(turns, q) ||
    /\b(?:rating|nameplate (?:value|figure))(?:\s+(?:for|of|on|at)\s+(?:[\w-]+\s+){1,7})?\s*(?:is|was|:|=)$/i.test(localPrefix) ||
    /^\s*(?:(?:protective|accessory|circuit|thermal|main) )*(?:breaker|fuse)\b/i.test(
      turns[q.turn].slice(q.end),
    ) ||
    ((!electrical || !near.includesAnotherReading) && /\b(?:fuse|breaker|nameplate)\b/i.test(local) &&
      /\b(?:rated|rating|marked|printed|protective|protected by)\b/i.test(
        local,
      ))
  )
    return "RATING";
  if (qualifier === "MEASUREMENT") return qualifier;
  if (
    /\b(?:manufacturer|OEM|manual)\b/i.test(local) &&
    /\b(?:specification|specifies|spec)\b/i.test(local)
  )
    return "SPECIFICATION";
  if (/\b(?:typical(?:ly)?|nominal(?:ly)?)\b/i.test(local)) return "NOMINAL";
  if (/\b(?:design limit|absolute maximum)\b/i.test(local))
    return "DESIGN_LIMIT";
  if (
    /\b(?:permissible|permitted|allowable|allowed|acceptable|required|must (?:stay|be)|acceptance|may (?:produce|range))\b/i.test(
      local,
    )
  )
    return "OPERATING_LIMIT";
  if (/\b(?:minimum|maximum)\b/i.test(local) && !/\b(?:measured|recorded|meter|logged|observed)\b/i.test(local)) return "OPERATING_LIMIT";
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
function inspect(turns: readonly string[], q: NumericObservation, adjacent: { previous?: NumericObservation; next?: NumericObservation }) {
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
  const previous = adjacent.previous?.turn === q.turn && adjacent.previous.end <= q.start && adjacent.previous.end > (entry?.start ?? 0) ? adjacent.previous : undefined;
  const next = adjacent.next?.turn === q.turn && adjacent.next.start >= q.end && adjacent.next.start < (entry?.end ?? text.length) ? adjacent.next : undefined;
  const near = {
    before: text.slice(previous?.end ?? entry?.start ?? 0, q.start).split(/[,;]|\b(?:while|whereas|but|and)\b/i).at(-1) ?? "",
    after: text.slice(q.end, next?.start ?? entry?.end),
    includesAnotherReading: Boolean(previous || next),
  };
  const role = roleOf(turns, q, fragment, near);
  const dimension = units[q.unit],
    unit = engineeringBasis[dimension],
    value = convertPhysicalUnit(q.value, q.unit, unit);
  const component = componentBindings(fragment)[0]?.id;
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
      role,
      statistic: statisticOf(fragment),
      window: fragment.match(/\b(?:over|during|for) (?:the |a )?(?:last )?\d+(?:\.\d+)? (?:seconds?|minutes?|hours?)\b/i)?.[0].toLowerCase(),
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
    role,
      statistic: statisticOf(fragment),
      window: fragment.match(/\b(?:over|during|for) (?:the |a )?(?:last )?\d+(?:\.\d+)? (?:seconds?|minutes?|hours?)\b/i)?.[0].toLowerCase(),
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
  shape: "SCALAR" | "INTERVAL" | "TOLERANCE" | "BOUND";
};
const symmetric =
  /^(?:carries an error of\s*±|(?:with (?:a |an )?(?:possible |measurement )?(?:error|uncertainty) of)|±|\+\s*\/\s*-|(?:with (?:a |an )?(?:possible |measurement )?(?:error|uncertainty) of )?plus or minus)$/i;
function grouped(turns: readonly string[], observations: PhysicsObservation[]) {
  const groups: QuantityGroup[] = [];
  for (let i = 0; i < observations.length; i++) {
    const a = observations[i],
      b = observations[i + 1];
    let shape: QuantityGroup["shape"] = "SCALAR";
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
      // A change from one reading to another is ordered in time. Its first
      // value can exceed its second without creating an empty numeric range.
      const transition = /\b(?:rose|fell|dropped|climbed|changed|increased|decreased|warmed|cooled)\s+from\s*$/i.test(turns[a.turn].slice(0, a.start));
      const between =
        bracket ||
        (!transition && /^(?:to|through|[-–—])$/i.test(connector)) ||
        (/^and$/i.test(connector) &&
          /\bbetween\s*$/i.test(turns[a.turn].slice(0, a.start)));
      if (between || symmetric.test(connector)) {
        points = [a, b];
        shape = between ? "INTERVAL" : "TOLERANCE";
        i++;
        const endpoint = (q: PhysicsObservation, up: boolean) =>
          convertEndpoint(
            q.value,
            q.dimension === "interval" && units[q.unit] === "temperature"
              ? "Δ" + q.unit
              : q.unit,
            engineeringBasis[q.dimension],
            up,
            true,
          );
        if (between)
          interval = bounds(
            endpoint(a, false),
            endpoint(b, true),
            bracket && /\(\s*$/.test(turns[a.turn].slice(0, a.start)),
            bracket && /^\s*\)/.test(turns[a.turn].slice(b.end)),
          );
        else {
          const width = convertEndpoint(
            b.value,
            a.dimension === "temperature" ? "Δ" + b.unit : b.unit,
            a.dimension === "temperature"
              ? "ΔK"
              : engineeringBasis[a.dimension],
            true,
            true,
          );
          if (width < 0)
            throw Error("A symmetric tolerance cannot have negative width.");
          interval = bounds(
            intervalOperation(
              "subtract",
              bounds(endpoint(a, false)),
              bounds(width),
            )!.low,
            intervalOperation("add", bounds(endpoint(a, true)), bounds(width))!
              .high,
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
    if (!Number.isFinite(interval.low) || !Number.isFinite(interval.high)) {
      shape = "BOUND";
      const u =
        a.dimension === "interval" && units[a.unit] === "temperature"
          ? "Δ" + a.unit
          : a.unit;
      if (Number.isFinite(interval.low))
        interval.low = convertEndpoint(
          a.value,
          u,
          engineeringBasis[a.dimension],
          false,
          true,
        );
      if (Number.isFinite(interval.high))
        interval.high = convertEndpoint(
          a.value,
          u,
          engineeringBasis[a.dimension],
          true,
          true,
        );
    }
    groups.push({
      shape,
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
  const state = engineeringObservationState(turns);
  const latest = turns.at(-1) ?? "";
  const segments = clauses(latest);
  const explicitRequests = (text: string) => clauses(text).filter(s =>
    s.text.endsWith("?") || /^(?:give|calculate|compute|find|convert|report|express|determine|record|put|enter)\b/i.test(s.text));
  let requestTurn = turns.length - 1;
  let requests = explicitRequests(latest);
  // A single corrected reading can amend the immediately preceding calculation
  // without requiring the user to restate its target or output units.
  if (!requests.length && segments.length === 1 && /^\s*(?:correction|corrected reading)\b/i.test(latest) &&
      state.active.some(q => q.turn === requestTurn && state.revisedFrom.has(q.id)) && requestTurn > 0) {
    requestTurn--;
    requests = explicitRequests(turns[requestTurn]);
  }
  const ask = requests.map(s => s.text).join(" ") || segments.at(-1)?.text || "";
  const observations = state.readings.map((q, index, rows) =>
    inspect(turns, q, { previous: rows[index - 1], next: rows[index + 1] }));
  // Resolve an explicit anaphoric reference only in a single-component context.
  // A new branch label or two plausible predecessors requires clarification.
  for (const q of observations) {
    if (
      !/\b(?:that|the same|this) (?:branch|load|component)\b/i.test(q.fragment)
    )
      continue;
    const previous = new Set(
      observations
        .filter((o) => o.turn < q.turn && o.component)
        .map((o) => o.component),
    );
    if (previous.size === 1) q.component = [...previous][0];
  }
  const active = observations.filter(
    (q) => !state.superseded.has(q.id) && !state.unresolved.has(q.id),
  );
  const desired = new Set<string>();
  for (const s of requests)
    for (const m of s.text.matchAll(unitPattern)) {
      const offset = turns[requestTurn].indexOf(s.text, s.start) + m.index!;
      if (
        observations.some(
          (q) =>
            q.turn === requestTurn && q.start <= offset && offset < q.end,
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
    /\b(?:temperature (?:rise|increase|fall|drop|decrease|change|difference)|degree change)\b/i.test(ask)
  ) {
    const scale = ask.match(/\b(Celsius|Fahrenheit|Kelvin)\b/);
    if (scale)
      targetUnit =
        scale[1] === "Kelvin" ? "ΔK" : scale[1] === "Celsius" ? "Δ°C" : "Δ°F";
  } else if (
    targetUnit &&
    units[targetUnit] === "temperature" &&
    (words.interval.test(ask) || (active.some((q) => q.dimension === "interval") &&
    !active.some((q) => q.dimension === "temperature")))
  )
    targetUnit = "Δ" + targetUnit;
  const targetClause = ask.match(
    /(?:\b(?:calculate|find|report|determine|express)\s+(?:the |its |actual )*|\bhow much\s+)([^?!;,]*?)(?:\b(?:using|given|from|with)\b|[?!;,.]|$)/i,
  )?.[1];
  const namedCalculation = ask.match(/\b([a-z]+)\s+(?:calculation|computation|estimate)\b/i)?.[1];
  const namedDimension = namedCalculation && Object.entries(words).find(([,pattern]) => pattern.test(namedCalculation))?.[0];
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
    : namedDimension ? namedDimension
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
