// In an informal note, the number and its circuit location can be known while
// the meter unit, load and physical endpoints are still unconfirmed.
export type CircuitEvidence = "units" | "load" | "paths";
export const circuitConfirmation: Record<CircuitEvidence, string> = {
  units: "the remaining numbers were in volts",
  load: "all three readings were taken under the same steady load",
  paths: "both drops span the full feed and return paths",
};

const fieldRoles = {
  source: /^(?:(?:at |across )(?:the )?batt(?:ery)?(?: posts)?|batt(?:ery)?(?: posts)?)$/,
  feed: /^(?:(?:lost )?up front|(?:lost )?on (?:the )?(?:feed|supply)(?: side)?|(?:feed|supply) (?:loss|drop))$/,
  return: /^(?:(?:lost )?on the way back|(?:lost )?on (?:the )?(?:ground|return)(?: side)?|(?:return|ground) (?:loss|drop))$/,
} as const;
type Role = keyof typeof fieldRoles;
type Value = { role: Role; raw: string; unit?: string };

export function informalCircuitReadings(statement: string): Value[] | undefined {
  const note = statement.replace(/^(?:(?:my|the) (?:tech(?:nician)?|mechanic)|we|i) (?:wrote|noted|recorded)(?:\s*:\s*| )/, "").trim();
  const unquoted = note.replace(/^(["'“‘])(.+)(["'”’])$/, "$2");
  const fields = unquoted.split(/\s*\/\s*|,\s+|\s+and\s+/);
  if (fields.length !== 3) return;
  const readings: Value[] = [];
  for (const field of fields) {
    const valueFirst = /^(\d+(?:\.\d+)?|\.\d+)\s*(mv|v|millivolts?|volts?)?\s+(.+)$/.exec(field);
    const labelFirst = !valueFirst && /^(.+?)(?:\s+|\s*[:=]\s*)(\d+(?:\.\d+)?|\.\d+)\s*(mv|v|millivolts?|volts?)?$/.exec(field);
    const sample = valueFirst ? { label: valueFirst[3], raw: valueFirst[1], unit: valueFirst[2] }
      : labelFirst ? { label: labelFirst[1], raw: labelFirst[2], unit: labelFirst[3] } : undefined;
    if (!sample) return;
    const role = (Object.keys(fieldRoles) as Role[]).find(key => fieldRoles[key].test(sample.label));
    if (!role || readings.some(reading => reading.role === role)) return;
    readings.push({ role, raw: sample.raw, unit: sample.unit });
  }
  return readings;
}

const scopePattern = "(?:the )?(last two(?: entries| readings| numbers)?|(?:both )?(?:voltage |cable )?drops|battery (?:entry|reading|value)|(?:unlabeled|unlabelled|remaining) (?:entries|readings|numbers)|all (?:three )?(?:readings|numbers))";
const unitName = "(volts?|millivolts?|mv|v)";
const uncertainUnits = new RegExp("^(?:i (?:don't|do not) know|i(?:'m| am) (?:not sure|unsure)) (?:if|whether) " + scopePattern + " (?:are|were) (?:in )?" + unitName + " or " + unitName + "$");
const specifiedUnits = new RegExp("^" + scopePattern + " (?:are|were|was|is) (?:in )?" + unitName + "$");

export function circuitUnitStatement(text: string) {
  const unknown = uncertainUnits.exec(text);
  const match = unknown ?? specifiedUnits.exec(text);
  if (!match) return;
  const scope = match[1];
  return {
    scope: scope.startsWith("last two") ? "last-two" : scope.includes("drops") ? "drops"
      : scope.startsWith("battery") ? "source" : scope.startsWith("unlabel") ? "unlabeled" : scope.startsWith("remaining") ? "remaining" : "all",
    unit: unknown ? undefined : match[2].startsWith("m") ? "mv" : "v",
  } as const;
}

type UnitStatement = NonNullable<ReturnType<typeof circuitUnitStatement>>;
export function resolveCircuitUnits(readings: Value[], statements: UnitStatement[]) {
  const units = readings.map(r => r.unit?.startsWith("m") ? "mv" : r.unit ? "v" : undefined);
  const unresolved = new Set<Role>();
  for (const { scope, unit } of statements) {
    for (const [i, { role, unit: printedUnit }] of readings.entries()) {
      if ((scope === "last-two" && i < readings.length - 2) || (scope === "drops" && role === "source")
        || (scope === "source" && role !== "source") || (scope === "unlabeled" && printedUnit)
        || (scope === "remaining" && units[i] && !unresolved.has(role))) continue;
      if (unit === undefined) unresolved.add(role);
      else {
        if (unit !== units[i] && units[i] !== undefined) return;
        units[i] = unit;
        unresolved.delete(role);
      }
    }
  }
  return { units, unresolved };
}
