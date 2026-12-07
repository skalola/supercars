import type { EvidenceRole } from "./problem";

export type Statistic = "INSTANT" | "MIN" | "MAX" | "MEAN" | "TOTAL" | "INTERVAL" | "UNSPECIFIED";

export function statisticOf(phrase: string): Statistic {
  const labels: [RegExp,Statistic][] = [
    [/\b(?:peak|maximum|highest)\b/i,"MAX"], [/\b(?:minimum|lowest)\b/i,"MIN"],
    [/\b(?:average[ds]?|mean)\b/i,"MEAN"], [/\b(?:instantaneous|instant)\b/i,"INSTANT"],
    [/\b(?:cumulative|accumulated)\b/i,"TOTAL"], [/\b(?:range|interval|between)\b/i,"INTERVAL"],
  ];
  const matches = labels.filter(([pattern]) => pattern.test(phrase));
  return matches.length === 1 ? matches[0][1] : "UNSPECIFIED";
}

export type EvidenceRequirement = {
  dimension: string; statistic: Statistic; component?: string; condition?: string;
  location?: string; window?: string; verified?: boolean;
};
type Candidate = {
  dimension: string; role: EvidenceRole; statistic: Statistic; component?: string | null;
  condition?: string; location?: string; window?: string; verified?: boolean;
  permitted?: boolean; superseded?: boolean; conflict?: boolean; boundOnly?: boolean;
};
export function compareEvidence(required: EvidenceRequirement, candidate?: Candidate) {
  const result = <T extends string>(outcome:T, reason:string) => ({outcome,reason});
  if (!candidate) return result("MISSING","No observation supplied");
  if (candidate.permitted === false || candidate.superseded) return result("INCOMPATIBLE","Unavailable or superseded source");
  if (candidate.dimension !== required.dimension) return result("INCOMPATIBLE","Different physical quantity");
  if (candidate.conflict) return result("CONTRADICTORY","Conflicting observations");
  for (const key of ["component","condition","location","window"] as const) {
    if (required[key] && !candidate[key]) return result("AMBIGUOUS","Unconfirmed "+key);
    if (required[key] && required[key] !== candidate[key]) return result("INCOMPATIBLE","Different "+key);
  }
  if (["SPECIFICATION","RATING","DESIGN_LIMIT","OPERATING_LIMIT","NOMINAL","UNKNOWN"].includes(candidate.role))
    return result("INCOMPATIBLE","Evidence role "+candidate.role+" does not establish an operating measurement");
  if (candidate.boundOnly) return result("BOUND_ONLY","Only an endpoint is known");
  if (required.statistic !== "UNSPECIFIED" && candidate.statistic !== required.statistic)
    return result("PARTIAL","Statistic "+candidate.statistic+" does not establish "+required.statistic);
  if (required.verified && !candidate.verified) return result("PARTIAL","Independent verification required");
  if (candidate.role === "ESTIMATE" || candidate.role === "ASSUMPTION")
    return result("CONDITIONAL","Result depends on the stated estimate or assumption");
  return result("SATISFIES","Applicable observation");
}
