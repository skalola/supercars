import { readLogTime } from "./sampling-window";
import { elapsedSeconds } from "./timestamp-sequence";
import { voltsFromReading } from "./voltage-reading";

// Blank rows retain their timestamps, but cannot bound a gap in voltage coverage.
export function readVoltageRows(body: string, timeUnit: string) {
  const row = /^(\d+(?:\.\d+)?)\s*[:=]\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+)\s*(?:mv|millivolts?|v|volts?)|blank|missing|n\/a)$/i;
  const gaps: number[] = [];
  let previous: ReturnType<typeof readLogTime>, lastValid: typeof previous;
  let valid = 0, missing = 0, trailingMissing = false, leadingMissing = false;
  let minimum: number | undefined;
  for (const field of body.split(/,\s*(?:and )?|\s+and\s+/)) {
    const match = row.exec(field);
    if (!match) return;
    const stamp = readLogTime(match[1] + " " + timeUnit);
    if (!stamp || (previous && !(elapsedSeconds(previous, stamp) > 0))) return;
    previous = stamp;
    trailingMissing = /^(?:blank|missing|n\/a)$/i.test(match[2]);
    if (trailingMissing) {
      missing++;
      if (!valid) leadingMissing = true;
      continue;
    }
    const voltage = voltsFromReading(match[2]);
    if (!Number.isFinite(voltage)) return;
    minimum = Math.min(minimum ?? voltage, voltage);
    if (lastValid) gaps.push(elapsedSeconds(lastValid, stamp));
    lastValid = stamp;
    valid++;
  }
  return { gaps, valid, missing, minimum, openBoundary: leadingMissing || trailingMissing };
}
