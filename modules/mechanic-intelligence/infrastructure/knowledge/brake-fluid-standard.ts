import { createHash } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";

const edition = Object.freeze({
  id: "us-nhtsa-fmvss-116",
  revision: "2025-10-01",
  publisher: "National Highway Traffic Safety Administration, U.S. Department of Transportation",
  citation: "49 CFR § 571.116",
  url: "https://www.govinfo.gov/content/pkg/CFR-2025-title49-vol6/xml/CFR-2025-title49-vol6-sec571-116.xml",
  corroboration: "https://www.govinfo.gov/content/pkg/CFR-2025-title49-vol6/pdf/CFR-2025-title49-vol6-sec571-116.pdf#page=2",
  documentSha256: "129f433ad5ad1663a92efa258c4f5255a605b1a32760fcbc34034553ce6748d7",
  requirementsSha256: "b78e37e6a103934240f588e83c216f73f2e0203e7dd5e87a1b0cef4f5e04b5d8",
  rights: "US-GOV-PUBLIC-DOMAIN",
  rightsReference: "https://www.govinfo.gov/about/policies",
});

const sha256 = (value: string | Uint8Array) => createHash("sha256").update(value).digest("hex");
const grades = ["DOT 3", "DOT 4", "DOT 5"] as const;
type Grade = typeof grades[number];
type Metric = "ERBP" | "WET_ERBP";
type BrakeFluidQuery = { grade: Grade; metric: Metric };
type TenantContext = { use: "TENANT_AUTHORIZED"; tenantId: string };

// Independent transcription from the official annual PDF. The XML supplies the
// exact evidence string and hash, with the PDF and unit conversion as witnesses.
const sections = [
  { metric: "ERBP", clause: "S5.1.1", method: "S6.1", pdfCelsius: [205, 230, 260] },
  { metric: "WET_ERBP", clause: "S5.1.2", method: "S6.2", pdfCelsius: [140, 155, 180] },
] as const;

export function verifyBrakeFluidStandard(document: Uint8Array) {
  if (!document.length || document.length > 512_000 || sha256(document) !== edition.documentSha256)
    throw Error("Unrecognized GovInfo edition bytes");
  const xml = new TextDecoder("utf-8", { fatal: true }).decode(document);
  if (!xml.includes("<CFRTITLE>49</CFRTITLE>") || !xml.includes("<DATE>" + edition.revision + "</DATE>") ||
      !/<SECTNO>§\s*571\.116<\/SECTNO>/.test(xml)) throw Error("Unexpected federal section or revision");
  const paragraphs = [...xml.matchAll(/<P>([\s\S]*?)<\/P>/g)].map(match => match[1]);
  return sections.flatMap(({ metric, clause, method, pdfCelsius }) => {
    const positions = paragraphs.flatMap((row, index) => row.trimStart().startsWith(clause + "\u2003") ? [index] : []);
    if (positions.length !== 1) throw Error("Missing or duplicated requirement section");
    const position = positions[0];
    if (!paragraphs[position].includes("according to " + method) ||
        !paragraphs[position].includes("shall not be less than"))
      throw Error("Missing requirement or prescribed test method");
    return grades.map((grade, index) => {
      const evidence = paragraphs[position + index + 1] ?? "";
      // This exact pinned XML row has a stray footnote marker. Its removal is
      // independently corroborated by both the official PDF and unit witness.
      const expectedPrefix = grade === "DOT 5" && metric === "WET_ERBP" ? "1 " : "";
      const value = new RegExp("^\\(" + "abc"[index] + "\\) " + grade + ": " +
        expectedPrefix + "(\\d{3}) °C\\. \\(\\s*(\\d{3}) °F\\.\\)\\.$").exec(evidence);
      if (!value) throw Error("Unrecognized brake-fluid requirement row");
      const celsius = Number(value[1]);
      const fahrenheit = Number(value[2]);
      if (celsius !== pdfCelsius[index] || fahrenheit !== Math.round(celsius * 9 / 5 + 32))
        throw Error("Brake-fluid requirement failed corroboration");
      return {
        grade, metric, celsius, fahrenheit, clause: clause + "(" + "abc"[index] + ")",
        testMethod: method, evidenceSha256: sha256(evidence),
        scope: "US_FEDERAL_GRADE_MINIMUM" as const,
      };
    });
  });
}

type Requirement = ReturnType<typeof verifyBrakeFluidStandard>[number];
const authorized = (context: TenantContext) =>
  context?.use === "TENANT_AUTHORIZED" && typeof context.tenantId === "string" &&
  !!context.tenantId.trim() && context.tenantId === context.tenantId.trim();

