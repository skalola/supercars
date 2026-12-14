import type { Reading } from "./engineering-units";

const units = {
  pressure: {
    pa: ["Pa", 1], pascal: ["Pa", 1], kpa: ["kPa", 1], kilopascal: ["kPa", 1],
    mpa: ["MPa", 1], megapascal: ["MPa", 1], bar: ["bar", 1],
    hpa: ["Pa", 100], hectopascal: ["Pa", 100], mbar: ["Pa", 100], millibar: ["Pa", 100], psi: ["psi", 1],
  },
  area: {
    "mm²": ["mm²", 1], mm2: ["mm²", 1], "mm^2": ["mm²", 1], "square millimeter": ["mm²", 1], "square millimetre": ["mm²", 1],
    "cm²": ["cm²", 1], cm2: ["cm²", 1], "cm^2": ["cm²", 1], "square centimeter": ["cm²", 1], "square centimetre": ["cm²", 1],
    "m²": ["m²", 1], m2: ["m²", 1], "m^2": ["m²", 1], "square meter": ["m²", 1], "square metre": ["m²", 1],
  },
  force: { n: ["N", 1], newton: ["N", 1], kn: ["kN", 1], kilonewton: ["kN", 1], lbf: ["lbf", 1] },
  torque: { "n·m": ["N·m", 1], "n⋅m": ["N·m", 1], "n m": ["N·m", 1], "newton-meter": ["N·m", 1], "newton-metre": ["N·m", 1] },
} as const;

type Dimension = keyof typeof units;
type Reference = "gauge" | "absolute";
export type BoundPhysicalMeasurement = Reading & {
  reference?: Reference;
  kind: "OBSERVED" | "RATING" | "UNCONFIRMED";
  text: string;
  origin: string;
};

const number = String.raw`(?<![\d.,+-])([+-]?(?:\d+(?:\.\d+)?|\.\d+))`;
const reference = String.raw`(?:\s*\(?\s*(gauge|absolute)\b\)?)?`;
const intoValue = String.raw`\s*(?:(?:[:=])\s*|(?:(?:is|was|were|would be|could be)\s+)?(?:(?:measures?|measured|reads?|read|showed|recorded|logged|rated|requires?|required|took)\s+)?)(?:at\s+)?`;
const intoRole = String.raw`\s+(?:(?:was\s+)?(?:measured|recorded|read)\s+)?(?:(?:at|on|across|for|of|as)\s+)?(?:the\s+)?`;
const rating = /\b(?:rated|rating|nameplate|label|nominal|design limit|maximum|specified|target|setpoint)\b/i;
const hypothetical = /\b(?:not (?:measur\w*|record\w*|observ\w*)|unmeasured|estimated|hypothetical|assumed|would|could|expected)\b/i;

