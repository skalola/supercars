import { bindFastenerConfiguration } from "../../domain/fastener-configuration";
import type { Prisma, PrismaClient } from "@prisma/client";
import { verifySyntheticFastenerIntake } from "../../domain/fastener-source-intake";
import {
  permitsSpecification, selectVerifiedFastenerSpecification,
  type FastenerQuestion, type FastenerSourceRevision, type FastenerSpecification, type SpecificationGrant,
} from "../../domain/verified-fastener-specification";

type IntakeArgs = Parameters<typeof verifySyntheticFastenerIntake>;
type TenantGrant = Extract<SpecificationGrant, { use: "TENANT_AUTHORIZED" | "PRIVATE_CUSTOMER" }>;
type StoredRevision = { source: FastenerSourceRevision; assertions: FastenerSpecification[] };
const noSpecification = { status: "NO_VERIFIED_SPECIFICATION" } as const;

async function requireDisposableDatabase(tx: Prisma.TransactionClient) {
  const [connection] = await tx.$queryRaw<{ disposable: boolean }[]>`
    SELECT current_database() ~ '^[a-zA-Z0-9_]+_e2e$'
      AND inet_server_addr() IN (inet '127.0.0.1', inet '::1') AS disposable
  `;
  if (connection?.disposable !== true) throw Error("Fastener storage is limited to disposable loopback PostgreSQL");
}

function tenantBound(grant: SpecificationGrant, tenantId: string) {
  return (grant.use === "TENANT_AUTHORIZED" || grant.use === "PRIVATE_CUSTOMER") &&
    grant.tenantId === tenantId && permitsSpecification([grant], grant);
}

/** Isolated storage for synthetic qualification only. The caller supplies authenticated tenant/customer scope. */
export function createDisposableFastenerStore(db: Pick<PrismaClient, "$transaction">) {
  function isolated<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>) {
    return db.$transaction(async tx => {
      await requireDisposableDatabase(tx);
      return operation(tx);
    });
  }

  async function read(question: FastenerQuestion, context: TenantGrant) {
    if (!tenantBound(context, context.tenantId)) return noSpecification;
    const { tenantId } = context;
    const grant = context.use === "PRIVATE_CUSTOMER"
      ? { use: context.use, tenantId, customerId: context.customerId }
      : { use: context.use, tenantId };
    return isolated(async tx => {
      const rows = await tx.$queryRaw<StoredRevision[]>`
        SELECT source, assertions FROM isolated_fastener_revision
        WHERE tenant_id = ${tenantId} AND withdrawn_at IS NULL
          AND source->'grants' @> ${JSON.stringify([grant])}::jsonb
        LIMIT 101
      `;
      if (rows.length > 100) return noSpecification;
      return selectVerifiedFastenerSpecification({
        question, context: grant, sources: rows.map(row => row.source), assertions: rows.flatMap(row => row.assertions),
      });
    });
  }

  return {
    initialize: () => isolated(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('isolated-fastener-schema'))`;
      await tx.$executeRaw`
        CREATE TABLE IF NOT EXISTS isolated_fastener_revision (
          tenant_id text NOT NULL,
          source_id text NOT NULL,
          revision text NOT NULL,
          document_sha256 text NOT NULL CHECK (document_sha256 ~ '^[0-9a-f]{64}$'),
          source jsonb NOT NULL,
          assertions jsonb NOT NULL,
          withdrawn_at timestamptz,
          PRIMARY KEY (tenant_id, source_id, revision)
        )`;
      await tx.$executeRaw`
        CREATE UNIQUE INDEX IF NOT EXISTS isolated_fastener_active_source
          ON isolated_fastener_revision (tenant_id, source_id) WHERE withdrawn_at IS NULL
      `;
    }),

    publish: async (tenantId: string, registration: IntakeArgs[0], document: IntakeArgs[1], requests: IntakeArgs[2]) => {
      if (!tenantId.trim() || !registration.source.grants.every(grant => tenantBound(grant, tenantId)) ||
          !requests.every(row => row.grants.every(grant => tenantBound(grant, tenantId)))) {
        throw Error("Fastener publication requires grants scoped to the current tenant");
      }
      if (!requests.length || requests.length > 64) throw Error("Expected 1 to 64 synthetic assertions");
      const results = verifySyntheticFastenerIntake(registration, document, requests);
      const failures = results.filter(result => result.status === "QUARANTINED");
      if (failures.length) return { status: "QUARANTINED" as const, failures };
      const assertions = results.flatMap(result => result.status === "VERIFIED" ? [result.assertion] : []);
      const { source, documentSha256 } = registration;
      const { id: sourceId, revision } = source;
      const sourceJson = JSON.stringify(source);
      const assertionJson = JSON.stringify(assertions);

      return isolated(async tx => {
        const inserted = await tx.$executeRaw`
          INSERT INTO isolated_fastener_revision (tenant_id, source_id, revision, document_sha256, source, assertions)
          VALUES (${tenantId}, ${sourceId}, ${revision}, ${documentSha256},
            ${sourceJson}::jsonb, ${assertionJson}::jsonb)
          ON CONFLICT DO NOTHING
        `;
        if (inserted === 1) return { status: "PUBLISHED" as const, count: assertions.length };
        const replay = await tx.$queryRaw<{ same: boolean }[]>`
          SELECT document_sha256 = ${documentSha256} AND source = ${sourceJson}::jsonb
            AND assertions = ${assertionJson}::jsonb AND withdrawn_at IS NULL AS same
          FROM isolated_fastener_revision
          WHERE tenant_id = ${tenantId} AND source_id = ${sourceId} AND revision = ${revision}
        `;
        return replay[0]?.same
          ? { status: "ALREADY_PUBLISHED" as const }
          : { status: "REVISION_CONFLICT" as const };
      });
    },

    withdraw: (tenantId: string, sourceId: string, revision: string) => isolated(async tx => {
      const changed = await tx.$executeRaw`
        UPDATE isolated_fastener_revision SET withdrawn_at = now()
        WHERE tenant_id = ${tenantId} AND source_id = ${sourceId}
          AND revision = ${revision} AND withdrawn_at IS NULL
      `;
      return changed === 1;
    }),

    read,
    async readConfigured(configuration: Parameters<typeof bindFastenerConfiguration>[0], context: TenantGrant) {
      const binding = bindFastenerConfiguration(configuration);
      if (binding.status !== "BOUND") return binding;
      const specification = await read(binding.question, context);
      if (specification.status !== "VERIFIED") return specification;
      return { ...specification, installationId: binding.installationId, evidenceIds: binding.evidenceIds };
    },
  };
}