async function requireDisposableDatabase(tx: Prisma.TransactionClient) {
  const [connection] = await tx.$queryRaw<{ disposable: boolean }[]>`
    SELECT current_database() ~ '^[a-zA-Z0-9_]+_e2e$'
      AND inet_server_addr() IN (inet '127.0.0.1', inet '::1') AS disposable
  `;
  if (connection?.disposable !== true) throw Error("Brake-fluid intake requires disposable loopback PostgreSQL");
}

/** Qualification-only store. The caller supplies authenticated tenant scope. */
export function createDisposableBrakeFluidStore(db: Pick<PrismaClient, "$transaction">) {
  function isolated<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>) {
    return db.$transaction(async tx => {
      await requireDisposableDatabase(tx);
      return operation(tx);
    });
  }

  return {
    initialize: () => isolated(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('isolated-brake-fluid-schema'))`;
      await tx.$executeRaw`
        CREATE TABLE IF NOT EXISTS isolated_brake_fluid_standard (
          tenant_id text NOT NULL,
          revision text NOT NULL,
          document_sha256 text NOT NULL,
          requirements jsonb NOT NULL,
          withdrawn_at timestamptz,
          PRIMARY KEY (tenant_id, revision)
        )
      `;
      await tx.$executeRaw`
        CREATE UNIQUE INDEX IF NOT EXISTS isolated_brake_fluid_active_edition
          ON isolated_brake_fluid_standard (tenant_id) WHERE withdrawn_at IS NULL
      `;
    }),

    publish: async (document: Uint8Array, context: TenantContext) => {
      if (!authorized(context)) throw Error("A tenant-authorized grant is required");
      const { tenantId } = context;
      let verified: Requirement[];
      try { verified = verifyBrakeFluidStandard(document); }
      catch { return { status: "QUARANTINED" as const }; }
      const requirements = JSON.stringify(verified);
      return isolated(async tx => {
        const inserted = await tx.$executeRaw`
          INSERT INTO isolated_brake_fluid_standard (tenant_id, revision, document_sha256, requirements)
          VALUES (${tenantId}, ${edition.revision}, ${edition.documentSha256}, ${requirements}::jsonb)
          ON CONFLICT DO NOTHING
        `;
        if (inserted === 1) return { status: "PUBLISHED" as const, count: verified.length };
        const [row] = await tx.$queryRaw<{ same: boolean }[]>`
          SELECT document_sha256 = ${edition.documentSha256} AND requirements = ${requirements}::jsonb
            AND withdrawn_at IS NULL AS same
          FROM isolated_brake_fluid_standard WHERE tenant_id = ${tenantId} AND revision = ${edition.revision}
        `;
        return { status: row?.same ? "ALREADY_PUBLISHED" as const : "REVISION_CONFLICT" as const };
      });
    },

    read: async (request: BrakeFluidQuery, context: TenantContext) => {
      if (!authorized(context) || !grades.includes(request.grade) ||
          !sections.some(({ metric }) => metric === request.metric)) return null;
      const { tenantId } = context;
      const { grade, metric } = request;
      return isolated(async tx => {
        const [row] = await tx.$queryRaw<{ requirements: Requirement[] }[]>`
          SELECT requirements FROM isolated_brake_fluid_standard
          WHERE tenant_id = ${tenantId} AND revision = ${edition.revision}
            AND document_sha256 = ${edition.documentSha256} AND withdrawn_at IS NULL
        `;
        // PostgreSQL JSONB may reorder object keys. Pin the verified rows independently of the stored document hash.
        if (!Array.isArray(row?.requirements) || row.requirements.length !== 6 ||
            row.requirements.some(entry => !entry || typeof entry !== "object")) return null;
        const canonical = row.requirements.map(entry => Object.entries(entry).sort());
        if (sha256(JSON.stringify(canonical)) !== edition.requirementsSha256) return null;
        const requirement = row.requirements.find(value => value.grade === grade && value.metric === metric);
        return requirement ? { ...requirement, source: edition } : null;
      });
    },

    withdraw: async (revision: string, context: TenantContext) => {
      if (!authorized(context)) return false;
      const { tenantId } = context;
      return isolated(async tx => {
        const changed = await tx.$executeRaw`
          UPDATE isolated_brake_fluid_standard SET withdrawn_at = now()
          WHERE tenant_id = ${tenantId} AND revision = ${revision} AND withdrawn_at IS NULL
        `;
        return changed === 1;
      });
    },
  };
}

export async function readTenantFluidStandard(request: BrakeFluidQuery, tenantId: string) {
  const { prisma } = await import("@/lib/prisma");
  return createDisposableBrakeFluidStore(prisma).read(request, { use: "TENANT_AUTHORIZED", tenantId });
}
