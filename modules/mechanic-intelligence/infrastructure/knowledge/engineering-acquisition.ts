import { publishVerifiedAssertion } from "./publish-verified-assertion";
import { createHash } from "node:crypto";
import { open } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { calculateEngineering } from "../../domain/engineering-tools";
import { assertGrants, normalized } from "./contracts";
import { registerSource } from "./workflow";

const storageGrants = ["STORE", "INTERNAL_KNOWLEDGE_REVIEW"];
const publicEngineeringUse = {
  organizationId: null as string | null,
  uses: ["B2B_API", "CONSUMER_DISPLAY", "PROVIDER_CONTEXT"],
};
const commit = "45787015dd8c11653eb988260acf05c4af9d42e5";
function boostHeader(code: string, file: string, sha: string, family = "metric") {
  return {
    code,
    revision: commit,
    access: publicEngineeringUse,
    name: "Boost.Units",
    license: "BSL-1.0",
    rightsReference: "https://www.boost.org/LICENSE_1_0.txt",
    url: `https://github.com/boostorg/units/blob/${commit}/include/boost/units/base_units/${family}/${file}`,
    path: "data/mechanic-manuals/boost-units/" + file,
    sha,
    order: 1,
  };
}
const synthetic = {
  code: "synthetic-bench-metrology",
  access: {
    organizationId: null as string | null,
    uses: ["B2B_API", "CONSUMER_DISPLAY", "PROVIDER_CONTEXT"],
  },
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
  "boost-yard": boostHeader(
    "boost-units-length",
    "yard.hpp",
    "4560582ca7cfa0d19902f50440d03155b882ed02569f659a398b62c935ce4c1f",
    "imperial",
  ),
  "boost-celsius": boostHeader(
    "boost-units-temperature",
    "conversions.hpp",
    "43441a903bf04503b4d40c96c46b650ce9b56390195bae83be7668fa2ade767f",
    "temperature",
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
export function isEngineeringSourceKey(key: string | undefined): key is EngineeringSourceKey {
  return !!key && Object.hasOwn(manifest, key);
}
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
  if (key === "boost-yard" || key === "boost-celsius") {
    const thermal = key === "boost-celsius";
    const line = lines.findIndex((text) =>
      thermal
        ? text.includes(
            "BOOST_UNITS_DEFINE_CONVERSION_OFFSET(boost::units::si::kelvin_base_unit, boost::units::temperature::celsius_base_unit",
          )
        : text.startsWith("BOOST_UNITS_DEFINE_BASE_UNIT_WITH_CONVERSIONS(imperial, yard,"),
    );
    const support = lines.slice(thermal ? line - 1 : line, line + 1).join("\n");
    const value = thermal
      ? /double, (-[\d.]+)\);/.exec(support)?.[1]
      : /"yd", ([\d.]+), si::meter_base_unit/.exec(support)?.[1];
    if (!value || (thermal && !support.includes("one, make_one()")))
      throw Error("Unsupported source definition");
    const from = thermal ? "K" : "yd",
      to = thermal ? "°C" : "m";
    const factor = thermal ? 1 : Number(value),
      offset = thermal ? Number(value) : 0;
    for (const input of [0, 1, 300]) {
      const checked = calculateEngineering("convert", [{ value: input, unit: from }], to);
      if (!checked.ok || checked.value !== Number((input * factor + offset).toPrecision(9))) {
        throw Error("Source disagrees with dimensional calculation");
      }
    }
    const locator = source.url + "#L" + (thermal ? line : line + 1);
    const row = normalized({
      subject: thermal ? "principle:kelvin-temperature-conversion" : "principle:yard-length-conversion",
      predicate: "PRODUCES",
      object: thermal ? "quantity:temperature-celsius" : "quantity:length-metres",
      scope: "general",
      statement: thermal
        ? `For an absolute temperature convert kelvins to degrees Celsius by adding ${offset}.`
        : `One yard of length equals ${factor} metres.`,
      conditions: [
        thermal
          ? "Absolute temperature only. Exclude temperature intervals."
          : "Standalone length conversion only.",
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
        scale: { from, to, factor, offset },
        sourceBacked: true,
        computationallyVerified: true,
        machineEvaluated: false,
        independentlyCorroborated: false,
        technicianConfirmed: false,
        outcomeVerified: false,
      },
    };
  }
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
    subject: publicHeader
      ? `principle:${macro![1]}-${dimension}-conversion`
      : "principle:bench-pressure-units",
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
    const current = await tx.mechanicKnowledgeSource.findUniqueOrThrow({
      where: { id: source.id },
    });
    assertGrants(current, ...permissions);
    return publishVerifiedAssertion(tx, current, row, receipt, author, order, action);
  });
}
