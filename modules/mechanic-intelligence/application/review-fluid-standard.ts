import { prisma } from "@/lib/prisma";
import { createDisposableBrakeFluidStore } from "../infrastructure/knowledge/brake-fluid-standard";

// Accept only single-property standard lookups. A grade minimum cannot determine
// the installed fluid, a service interval, or suitability for a particular vehicle.
export function fluidStandardObjective(inquiry: string) {
  const normalized = inquiry.trim().replace(/\s+/g, " ");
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
  const row = await createDisposableBrakeFluidStore(prisma).read(objective, { use: "TENANT_AUTHORIZED", tenantId });
  const base = { mode: "ENGINEERING_INQUIRY", providerRequests: 0 } as const;
  if (!row) return { ...base, result: { disposition: "ABSTAIN" as const, answer: null,
    explanation: "An active authorized edition of the brake fluid standard is required." } };
  return { ...base, result: {
    disposition: "ANSWERED" as const,
    answer: row.grade + " minimum " + (row.metric === "WET_ERBP" ? "wet ERBP" : "ERBP") + " is " + row.celsius + " °C (" + row.fahrenheit + " °F).",
    explanation: "Federal grade requirement under test " + row.testMethod + ". Vehicle compatibility and in-service fluid condition require separate evidence.",
    sources: [{ label: [row.source.citation, row.clause, row.source.revision].join(" · "), href: row.source.url }],
  }, trace: { mode: "VERIFIED_REFERENCE", revision: row.source.revision, evidenceSha256: row.evidenceSha256 } };
}
