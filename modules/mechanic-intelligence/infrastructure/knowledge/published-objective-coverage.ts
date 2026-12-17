import civilian from "@/data/mechanic-manuals/civilian-principles-v1.json";
import workshop from "@/data/mechanic-manuals/workshop-relationships-v1.json";

type ObjectiveFacet = readonly [result: string, wording: RegExp];
type CoverageRule = {
  component: RegExp;
  identity?: RegExp;
  excluded?: RegExp;
  facets: readonly ObjectiveFacet[];
};

// Aliases identify requested results. The cited answer always comes from the
// unchanged approved edition. Each facet is narrower than its source statement.
const coverage: Record<string, CoverageRule> = {
  "coolant-thermostat": {
    component: /\bthermostat\b/i,
    excluded: /\b(?:oil cooler|fan switch)\b/i,
    facets: [
      ["coolant-flow-regulation", /\b(?:function|purpose|role) of (?:an? |the )?thermostat\b|\b(?:regulat|control|var|meter|modulat|chang)\w*\b.*\b(?:coolant|flow|circulation|radiator)\b|\b(?:coolant|radiator)\b.*\b(?:flow|circulation)\b/i],
      ["engine-temperature-regulation", /\b(?:regulat|control|maintain)\w*\b.*\b(?:engine temperature|engine heat)\b/i],
    ],
  },
  evaporator: {
    component: /\b(?:evaporator|cabin cooling coil)\b/i,
    excluded: /\b(?:condenser|outside air|reheat)\b/i,
    facets: [
      ["heat-exchanger-identity", /\b(?:what|which)\s+(?:cabin |air-conditioning )?(?:heat exchanger|coil|component|device)\b|\bwhat (?:is|are) (?:an? |the )?(?:evaporator|cabin cooling coil)\b/i],
      ["cabin-air-heat-transfer", /\b(?:function|purpose|role) of (?:an? |the )?evaporator\b|\b(?:absorb|take|remove|draw|transfer)\w*\b.*\bheat\b|\b(?:cool|chill)\w*\b.*\b(?:air|airstream|cabin|compartment)\b/i],
      ["moisture-condensation", /\b(?:condens\w*|dehumidif\w*|remove\w* (?:the )?(?:moisture|humidity)|(?:where|how).*(?:water|moisture|liquid|fluid).*(?:come from|originat\w*|form\w*)|(?:water|moisture|liquid|fluid).*(?:come from|originat\w*|form\w*))\b/i],
    ],
  },
  "refrigerant-compressor": {
    component: /\b(?:air conditioner|air-conditioning|refrigerant|vapor|vapour|a\/c)\b.*\bcompressor\b|\bcompressor\b.*\b(?:refrigerant|vapor|vapour|suction)\b/i,
    facets: [
      ["refrigerant-pressure-rise", /\b(?:function|purpose|role) of (?:an? |the )?(?:refrigerant |air.conditioning )?compressor\b|\b(?:raise|increas|boost|chang|affect|elevat)\w*\b.*\bpressure\b|\bwhat happens to\b.*\bpressure\b/i],
      ["refrigerant-vapor-inlet", /\b(?:where|what)\b.*\b(?:suction|inlet|receiv|draw|comes? from)\w*\b/i],
    ],
  },
  "wheel-camber": {
    component: /\b(?:camber|wheel tops?)\b/i,
    identity: /^(?:what|which) (?:(?:wheel|alignment) )?angle (?:is (?:this|that)|does (?:this|that) (?:describe|represent|indicate)|(?:is|would be) (?:described|shown|illustrated))$/i,
    excluded: /\b(?:toe|caster|negative|inward)\b/i,
    facets: [
      ["wheel-angle-from-vertical", /\b(?:camber|tilt|angle)\b.*\b(?:vertical|front view|viewed from the front)\b|\bwhat is (?:positive )?camber\b/i],
      ["outward-top-positive", /\b(?:tops?|upper edges?)\b.*\b(?:outward|out|apart|away from)\b|\bpositive camber\b/i],
    ],
  },
  "steering-caster": {
    component: /\b(?:caster|steering (?:axis|pivot))\b/i,
    excluded: /\b(?:toe|camber|positive|negative)\b/i,
    facets: [
      ["steering-pivot-inclination", /\b(?:tilt|inclination|angle)\b.*\b(?:pivot|axis|side|fore|aft)\b|\bwhat is caster\b/i],
      ["steering-return-tendency", /\b(?:return|recen[tf]|straight ahead|self.cente)\w*\b/i],
    ],
  },
  "clutch-type-limited-slip-differential": {
    component: /\b(?:limited.slip differential|clutch.pack differential)\b/i,
    excluded: /\b(?:viscous|helical|torsen|open differential)\b/i,
    facets: [
      ["relative-axle-motion", /\b(?:resist|limit|reduce|oppose)\w*\b.*\b(?:relative|different|independent|unequal)\b|\b(?:friction|clutch surfaces)\b.*\b(?:axle|outputs?|rotat\w*|slip)\b|\b(?:limit|reduc|resist|oppos)\w*\b.*\b(?:(?:speed|rotation) difference|difference in (?:speed|rotation))\b.*\b(?:axles?|outputs?)\b/i],
      ["friction-elements", /\b(?:which|what) (?:types? of )?(?:friction elements?|friction components?)\b|\b(?:use|contain)\w*\b.*\b(?:plates? or cones?|cones? or plates?)\b/i],
    ],
  },
  "clutch-torque-transfer": {
    component: /\b(?:spring.loaded|friction) clutch\b/i,
    facets: [["torque-capacity", /\bclamp\w*\b.*\b(?:torque|slip|relative motion)\b/i]],
  },
  "air-shock-extension": {
    component: /\bair.assisted shock\b/i,
    facets: [["shock-extension", /\bpressure\b.*\b(?:extend|extension|length|travel)\w*\b/i]],
  },
  "hydraulic-piston-travel": {
    component: /\b(?:equal[- ]area pistons?|equal (?:effective |piston |face )?areas?)\b.*\bhydraulic\b|\bhydraulic\b.*\b(?:equal[- ]area pistons?|equal (?:effective |piston |face )?areas?)\b/i,
    excluded: /\b(?:unequal|trapped air|air pocket|annular|bypass|leak\w*)\b/i,
    facets: [["matched-piston-displacement", /\b(?:travel|move|motion|displac|stroke)\w*\b/i]],
  },
  "series-voltage-balance": {
    component: /\bseries\b.*\bvoltage\b|\bvoltage\b.*\bseries\b/i,
    facets: [["series-drop-sum", /\bvoltage drops?\b.*\b(?:applied|supply|add|sum|total|combine)\w*\b|\b(?:add|combine|sum)\w*\b.*\bvoltage drops?\b/i]],
  },
  "evaporator-cooling": {
    component: /\bevaporator\b/i,
    excluded: /\b(?:condenser|reheat)\b/i,
    facets: [["cabin-air-heat-transfer", /\b(?:absorb|take|remove|draw|transfer)\w*\b.*\bheat\b|\b(?:cool|chill)\w*\b.*\b(?:air|airstream|cabin)\b/i]],
  },
};

