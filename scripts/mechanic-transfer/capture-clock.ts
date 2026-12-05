// Offline transport check for a timezone-unspecified wall-clock column. Never attach a physical observation.
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { CsvError, parse } from "csv-parse";
import { actuatorCapture, assessActuatorCapture } from "@/modules/mechanic-intelligence/domain/actuator-capture";

async function main() {
  const [file, column, ...extra] = process.argv.slice(2);
  if (!file || !column || extra.length) throw new Error("Supply a local CSV and its wall-clock column.");
  const source = createReadStream(file);
  const hash = createHash("sha256");
  let bytes = 0;
  const parser = parse({ bom: true, max_record_size: 64 * 1024, columns: (headers: string[]) => {
    if (headers.filter(h => h === column).length !== 1) throw new Error("The clock column must occur exactly once.");
    return headers;
  } });
  source.on("data", chunk => {
    bytes += chunk.length;
    if (bytes > 8 * 1024 * 1024) source.destroy(new Error("CSV exceeds the 8 MiB review limit."));
    else hash.update(chunk);
  });
  source.on("error", error => parser.destroy(error));
  const bins = new Map<string, Set<string>>();
  let rows = 0, subMillisecondRows = 0, accepted = 0;
  let firstSecond: number | undefined;
  const base = { version: 1, vehicleRef: "clock-review", captureId: "relative-time-replay", actuatorId: "clock-fixture", question: "POSITION" };
  const channel = { actuatorId: base.actuatorId, channelId: "export-column", originId: null, role: "UNKNOWN" };
  try {
    for await (const row of source.pipe(parser)) {
      const match = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d:\d\d)\.(\d{3,9})$/.exec(row[column]);
      if (!match) throw new Error("Expected a local date and time with 3–9 fractional digits.");
      const second = match[1] + "T" + match[2];
      const tick = Date.parse(second + "Z");
      if (!Number.isFinite(tick) || new Date(tick).toISOString().slice(0, 19) !== second) throw new Error("Invalid calendar time.");
      firstSecond ??= tick;
      const at = new Date(Date.UTC(2000, 0, 1) + tick - firstSecond).toISOString().slice(0, 19) + "." + match[3] + "Z";
      const bucket = at.slice(0, 23);
      if (!bins.has(bucket)) bins.set(bucket, new Set());
      bins.get(bucket)!.add(at);
      rows++;
      if (/[1-9]/.test(match[3].slice(3))) subMillisecondRows++;
      const input = actuatorCapture.safeParse({ ...base, at, samples: [{ ...channel, at }] });
      if (input.success && assessActuatorCapture(input.data).decision === "IDENTIFY_SOURCES") accepted++;
    }
  } finally { source.destroy(); }
  if (!rows) throw new Error("No timestamped rows.");
  const collisions = [...bins.values()].filter(times => times.size > 1);
  let separated = 0;
  for (const times of collisions) {
    const sorted = [...times].sort();
    // Keep each request bounded to two samples even in a high-frequency trace.
    if (sorted.slice(1).every((later, i) => {
      const at = sorted[i];
      const input = actuatorCapture.safeParse({ ...base, at, samples: [{ ...channel, at }, { ...channel, at: later }] });
      return input.success && assessActuatorCapture(input.data).selectedSamples === 1;
    })) separated++;
  }
  console.log(JSON.stringify({ sha256: hash.digest("hex"), rows, subMillisecondRows, millisecondBuckets: bins.size,
    collisionBuckets: collisions.length, acceptedWithUnknownOrigin: accepted, collisionsKeptSeparate: separated,
    clock: "synthetic UTC origin; original fractional digits", physicalObservations: 0 }, null, 2));
}
main().catch(error => {
  // Parser diagnostics can contain cell contents. Only report their error code.
  console.error(error instanceof CsvError ? error.code : error instanceof Error ? error.message : "Clock replay failed.");
  process.exitCode = 1;
});
