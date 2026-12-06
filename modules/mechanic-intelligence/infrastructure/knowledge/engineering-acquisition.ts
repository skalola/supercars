import { createHash } from "node:crypto";
import { open } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { calculateEngineering } from "../../domain/engineering-tools";
import { assertGrants, digest, normalized } from "./contracts";
import { registerSource } from "./workflow";

const storageGrants = ["STORE", "INTERNAL_KNOWLEDGE_REVIEW"];
const publicEngineeringUse = {
  organizationId: null as string | null,
  uses: ["B2B_API", "CONSUMER_DISPLAY", "PROVIDER_CONTEXT"],
};
const commit = "45787015dd8c11653eb988260acf05c4af9d42e5";
function boostHeader(code: string, file: string, sha: string) {
  return {
    code,
    revision: commit,
    access: publicEngineeringUse,
    name: "Boost.Units",
    license: "BSL-1.0",
    rightsReference: "https://www.boost.org/LICENSE_1_0.txt",
    url: `https://github.com/boostorg/units/blob/${commit}/include/boost/units/base_units/metric/${file}`,
    path: "data/mechanic-manuals/boost-units/" + file,
    sha,
    order: 1,
  };
}
const synthetic = {
  code: "synthetic-bench-metrology",
  access: { organizationId: null as string | null, uses: ["B2B_API", "CONSUMER_DISPLAY", "PROVIDER_CONTEXT"] },
  name: "Synthetic bench provider",
  url: "https://example.invalid/synthetic-meter",
  license: "Internal synthetic test data",
  rightsReference: "Disposable integration database only",
};
const manifest = {
  "boost-bar": boostHeader(
    "boost-units-pressure",
    "bar.hpp",
    "0f37e82c580d0f27ea972b4041ec99c79a6268729e4c76e1fa9b8ecfe9ad3ca4",
  ),
  "boost-liter": boostHeader(
    "boost-units-volume",
    "liter.hpp",
    "037083ee7e38fd45d12a46d20b029979187e7d58c122da0c74267b62b8af5402",
  ),
  "synthetic-v1": {
    ...synthetic,
    revision: "1",
    order: 1,
    path: "examples/engineering-sources/synthetic-meter-v1.json",
    sha: "7d662230aa9ee8890fc89082a2a6a2749170e642803fd5b7f6515d0edadd66fd",
  },
  "synthetic-v2": {
    ...synthetic,
    revision: "2",
    order: 2,
    path: "examples/engineering-sources/synthetic-meter-v2.json",
    sha: "0d6820416f542da5d32e168886eb9151972db22ab312a7b8897c7a1709e74588",
  },
} as const;
export type EngineeringSourceKey = keyof typeof manifest;
const author = "policy:engineering-units-v1";
const meterRecord = z.strictObject({
  format: z.literal("synthetic-metrology/1"),
  id: z.literal("bench-pressure"),
  from: z.literal("bar"),
  to: z.literal("Pa"),
  factor: z.number().positive(),
  dimension: z.literal("pressure"),
  scope: z.literal("unit-definition"),
});
export function verifyEngineeringBytes(key: EngineeringSourceKey, bytes: Buffer) {
  const source = manifest[key];
  if (!source || bytes.length > 4096 || createHash("sha256").update(bytes).digest("hex") !== source.sha)
    throw Error("Unauthorized source content or revision");
  const content = bytes.toString("utf8");
  const lines = content.split("\n");
  const line = lines.findIndex((s) => s.startsWith("BOOST_UNITS_DEFINE_BASE_UNIT_WITH_CONVERSIONS("));
  const publicHeader = key.startsWith("boost-");
  const support = publicHeader ? lines[line] : content.trim();
  const macro =
    /^BOOST_UNITS_DEFINE_BASE_UNIT_WITH_CONVERSIONS\(metric, (\w+), "(\w+)", "(\w+)", ([\d.e+-]+), si::(\w+), \d+\);$/.exec(
      support,
    );
  const record = publicHeader ? null : meterRecord.parse(JSON.parse(support));
  if (publicHeader && (!macro || macro[1] !== macro[2])) throw Error("Unsupported source record");
  const dimension = macro?.[5] ?? record!.dimension;
  if (dimension !== "pressure" && dimension !== "volume") throw Error("Unsupported SI dimension");
  const from = macro?.[3] ?? record!.from,
    to = dimension === "pressure" ? "Pa" : "m³";
  const factor = macro ? Number(macro[4]) : record!.factor;
  const check = calculateEngineering("convert", [{ value: 1, unit: from }], to);
  if (!check.ok || factor !== check.value) throw Error("Dimensional or extraction mismatch");
  const locator = publicHeader ? source.url + "#L" + (line + 1) : "/bench-pressure";
  const row = normalized({
    subject: publicHeader ? `principle:${macro![1]}-${dimension}-conversion` : "principle:bench-pressure-units",
    predicate: "PRODUCES",
    object: dimension === "pressure" ? "quantity:pressure-pascals" : "quantity:volume-cubic-metres",
    scope: "general",
    statement:
      dimension === "pressure"
        ? (publicHeader
            ? "One bar of pressure equals "
            : "For the synthetic bench record, one bar of pressure equals ") +
          factor +
          " pascals (Pa)."
        : "One liter of volume equals " + factor + " cubic meters (m³).",
    conditions: [
      dimension === "pressure"
        ? "Unit conversion only. Preserve the gauge or absolute pressure reference."
        : "Unit conversion only.",
    ],
    uses: source.access.uses,
    locator,
    competencies: [],
  });
  return {
    row,
    receipt: {
      policy: author,
      hash: source.sha,
      locator,
      support,
      scale: { from, to, factor },
      sourceBacked: true,
      computationallyVerified: true,
      machineEvaluated: false,
      independentlyCorroborated: false,
      technicianConfirmed: false,
      outcomeVerified: false,
    },
  };
}

