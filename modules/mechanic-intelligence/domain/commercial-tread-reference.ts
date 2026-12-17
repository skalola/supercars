import { createHash } from "node:crypto";
import { z } from "zod";

// US government regulatory text. Excludes incorporated third-party standards.
// The caller establishes applicability independently, including jurisdiction.
export const commercialTreadSource = {
  publisher: "Federal Motor Carrier Safety Administration",
  revision: "2025-10-01",
  url: "https://www.govinfo.gov/content/pkg/CFR-2025-title49-vol5/xml/CFR-2025-title49-vol5-sec393-75.xml",
  sha256: "a2a0b30a4158917f1fc0bf3668a875e5eb2a40e8fceb8db5051ca2dad8bb10c2",
} as const;

const sample = z.strictObject({
  applicableEdition: z.literal(commercialTreadSource.revision),
  applicabilityReviewed: z.literal(true),
  vehicleClass: z.enum(["BUS", "TRUCK", "TRUCK_TRACTOR"]),
  wheelPosition: z.enum(["FRONT", "OTHER"]),
  location: z.literal("MAJOR_GROOVE_CLEAR_OF_TIE_BARS_HUMPS_AND_FILLETS"),
  depth: z.number().finite().nonnegative(),
  unit: z.enum(["32nd_in", "mm"]),
});

/** Compare a single recorded sample. A result never establishes whole-tire compliance. */
export function loadCommercialTreadReference(document: Uint8Array) {
  if (document.byteLength > 100_000 ||
      createHash("sha256").update(document).digest("hex") !== commercialTreadSource.sha256)
    throw Error("Unreviewed commercial tire rule revision");
  const xml = new TextDecoder("utf-8", { fatal: true }).decode(document);
  const clauses = [...xml.matchAll(/<P>\s*\(([bc])\)([\s\S]*?)<\/P>/g)];
  const limits = clauses.map(([, letter, body]) => {
    const numerator = Number(/<FR>(\d+)\/32<\/FR>/.exec(body)?.[1]);
    if (numerator !== (letter === "b" ? 4 : 2) || !body.includes("major tread groove") ||
        !/tie bars, humps,? or fillets/.test(body)) throw Error("Inconsistent tread evidence");
    return { clause: "49 CFR §393.75(" + letter + ")", numerator };
  });
  if (clauses.map(row => row[1]).join("") !== "bc") throw Error("Ambiguous tire provisions");
  return (record: unknown) => {
    const parsed = sample.safeParse(record);
    if (!parsed.success) return { status: "WITHHELD" as const, missing: parsed.error.issues.map(issue => issue.path.join(".")) };
    const { depth, unit, wheelPosition } = parsed.data;
    const { clause, numerator } = limits[wheelPosition === "FRONT" ? 0 : 1];
    const minimum = unit === "mm" ? numerator * 25.4 / 32 : numerator;
    return { status: depth < minimum ? "SAMPLE_BELOW_MINIMUM" as const : "SAMPLE_AT_OR_ABOVE_MINIMUM" as const,
      minimum, unit, clause, source: commercialTreadSource };
  };
}
