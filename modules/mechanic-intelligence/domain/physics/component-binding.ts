// Identifiers are scoped to the conversation. An unqualified noun is never
// evidence that two separately labelled units are the same physical component.
const noun = "motor|pump|lamp|fan|load|coil|resistor|heater|piston|shaft|branch|cylinder|actuator|caliper|wheel|rotor|injector|strut|damper|reservoir";
const qualifier = "left|right|front|rear|first|second|third";
const named = new RegExp("\\b(?:(" + qualifier + ")\\s+)?(" + noun +
  ")(?:\\s+(?:on (?:the )?(" + qualifier + ")|(#?\\d+|[A-Z](?![a-zA-Z]))))?\\b", "g");

export function componentBindings(text: string) {
  return [...text.matchAll(new RegExp(named.source, "gi"))].map(match => {
    const [, before, kind, after, rawLabel] = match;
    const label = rawLabel && /^(?:#?\d+|[A-Z])$/.test(rawLabel) ? rawLabel : undefined;
    return {id:[before ?? after, kind, label].filter(Boolean).join(" ").toLowerCase(),
      qualified:Boolean(before || after || label), kind: kind.toLowerCase()};
  });
}

export function requestedComponent(ask: string) {
  if (/\b(?:compar\w*|difference|change|ratio|between|combined|both|equivalent|in series|in parallel)\b/i.test(ask)) return;
  const bindings = componentBindings(ask).filter(component => component.qualified);
  const distinct = new Map(bindings.map(component => [component.id, component]));
  if (distinct.size === 1) return [...distinct.values()][0];
}

export function operandComponent(fragment: string, kind: string) {
  const candidates = componentBindings(fragment).filter(candidate => candidate.kind === kind);
  const ids = new Set(candidates.map(candidate => candidate.id));
  return candidates.length ? {
    id: ids.size === 1 && candidates.every(candidate => candidate.qualified) ? candidates[0].id : undefined,
  } : undefined;
}

export function electricalDependency(turns: readonly string[], ask: string, target: string | undefined) {
  // A valid alternate relationship (e.g. voltage and resistance for power)
  // belongs to the verified planner, even when other components are mentioned.
  const report = turns.join(" ");
  if ((target === "power" && /\b(?:resistance|ohms?)\b|Ω/i.test(report)) ||
      (target === "voltage" && /\b(?:power|watts?)\b|\d\s*W\b/i.test(report))) return;
  const inputs = target === "power" ? ["voltage", "current"] :
    target === "voltage" ? ["resistance", "current"] : undefined;
  if (!inputs || /\b(?:AC|PWM|phase|power factor|inductive|nonlinear)\b/i.test(turns.join(" "))) return;
  const targets = [...new Set(componentBindings(ask).filter(c => c.qualified).map(c => c.id))];
  if (targets.length !== 1) return;
  const entity = targets[0];
  const observations = turns.flatMap((turn, event) => turn.split(/[;!?]|\.(?!\d)|\band another\b/i).flatMap(clause => {
    if (clause.includes(ask.replace(/[?!.]$/, "")) || /\b(?:rated|rating|nominal|unknown|not measured|never measured|would|could|if)\b/i.test(clause)) return [];
    const ids = [...new Set(componentBindings(clause).filter(c => c.qualified).map(c => c.id))];
    if (ids.length !== 1) return [];
    const quantities = inputs.filter(d => ({
      voltage:/\b(?:voltage|volts?)\b|\d\s*[mMk]?V\b/,
      current:/\b(?:current|amps?|amperes?)\b|\d\s*[mk]?A\b/,
      resistance:/\b(?:resistance|ohms?)\b|Ω/,
    })[d as "voltage"|"current"|"resistance"].test(clause));
    return quantities.map(quantity => ({entity:ids[0],quantity,event,clause:clause.trim()}));
  }));
  const missing = inputs.filter(quantity => !observations.some(o => o.quantity === quantity && o.entity === entity));
  if (missing.length !== 1 || !observations.some(o => o.quantity === missing[0] && o.entity !== entity)) return;
  return {kind:"INAPPLICABLE_COMPONENT",entity,target,missing,observations};
}
