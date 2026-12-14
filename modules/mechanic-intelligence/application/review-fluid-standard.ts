import { readTenantFluidStandard } from "../infrastructure/knowledge/brake-fluid-standard";

// Accept only single-property standard lookups. A grade limit cannot determine
// the installed fluid, a service interval, or suitability for a particular vehicle.
export function fluidStandardObjective(inquiry: string) {
  const normalized = inquiry.trim().replace(/\s+/g, " ");
  const viscosity = /^(?:what is (?:the )?|give me (?:the )?)?(?:fmvss (?:no\. )?116 |federal )?(minimum|maximum) (?:kinematic )?viscosity (?:for|of) DOT[- ]([345])(?: brake fluid)? at (100|-40|−40|minus 40)\s*°?C[?.]?$/i.exec(normalized);
  if (viscosity) {
    const minimum = viscosity[1].toLowerCase() === "minimum";
    if (minimum !== (viscosity[3] === "100")) return;
    const grade = viscosity[2] === "3" ? "DOT 3" : viscosity[2] === "4" ? "DOT 4" : "DOT 5";
    return { grade, metric: minimum ? "KINEMATIC_VISCOSITY_MIN" : "KINEMATIC_VISCOSITY_MAX" } as const;
  }
  const match = /^(?:what is (?:the )?|give me (?:the )?)?(?:fmvss (?:no\. )?116 |federal )?minimum (wet |dry )?(ERBP|equilibrium reflux boiling point|boiling point) (?:for|of) DOT[- ]([345])(?: brake fluid)?(?: (?:under|per) FMVSS (?:No\. )?116)?[?.]?$/i.exec(normalized);
  if (!match || (!match[1] && match[2].toLowerCase() === "boiling point")) return;
  const grade = match[3] === "3" ? "DOT 3" : match[3] === "4" ? "DOT 4" : "DOT 5";
  return { grade, metric: match[1]?.toLowerCase() === "wet " ? "WET_ERBP" : "ERBP" } as const;
}

export async function reviewFluidStandard(inquiry: string, tenantId: string) {
  const url = process.env.E2E_DATABASE_URL;
  if (!url || url !== process.env.DATABASE_URL || !/^postgres(?:ql)?:\/\/[^/]*@127\.0\.0\.1:\d+\/\w+_e2e$/.test(url)) return;
  const objective = fluidStandardObjective(inquiry);
  if (!objective) return;
  const row = await readTenantFluidStandard(objective, tenantId);
  const base = { mode: "ENGINEERING_INQUIRY", providerRequests: 0 } as const;
  if (!row) return { ...base, result: { disposition: "ABSTAIN" as const, answer: null,
    explanation: "An active authorized edition of the brake fluid standard is required." } };
  const answer = "bound" in row
    ? row.grade + " " + row.bound.toLowerCase() + " kinematic viscosity at " + row.temperatureCelsius + " °C is " + row.value + " " + row.unit + "."
    : row.grade + " minimum " + (row.metric === "WET_ERBP" ? "wet ERBP" : "ERBP") + " is " + row.celsius + " °C (" + row.fahrenheit + " °F).";
  return { ...base, result: {
    disposition: "ANSWERED" as const,
    answer,
    explanation: "Federal grade requirement under test " + row.testMethod + ". Vehicle compatibility and in-service fluid condition require separate evidence.",
    sources: [{ label: [row.source.citation, row.clause, row.source.revision].join(" · "), href: row.source.url }],
  }, trace: { mode: "VERIFIED_REFERENCE", revision: row.source.revision, evidenceSha256: row.evidenceSha256 } };
}
