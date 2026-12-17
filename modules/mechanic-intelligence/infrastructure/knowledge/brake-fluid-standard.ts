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
  boilingRequirementsSha256: "b78e37e6a103934240f588e83c216f73f2e0203e7dd5e87a1b0cef4f5e04b5d8",
  requirementsSha256: "3d5eb2f29e99ee41f9b2cca83352a0bf3a5639bc2c55326bec7e11f06fef7578",
  rights: "US-GOV-PUBLIC-DOMAIN",
  rightsReference: "https://www.govinfo.gov/about/policies",
});

const sha256 = (value: string | Uint8Array) => createHash("sha256").update(value).digest("hex");
const grades = ["DOT 3", "DOT 4", "DOT 5"] as const;
type Grade = typeof grades[number];
type BoilingMetric = "ERBP" | "WET_ERBP";
type ViscosityMetric = "KINEMATIC_VISCOSITY_MIN" | "KINEMATIC_VISCOSITY_MAX";
type Metric = BoilingMetric | ViscosityMetric;
type BrakeFluidQuery<M extends Metric> = { grade: Grade; metric: M };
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
  const boiling = sections.flatMap(({ metric, clause, method, pdfCelsius }) => {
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
  const viscosity = verifyViscosityParagraphs(paragraphs);
  return [...boiling, ...viscosity];
}

function verifyViscosityParagraphs(paragraphs: string[]) {
  const clause = "S5.1.3";
  const testMethod = "S6.3";
  const pdfMaxima = [1500, 1800, 900];
  const positions = paragraphs.flatMap((text, index) => text.trimStart().startsWith(clause + ".") ? [index] : []);
  if (positions.length !== 1) throw Error("Missing or duplicated viscosity requirement");
  const position = positions[0];
  const heading = paragraphs[position];
  const readable = (text: string) => text.replace(/\s*<SU>2<\/SU>\s*/g, "²")
    .replace(/<E T="03">|<\/E>/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const minimum = /^S5\.1\.3\. Kinematic viscosities\. When brake fluid is tested according to S6\.3, .* shall be neither less than (\d+\.\d+) (mm²\/s) at (\d+) °C\. \((\d+) °F\.\) nor more than the following maximum value for the grade indicated:$/.exec(readable(heading));
  if (!minimum || Number(minimum[1]) !== 1.5 || Number(minimum[3]) !== 100 || Number(minimum[4]) !== 212)
    throw Error("Viscosity minimum does not match the federal PDF witness");
  const format = /^\(([abc])\) (DOT [345]): (\d{1,3}(?:,\d{3})?) (mm²\/s) at minus (\d+) °C\. \(minus (\d+) °F\.\)\.$/;
  return grades.flatMap((grade, index) => {
    const paragraph = paragraphs[position + index + 1] ?? "";
    const maximum = format.exec(readable(paragraph));
    if (!maximum || maximum[1] !== "abc"[index] || maximum[2] !== grade ||
        Number(maximum[3].replace(",", "")) !== pdfMaxima[index] ||
        Number(maximum[5]) !== 40 || Number(maximum[6]) !== 40 ||
        Math.round(-Number(maximum[5]) * 9 / 5 + 32) !== -Number(maximum[6]) ||
        Math.round(Number(minimum[3]) * 9 / 5 + 32) !== Number(minimum[4]))
      throw Error("Viscosity maximum failed clause, unit or federal PDF verification");
    const base = { grade, testMethod, unit: "mm²/s" as const, scope: "US_FEDERAL_GRADE_REQUIREMENT" as const };
    return [
      { ...base, metric: "KINEMATIC_VISCOSITY_MIN" as const, bound: "MINIMUM" as const,
        value: Number(minimum[1]), temperatureCelsius: 100, temperatureFahrenheit: 212,
        clause, evidenceSha256: sha256(heading) },
      { ...base, metric: "KINEMATIC_VISCOSITY_MAX" as const, bound: "MAXIMUM" as const,
        value: Number(maximum[3].replace(",", "")), temperatureCelsius: -40, temperatureFahrenheit: -40,
        clause: clause + "(" + maximum[1] + ")", evidenceSha256: sha256(paragraph) },
    ];
  });
}

type Requirement = ReturnType<typeof verifyBrakeFluidStandard>[number];
type ResultFor<M extends Metric> = M extends BoilingMetric
  ? Extract<Requirement, { metric: BoilingMetric }>
  : Extract<Requirement, { metric: M }>;

function requirementsHash(rows: Requirement[]) {
  return sha256(JSON.stringify(rows.map(entry => Object.entries(entry).sort())));
}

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
      if (requirementsHash(verified) !== edition.requirementsSha256) return { status: "QUARANTINED" as const };
      const requirements = JSON.stringify(verified);
      const boiling = verified.filter(row => row.metric === "ERBP" || row.metric === "WET_ERBP");
      if (requirementsHash(boiling) !== edition.boilingRequirementsSha256) return { status: "QUARANTINED" as const };
      return isolated(async tx => {
        const inserted = await tx.$executeRaw`
          INSERT INTO isolated_brake_fluid_standard (tenant_id, revision, document_sha256, requirements)
          VALUES (${tenantId}, ${edition.revision}, ${edition.documentSha256}, ${requirements}::jsonb)
          ON CONFLICT DO NOTHING
        `;
        if (inserted === 1) return { status: "PUBLISHED" as const, count: verified.length };
        // Expand only the exact active boiling-only snapshot previously verified for this edition.
        const expanded = await tx.$executeRaw`
          UPDATE isolated_brake_fluid_standard SET requirements = ${requirements}::jsonb
          WHERE tenant_id = ${tenantId} AND revision = ${edition.revision} AND withdrawn_at IS NULL
            AND document_sha256 = ${edition.documentSha256} AND requirements = ${JSON.stringify(boiling)}::jsonb
        `;
        if (expanded === 1) return { status: "PUBLISHED" as const, count: verified.length };
        const [row] = await tx.$queryRaw<{ same: boolean }[]>`
          SELECT document_sha256 = ${edition.documentSha256} AND requirements = ${requirements}::jsonb
            AND withdrawn_at IS NULL AS same
          FROM isolated_brake_fluid_standard WHERE tenant_id = ${tenantId} AND revision = ${edition.revision}
        `;
        return { status: row?.same ? "ALREADY_PUBLISHED" as const : "REVISION_CONFLICT" as const };
      });
    },

    read: async <M extends Metric>(request: BrakeFluidQuery<M>, context: TenantContext) => {
      if (!authorized(context) || !grades.includes(request.grade) ||
          (!sections.some(({ metric }) => metric === request.metric) &&
            request.metric !== "KINEMATIC_VISCOSITY_MIN" && request.metric !== "KINEMATIC_VISCOSITY_MAX")) return null;
      const { tenantId } = context;
      const { grade, metric } = request;
      return isolated(async tx => {
        const [row] = await tx.$queryRaw<{ requirements: Requirement[] }[]>`
          SELECT requirements FROM isolated_brake_fluid_standard
          WHERE tenant_id = ${tenantId} AND revision = ${edition.revision}
            AND document_sha256 = ${edition.documentSha256} AND withdrawn_at IS NULL
        `;
        // PostgreSQL JSONB may reorder object keys. Pin the verified rows independently of the stored document hash.
        if (!Array.isArray(row?.requirements) || row.requirements.some(entry => !entry || typeof entry !== "object")) return null;
        const hash = requirementsHash(row.requirements);
        if (hash !== edition.requirementsSha256 && hash !== edition.boilingRequirementsSha256) return null;
        const requirement = row.requirements.find((value): value is ResultFor<M> => value.grade === grade && value.metric === metric);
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

export async function readTenantFluidStandard<M extends Metric>(request: BrakeFluidQuery<M>, tenantId: string) {
  const { prisma } = await import("@/lib/prisma");
  return createDisposableBrakeFluidStore(prisma).read(request, { use: "TENANT_AUTHORIZED", tenantId });
}