function escapeUnit(unit: string) {
  return unit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Bind a dimensioned value to a named role, with qualifiers from that claim only. */
export function bindPhysicalMeasurements(clauses: readonly string[], role: string, dimension: Dimension): BoundPhysicalMeasurement[] {
  const dictionary: Readonly<Record<string, readonly [string, number]>> = units[dimension];
  const allowedUnits = Object.keys(dictionary).sort((a, b) => b.length - a.length)
    .map(key => escapeUnit(key) + (/^[a-z-]{3,}$| /.test(key) && !/^(?:psi|lbf|kpa|mpa|hpa|mbar)$/.test(key) ? "s?" : "")).join("|");
  const compoundForceUnit = dimension === "force" ? String.raw`(?!(?:\s*[·⋅]\s*|\s+)(?:m|met(?:er|re)s?|ft|feet|foot)\b)` : "";
  const value = number + String.raw`\s*(${allowedUnits})(?![\w²^·⋅/])` + compoundForceUnit + reference;
  const roleWord = String.raw`\b(?:${role})\b`;
  const prefix = new RegExp(roleWord + reference + intoValue + value, "gid");
  const postfix = new RegExp(value + intoRole + roleWord, "gid");
  const negatedRole = new RegExp(String.raw`\b(?:no|not|never|neither)\s+(?:at |on |for )?(?:the |an? )?` + roleWord, "i");
  return clauses.flatMap((clause, clauseIndex) => {
    const parts = clause.split(/(?<=[;])\s*|\s+\b(?:and|but|while|whereas)\b\s+/i);
    return parts.flatMap((text, partIndex) => {
      const matches = [
        ...[...text.matchAll(prefix)].map(match => ({ match, valueAt: 2, roleReference: match[1] })),
        ...[...text.matchAll(postfix)].map(match => ({ match, valueAt: 1, roleReference: undefined })),
      ];
      return matches.flatMap(({ match, valueAt, roleReference }) => {
        const token = match[valueAt + 1].toLowerCase();
        const normalized = dictionary[token] ?? dictionary[token.replace(/s$/, "")];
        const amount = Number(match[valueAt]);
        const quantityStart = match.indices?.[valueAt]?.[0];
        if (quantityStart === undefined) return [];
        const leading = text.slice(0, quantityStart);
        if (/\d\s+$/.test(leading)) return [];
        if (!normalized || !Number.isFinite(amount)) return [];
        const valueReference = match[valueAt + 2]?.toLowerCase() as Reference | undefined;
        const explicitRoleReference = roleReference?.toLowerCase() as Reference | undefined;
        const referenceConflict = explicitRoleReference && valueReference && explicitRoleReference !== valueReference;
        return [{
          value: amount * normalized[1], unit: normalized[0], reference: valueReference ?? explicitRoleReference,
          kind: referenceConflict || hypothetical.test(text) || negatedRole.test(text) ? "UNCONFIRMED" : rating.test(text) ? "RATING" : "OBSERVED",
          text, origin: `${clauseIndex}:${partIndex}:${quantityStart}`,
        } satisfies BoundPhysicalMeasurement];
      });
    });
  });
}

const inactiveFlow = /\b(?:no flow|flow (?:was |had )?stopped|flow was zero|(?:pump|blower|fan) (?:was |had been )?(?:off|stopped|stationary)|before (?:flow|the pump|the fan) (?:started|began))\b/i;
const activeFlow = /\b(?:with flow|while flowing|fluid (?:was )?flowing|under steady flow|(?:pump|blower|fan) (?:was |had been )?(?:running|restarted|operating))\b/i;
const isolatedLoad = /\b(?:unloaded|off[- ]load|without (?:the )?(?:(?:operating|installed|vehicle) )?(?:load|payload|attachments?|guides?|linkage)|before (?:the )?load was applied|uncoupled from (?:its |the )?(?:load|linkage|guide))\b/i;
const installedLoad = /\b(?:under (?:the )?(?:(?:normal|installed|operating) )?load|(?:installed|operating) load (?:was )?applied|with (?:the )?(?:load|linkage|guide|attachment|payload) (?:applied|attached|engaged|in place))\b/i;
const upstreamStation = /\b(?:upstream|inlet|entry|supply side|ahead of|before (?:the )?(?:component|section))\b/i;
const downstreamStation = /\b(?:downstream|outlet|exit|return side|after (?:the )?(?:component|section))\b/i;
const measurementEvent = /\b(?:simultaneous\w*|concurrent\w*|synchroni[sz]\w*|same (?:instant|event|run|capture|operating point)|(?:single|one) (?:run|capture|acquisition)|(?:read|recorded|sampled|measured) together|time[- ]aligned)\b/i;
const operatingMatch = /\b(?:(?:same|identical|matched|common) (?:steady |stable |constant )?(?:airflow|flow(?: rate)?|operating load|load|speed)|(?:airflow|flow(?: rate)?|speed|load) (?:was |were )?(?:held |kept )?(?:fixed|steady|constant|unchanged) (?:for|across|throughout) (?:both|the two) (?:readings|measurements|samples|observations)|(?:both|the two) (?:readings|measurements|samples|observations) (?:used|shared) (?:a |the )?(?:steady |stable |fixed )?(?:airflow|flow(?: rate)?|speed|load))\b/i;
const sharedZero = /\b(?:same|shared|common)[ -](?:(?:gauge|pressure) )?(?:zero|reference|datum)|\b(?:both|the two) (?:gauges|sensors|taps) (?:were )?(?:zeroed|referenced) (?:against |to )?(?:the )?(?:same )?(?:ambient (?:air|pressure)|atmosphere|room air)\b/i;

// Link modifiers within one nominal group, never across stations,
// separate observations, or a negated/unknown measurement condition.
function sharedAxis(text:string, axis:RegExp) {
  return text.split(/[,.;]|\b(?:but|whereas|however)\b/i).some(group => {
    if (/\b(?:no|not|never|different|unmatched|unverified|missing|unknown|without|uncertain|separate|unconfirmed|noted separately|disagree\w*|unrecorded|independent)\b/i.test(group)) return false;
    const words = group.toLowerCase().split(/[\s-]+/);
    const targets = words.flatMap((word,i)=>axis.test(word)?[i]:[]);
    return targets.some(i => {
      let left=i-1;
      while (left>=0 && /^(?:gauge|pressure|static|ambient|instrument|measurement|measuring|test|operating|recording|sampling|acquisition|clock|steady|stable|documented|calibrated|verified|zero|datum|reference)$/.test(words[left])) left--;
      if (left>=0 && /^(?:same|shared|common|identical|single|one)$/.test(words[left])) return true;
      return /^(?:is |was |were |are )?(?:shared|common|identical)$/.test(words.slice(i+1).join(" "));
    });
  });
}

export function projectPhysicalContext(clauses: readonly string[]) {
  return clauses.filter(text =>
    !/\b(?:if|suppose|hypothetical|expected|should be|would be|might be)\b/i.test(text),
  ).map(text => {
    const noEvent = /\b(?:no|not|never) (?:verified |documented |recorded |at the |during the )?(?:simultaneous\w*|sync\w*|same (?:event|run)|shared (?:event|run)|recorded together)\b/i.test(text);
    const noReference = /\b(?:not|never|no|without|unverified|unknown|different|unconfirmed)\b[^,;.]{0,52}\b(?:reference|datum|zero)\b/i.test(text) || /\b(?:no|not|never) (?:verified |documented |recorded )?(?:same|common|shared)[ -](?:(?:gauge|pressure) )?(?:zero|reference|datum)\b/i.test(text);
    return {
      text,
      upstream: upstreamStation.test(text),
      downstream: downstreamStation.test(text),
      stopped: inactiveFlow.test(text),
      flowing: activeFlow.test(text),
      isolated: isolatedLoad.test(text),
      loaded: installedLoad.test(text) && !/\b(?:not|never) (?:tested |measured |recorded |operated )?under (?:the )?(?:(?:normal|installed|operating) )?load\b/i.test(text),
      matchedEvent: !noEvent && (measurementEvent.test(text) || sharedAxis(text,/^(?:event|capture|instant|timestamp|run|acquisition|snapshot|sample|pass|time)$/)),
      matchedOperatingState: operatingMatch.test(text) && !/\b(?:not|never) (?:held |kept )?(?:fixed|steady|same|matched|unchanged)\b/i.test(text),
      disputedReference: noReference,
      matchedReference: !noReference && (sharedZero.test(text) || sharedAxis(text,/^(?:datum|reference|zero)$/)),
    };
  });
}
