import { logTimePattern, readLogTime } from "./sampling-window";

export type LogIntervals = { gaps: number[]; values?: (number | null)[] };

// A comma may separate a timestamp from its reading or two whole rows.
// Consume each row before its separator and require all rows to share one format.
function rowWithUnit(unit: string) {
  const value = String.raw`(?:\d+(?:\.\d+)?\s*${unit}|missing|blank|n\/a)`;
  return new RegExp(String.raw`(?:(${value}) at (${logTimePattern})|(?:at )?(${logTimePattern})(?:\s*[:,=]\s*(${value}))?)(?=\s*(?:,|\/|\band\b|->|$))`, "iy");
}
const rowsByUnit = { rpm: rowWithUnit("rpm"), "%": rowWithUnit("%") };
const separator = /\s*(?:,\s*(?:and\s+)?|\/\s*|\band\s+|->\s*)/iy;

type Stamp = NonNullable<ReturnType<typeof readLogTime>>;

// Subtract at the precision of the original timestamps. Subtracting absolute
// epoch seconds as floats can make a uniformly sampled log look irregular.
export function elapsedSeconds(first: Stamp, second: Stamp) {
  const [a, af = ""] = first.decimal.split(".");
  const [b, bf = ""] = second.decimal.split(".");
  const places = Math.max(af.length, bf.length);
  const start = BigInt(a + af.padEnd(places, "0")) * BigInt(first.msPerUnit);
  const end = BigInt(b + bf.padEnd(places, "0")) * BigInt(second.msPerUnit);
  return Number(`${end - start}e-${places + 3}`);
}

export function readTimestampSequence(text: string, headerUnit?: string, valueUnit: keyof typeof rowsByUnit = "rpm"): LogIntervals | undefined {
  if (headerUnit) {
    // Bare numeric timestamps need the unit explicitly declared by the header.
    const times = text.split(/,\s*(?:and\s+)?|\s+and\s+|\s+\/\s+/i);
    if (!times.every(time => /^\d+(?:\.\d+)?$/.test(time))) return;
    text = times.map(time => `${time} ${headerUnit}`).join(", ");
  }
  const rowPattern = rowsByUnit[valueUnit];
  const gaps: number[] = [], values: (number | null)[] = [];
  let cursor = 0;
  let previous: Stamp | undefined;
  let hasValues: boolean | undefined;
  while (cursor < text.length) {
    rowPattern.lastIndex = cursor;
    const row = rowPattern.exec(text);
    if (!row) return;
    const stamp = readLogTime(row[2] ?? row[3]);
    if (!stamp) return;
    if (previous) {
      const elapsed = elapsedSeconds(previous, stamp);
      if (!Number.isFinite(elapsed) || elapsed <= 0) return;
      gaps.push(elapsed);
    }
    previous = stamp;
    const rawValue = row[1] ?? row[4];
    if (hasValues !== undefined && hasValues !== Boolean(rawValue)) return;
    hasValues = Boolean(rawValue);
    if (rawValue) {
      const value = /^\d/.test(rawValue) ? Number.parseFloat(rawValue) : null;
      if (value !== null && !Number.isFinite(value)) return;
      values.push(value);
    }
    cursor = rowPattern.lastIndex;
    if (cursor === text.length) break;
    separator.lastIndex = cursor;
    if (!separator.exec(text) || separator.lastIndex === text.length) return;
    cursor = separator.lastIndex;
  }
  if (gaps.length) return hasValues ? { gaps, values } : { gaps };
}