const additionalAsk = /\s+(?:and|as well as)\s+/i;
const unsupported = /\b(?:not|never|except|rather than|instead of|versus|without|unsafe|safe|replace|failed|faulty|specification|threshold|how (?:many|much)|part number|charge level|refrigerant charge|internal mechanism|internally|by what mechanism|by what process|under what conditions)\b/i;

function classifyPublishedObjective(text: string, subject: string, nominated?: string) {
  const rule = coverage[subject.replace(/^principle:/, "")];
  if (!rule || (nominated !== subject && !rule.component.test(text))) return;
  const question = text.replace(/\b(?:suction and discharge|fore and aft|air and moisture)\b/gi, value => value.replace(/ and /i, "-"));
  const clauses = question
    .split(/[?;]+|\.(?=\s|$)/)
    .map(part => part.trim())
    .filter(Boolean);
  const parts = clauses
    .filter(part => /^(?:how|why|where|which|what|does|do|can|could|explain|describe|identify|tell|state|list|compare)\b/i.test(part))
    .flatMap(part => part.split(additionalAsk));
  // A single identification request can refer back to a preceding description.
  // Bind only a unique edition nomination and a compatible requested identity.
  // Do not let an earlier statement complete an unrelated or compound question.
  const referenced = nominated === subject && parts.length === 1 && clauses.length === 2 &&
    clauses[1] === parts[0] && rule.identity?.test(parts[0]);
  const results = parts.map(part => rule.facets.filter(([, wording]) => wording.test(referenced ? clauses[0] : part)).map(([result]) => result));
  const coveredResults = [...new Set(results.flat())];
  const complete = parts.length > 0 && parts.length <= 6 && !unsupported.test(question) && !rule.excluded?.test(question) &&
    results.every(result => result.length > 0);
  return { complete, coveredResults };
}

export function publishedObjectiveCandidates(text: string, nominated?: string) {
  return Object.keys(coverage).flatMap(key => {
    const subject = "principle:" + key;
    const result = classifyPublishedObjective(text, subject, nominated);
    return result ? [{ subject, ...result }] : [];
  });
}

export function approvedObjectiveAssertion(row: {
  subject: string;
  object: string;
  predicate: string;
  statement: string;
  conditions: readonly string[];
}) {
  const civilianRecord = civilian.find(record => "principle:" + record.subject === row.subject);
  if (civilianRecord) return row.predicate === "PRODUCES" && row.object === "function:" + civilianRecord.function &&
    row.statement === civilianRecord.statement && !row.conditions.length;
  const workshopRecord = workshop.find(record => record.subject === row.subject);
  return !!workshopRecord && row.predicate === "DEPENDS_ON" && row.object === workshopRecord.object &&
    row.statement === workshopRecord.statement && row.conditions.length === 1 && row.conditions[0] === workshopRecord.condition;
}
