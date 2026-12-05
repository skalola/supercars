import { logTimePattern, readLogTime } from "./sampling-window";

export type LogIntervals = { gaps: number[]; speeds?: (number | null)[] };

// A comma may separate a timestamp from its RPM value or two whole rows.
// Consume each row before its separator and require all rows to share one format.
const speed = String.raw`(?:\d+(?:\.\d+)?\s*rpm|missing|blank|n\/a)`;
const rowPattern = new RegExp(String.raw`(?:(${speed}) at (${logTimePattern})|(?:at )?(${logTimePattern})(?:\s*[:,=]\s*(${speed}))?)(?=\s*(?:,|\band\b|->|$))`, "iy");
const separator = /\s*(?:,\s*(?:and\s+)?|\band\s+|->\s*)/iy;

type Stamp = NonNullable<ReturnType<typeof readLogTime>>;

// Subtract at the precision of the original timestamps. Subtracting absolute
// epoch seconds as floats can make a uniformly sampled log look irregular.
function elapsedSeconds(first: Stamp, second: Stamp) {
  const [a, af = ""] = first.decimal.split(".");
  const [b, bf = ""] = second.decimal.split(".");
  const places = Math.max(af.length, bf.length);
  const start = BigInt(a + af.padEnd(places, "0")) * BigInt(first.msPerUnit);
  const end = BigInt(b + bf.padEnd(places, "0")) * BigInt(second.msPerUnit);
  return Number(`${end - start}e-${places + 3}`);
}

export function readTimestampSequence(text: string, headerUnit?: string): LogIntervals | undefined {
  if (headerUnit) {
    // Bare numeric timestamps need the unit explicitly declared by the header.
    const times = text.split(/,\s+(?:and\s+)?|\s+and\s+/i);
    if (!times.every(time => /^\d+(?:\.\d+)?$/.test(time))) return;
    text = times.map(time => `${time} ${headerUnit}`).join(", ");
  }
  const gaps: number[] = [], speeds: (number | null)[] = [];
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
    const rawSpeed = row[1] ?? row[4];
    if (hasValues !== undefined && hasValues !== Boolean(rawSpeed)) return;
    hasValues = Boolean(rawSpeed);
    if (rawSpeed) {
      const rpm = /^\d/.test(rawSpeed) ? Number.parseFloat(rawSpeed) : null;
      if (rpm !== null && !Number.isFinite(rpm)) return;
      speeds.push(rpm);
    }
    cursor = rowPattern.lastIndex;
    if (cursor === text.length) break;
    separator.lastIndex = cursor;
    if (!separator.exec(text) || separator.lastIndex === text.length) return;
    cursor = separator.lastIndex;
  }
  if (gaps.length) return hasValues ? { gaps, speeds } : { gaps };
}