export async function inspectEngineeringSource(key: EngineeringSourceKey) {
  const config = manifest[key];
  if (!config) throw Error("Unknown engineering adapter");
  const file = await open(resolve(config.path), "r");
  try {
    const bytes = Buffer.alloc(4097);
    let size = 0;
    while (size < bytes.length) {
      const read = await file.read(bytes, size, bytes.length - size, size);
      if (!read.bytesRead) break;
      size += read.bytesRead;
    }
    return verifyEngineeringBytes(key, bytes.subarray(0, size));
  } finally {
    await file.close();
  }
}

export async function acquireEngineeringSource(
  key: EngineeringSourceKey,
  action: "IMPORT" | "ROLLBACK" = "IMPORT",
) {
  const config = manifest[key];
  if (!config) throw Error("Unknown engineering adapter");
  if (key.startsWith("synthetic-")) {
    const db = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1", "[::1]"].includes(db.hostname) || !/^\/\w+_e2e$/.test(db.pathname))
      throw Error("Synthetic provider is restricted to disposable local databases");
  }
  const { code, revision, name, url, license, rightsReference, order } = config;
  const identity = { code, revision, name, url, license, rightsReference };
  const { row, receipt } = await inspectEngineeringSource(key);
  const permissions = [...storageGrants, ...config.access.uses];
  const source = await registerSource({
    ...identity,
    approvedUses: permissions,
    organizationId: config.access.organizationId,
  });
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('mechanic-knowledge-publication'))`;
    const current = await tx.mechanicKnowledgeSource.findUniqueOrThrow({ where: { id: source.id } });
    assertGrants(current, ...permissions);
    const currentHash = digest(row);
    const existing = await tx.mechanicAssertion.findUnique({
      where: { sourceId_digest: { sourceId: source.id, digest: currentHash } },
    });
    if (existing && existing.author !== author) throw Error("Assertion belongs to a different publication policy");
    if (action === "ROLLBACK" && existing?.status !== "SUPERSEDED")
      throw Error("Rollback requires a previously published superseded revision");
    if (existing?.status === "SUPERSEDED" && action !== "ROLLBACK") throw Error("Explicit rollback required");
    if (existing && ["REJECTED", "REVOKED"].includes(existing.status)) throw Error("Assertion was withdrawn");
    const peers = await tx.mechanicAssertion.findMany({
      where: {
        subject: row.subject,
        predicate: row.predicate,
        status: { in: ["PENDING", "APPROVED", "PUBLISHED"] },
        source: { active: true, OR: [{ organizationId: null }, { organizationId: current.organizationId }] },
      },
      include: { source: true },
    });
    const conflict = peers.some((p) => !p.affirmed || p.object !== row.object || p.statement !== row.statement);
    const status = conflict ? "QUARANTINED" : "PUBLISHED";
    const state = {
      status,
      reviewedAt: new Date(),
      reviewNote: JSON.stringify({ ...receipt, conflict }),
      publishedAt: conflict ? null : (existing?.publishedAt ?? new Date()),
    };
    if (!conflict) {
      const siblings = peers.filter(
        (p) =>
          p.id !== existing?.id &&
          p.source.code === config.code &&
          p.author === author &&
          p.status === "PUBLISHED",
      );
      if (action === "IMPORT" && siblings.some((p) => p.revision > order)) throw Error("Newer revision is active");
      await tx.mechanicAssertion.updateMany({
        where: { id: { in: siblings.map((p) => p.id) } },
        data: { status: "SUPERSEDED" },
      });
    }
    return tx.mechanicAssertion.upsert({
      where: { sourceId_digest: { sourceId: source.id, digest: currentHash } },
      create: { ...row, sourceId: source.id, author, digest: currentHash, revision: order, ...state },
      update: state,
    });
  });
}
