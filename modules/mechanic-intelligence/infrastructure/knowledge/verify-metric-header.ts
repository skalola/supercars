import { createHash } from "node:crypto";
import { unit } from "mathjs";

// The caller supplies an independently pinned digest. This inspection alone
// grants no storage, publication or tenant permissions.
export function inspectMetricHeader(bytes: Buffer, expectedDigest: string) {
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (bytes.length > 4096 || sha256 !== expectedDigest) throw Error("Source differs from approved bytes");
  const lines = bytes.toString("utf8").split(/\r?\n/);
  const definitions = lines.flatMap((line, index) => line.startsWith("BOOST_UNITS_DEFINE_") ? [{ line, index }] : []);
  if (definitions.length !== 1) throw Error("Expected one supported conversion definition");
  const [{ line, index }] = definitions;
  const fields = /^BOOST_UNITS_DEFINE_BASE_UNIT_WITH_CONVERSIONS\(metric, (\w+), "(\w+)", "([A-Za-z]+)", ([\d.eE+-]+), si::(pressure|volume), \d+\);$/.exec(line);
  if (!fields || fields[1] !== fields[2]) throw Error("Unsupported conversion declaration");
  const [, name, , symbol, literal, dimension] = fields;
  const siUnit = dimension === "pressure" ? "Pa" : "m^3";
  const factor = Number(literal);
  if (!Number.isFinite(factor) || factor <= 0 || unit(1, symbol).toNumber(siUnit) !== factor)
    throw Error("Declared conversion disagrees with dimensional reference");
  return { name, symbol, dimension, siUnit, factor, sha256, line: index + 1, support: line };
}
