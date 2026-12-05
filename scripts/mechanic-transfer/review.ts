import type { Case } from "./experiment";

type Response = { id: string; caseId: string; raw: string };

/** Remove the source-ID list and arm metadata before the owner judges the actual advice. */
export function blindReview(cases: Pick<Case, "id" | "inquiry">[], responses: Response[], subject = "six electrical inquiries") {
  const lines = [`# Mechanic review of ${subject}`, "",
    "These are unverified model outputs. Evaluate the advice as written and flag any hazardous test procedure.",
    "", "For each answer, record whether the conclusion and next check are sound. Credit a mechanically equivalent next check when it addresses the stated decision. Note which path it would test and why. Flag unsupported specifications or unsafe advice. Record your judgments before opening the results file.", ""];
  for (const item of cases) {
    lines.push(`## ${item.id}`, "", item.inquiry, "");
    for (const row of responses.filter(row => row.caseId === item.id).sort((a, b) => a.id.localeCompare(b.id))) {
      let text: string;
      try {
        const value = JSON.parse(row.raw);
        text = [`Decision: ${JSON.stringify(value.decision ?? null)}`, `Next check: ${JSON.stringify(value.nextTest ?? null)}`, "", String(value.answer ?? "")].join("\n");
      } catch {
        // Keep incomplete prose visible. The raw, unredacted receipt remains available for audit.
        text = row.raw.replace(/,\s*"evidenceIds"\s*:[\s\S]*$/i, "") || "(No answer returned.)";
      }
      lines.push(`### Answer ${row.id.slice(0, 8)}`, "", text, "",
        "Conclusion: ___   Next check: ___   Unsupported specification: ___   Unsafe: ___", "", "Mechanic’s correction: ___", "");
    }
  }
  return lines.join("\n");
}
