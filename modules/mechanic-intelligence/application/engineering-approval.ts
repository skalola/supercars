import { createHash } from "node:crypto";
import { z } from "zod";
import { getEngineeringAssertion, type EngineeringAssertion } from "../domain/engineering-assertions";

const reference = z.string().trim().min(1).max(160);
const approvalsSchema = z.array(z.strictObject({
  assertionId: reference,
  assertionSha256: z.string().regex(/^[a-f0-9]{64}$/),
  use: z.literal("DEVELOPMENT_PROVIDER_REASONING"),
  reviewer: reference,
  reviewReference: reference,
  rightsReference: reference,
  reviewedAt: z.iso.datetime({ offset: true }),
  validUntil: z.iso.datetime({ offset: true }),
})).max(50);

export function engineeringAssertionDigest(assertion: EngineeringAssertion) {
  return createHash("sha256").update(JSON.stringify(assertion)).digest("hex");
}

export function parseEngineeringApprovals(raw: string) {
  if (Buffer.byteLength(raw) > 32_000) throw new Error("Engineering approvals exceed the size limit.");
  const records = approvalsSchema.parse(JSON.parse(raw));
  if (new Set(records.map(({ assertionId }) => assertionId)).size !== records.length) {
    throw new Error("Engineering approval IDs must be unique.");
  }
  return records.map(({ assertionId, assertionSha256, reviewedAt, validUntil }) => {
    const assertion = getEngineeringAssertion(assertionId);
    if (!assertion || !("lookupPhrases" in assertion) || engineeringAssertionDigest(assertion) !== assertionSha256) {
      throw new Error("Approval must reference a current provider-eligible assertion fingerprint.");
    }
    const start = Date.parse(reviewedAt);
    const end = Date.parse(validUntil);
    if (start >= end) throw new Error("Engineering approval must expire after review.");
    return { assertion, start, end };
  });
}

export type EngineeringReasoningEvidence = {
  id: string;
  relationship: string;
  assumptions: readonly string[];
};

export function selectEngineeringReasoningEvidence(
  approvals: ReturnType<typeof parseEngineeringApprovals>,
  observations: readonly string[],
  now: Date,
): EngineeringReasoningEvidence[] {
  const normalized = observations.map((text) => ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `);
  return approvals.filter(({ assertion, start, end }) => start <= now.getTime() && end > now.getTime()
    && assertion.lookupPhrases.some((phrase) => normalized.some((text) => text.includes(` ${phrase} `))))
    .map(({ assertion: { id, relationship, assumptions } }) => ({ id, relationship, assumptions }))
    .sort((a, b) => a.id.localeCompare(b.id))
    .slice(0, 2);
}
