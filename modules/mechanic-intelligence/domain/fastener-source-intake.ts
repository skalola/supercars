import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { permitsSpecification, type FastenerSourceRevision, type FastenerSpecification, type SpecificationGrant } from "./verified-fastener-specification";

const label = z.string().min(1).max(160).refine(s => s === s.trim());
const syntheticId = label.refine(s => s.startsWith("synthetic-"));
const date = z.iso.date();
const year = z.number().int().positive();
const stage = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("TORQUE"), value: z.number().positive(), unit: z.enum(["N·m", "lbf·ft", "lbf·in"]) }),
  z.strictObject({ kind: z.literal("ANGLE"), value: z.number().positive(), unit: z.literal("deg") }),
]);
const evidenceRow = z.strictObject({
  id: syntheticId,
  applicability: z.strictObject({
    makeId: syntheticId, modelId: syntheticId,
    years: z.strictObject({ first: year, last: year }).refine(v => v.first <= v.last),
    production: z.strictObject({ first: date, last: date }).refine(v => v.first <= v.last).optional(),
    engineId: label.optional(), transmissionId: label.optional(), axleId: label.optional(), brakePackageId: label.optional(),
    componentId: label, componentPosition: label, fastenerId: label, installedPartId: label,
    configuration: z.enum(["FACTORY", "MODIFIED"]), fastenerCondition: z.enum(["NEW", "REUSED"]),
  }),
  tightening: z.strictObject({
    lubrication: z.enum(["DRY", "SPECIFIED_LUBRICANT"]), lubricant: label.optional(),
    singleUse: z.boolean(), sequence: z.array(label).min(1).max(64),
    stages: z.array(stage).min(1).max(16),
  }),
}).refine(({ applicability, tightening }) =>
  (tightening.lubrication === "DRY" ? tightening.lubricant === undefined : tightening.lubricant !== undefined) &&
  (!tightening.singleUse || applicability.fastenerCondition === "NEW") &&
  new Set(tightening.sequence).size === tightening.sequence.length &&
  tightening.stages[0].kind === "TORQUE",
);
const header = z.strictObject({ format: z.literal("synthetic-fastener-jsonl/1"), id: syntheticId, revision: label });
const torqueFactor = { "N·m": 1, "lbf·ft": 1.3558179483314004, "lbf·in": 1.3558179483314004 / 12 };
const sha256 = (bytes: string | Uint8Array) => createHash("sha256").update(bytes).digest("hex");

type Registration = { source: FastenerSourceRevision; documentSha256: string; locator: string };
type Request = { id: string; line: number; claim: unknown; grants: readonly SpecificationGrant[] };
type QuarantineReason = "SOURCE_AUTHORITY" | "SOURCE_DIGEST" | "SOURCE_FORMAT" | "REVISION_MISMATCH" |
  "ROW_IDENTITY" | "EVIDENCE_MISMATCH" | "INVALID_ROW" | "UNAUTHORIZED_USE";
type IntakeResult =
  | { status: "VERIFIED"; assertion: FastenerSpecification }
  | { status: "QUARANTINED"; id: string; reason: QuarantineReason };

function parseLine(line: string | undefined): unknown {
  try { return line === undefined ? undefined : JSON.parse(line); } catch { return undefined; }
}

function safeGrant(grant: SpecificationGrant) {
  return !!grant && typeof grant === "object" && grant.use !== "PUBLIC_ASSISTANT" &&
    grant.use !== "COMMERCIAL_API" && permitsSpecification([grant], grant);
}

/** The caller supplies a trusted registry pin. Each claim is independently checked against its exact source line. */
export function verifySyntheticFastenerIntake(
  registration: Registration, document: Uint8Array, requests: readonly Request[],
): IntakeResult[] {
  const { source } = registration;
  const reject = (id: string, reason: QuarantineReason): IntakeResult => ({ status: "QUARANTINED", id, reason });
  const rejectAll = (reason: QuarantineReason) => requests.map(({ id }) => reject(id, reason));
  if (source.state !== "PUBLISHED" || !registration.locator.trim() ||
      !source.grants.length || !source.grants.every(safeGrant)) return rejectAll("SOURCE_AUTHORITY");
  if (!document.length || document.length > 512_000) return rejectAll("SOURCE_FORMAT");
  if (sha256(document) !== registration.documentSha256) return rejectAll("SOURCE_DIGEST");

  let lines: string[];
  try {
    lines = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(document).split(/\r?\n/);
  } catch {
    return rejectAll("SOURCE_FORMAT");
  }
  const identity = header.safeParse(parseLine(lines[0]));
  if (!identity.success) return rejectAll("SOURCE_FORMAT");
  if (identity.data.id !== source.id || identity.data.revision !== source.revision) return rejectAll("REVISION_MISMATCH");

  const rows = lines.slice(1).map(parseLine);
  const documentIds = new Map<string, number>();
  const requestIds = new Map<string, number>();
  for (const row of rows) {
    if (row && typeof row === "object" && "id" in row && typeof row.id === "string")
      documentIds.set(row.id, (documentIds.get(row.id) ?? 0) + 1);
  }
  for (const { id } of requests) requestIds.set(id, (requestIds.get(id) ?? 0) + 1);

  return requests.map(({ id, line, claim, grants }) => {
    if (!grants.length || !grants.every(grant => safeGrant(grant) && permitsSpecification(source.grants, grant)))
      return reject(id, "UNAUTHORIZED_USE");
    if (!Number.isSafeInteger(line) || line < 2 || line > lines.length ||
        documentIds.get(id) !== 1 || requestIds.get(id) !== 1) return reject(id, "ROW_IDENTITY");
    const evidence = evidenceRow.safeParse(rows[line - 2]);
    if (!evidence.success) return reject(id, "INVALID_ROW");
    if (evidence.data.id !== id) return reject(id, "ROW_IDENTITY");
    const proposal = evidenceRow.safeParse(claim);
    if (!proposal.success || !isDeepStrictEqual(evidence.data, proposal.data)) return reject(id, "EVIDENCE_MISMATCH");

    const { applicability, tightening } = evidence.data;
    const stages: FastenerSpecification["tightening"]["stages"] = tightening.stages.map(row =>
      row.kind === "ANGLE" ? row : { kind: "TORQUE", value: row.value * torqueFactor[row.unit], unit: "N·m" });
    if (stages.some(row => !Number.isFinite(row.value) || row.value <= 0)) return reject(id, "INVALID_ROW");
    return {
      status: "VERIFIED",
      assertion: {
        id, state: "PUBLISHED", independentlyVerified: true, grants: grants.map(grant => ({ ...grant })),
        source: { id: source.id, revision: source.revision, locator: registration.locator + "#L" + line,
          evidenceSha256: sha256(lines[line - 1]) },
        applicability, tightening: { ...tightening, stages },
      },
    };
  });
}
