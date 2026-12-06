import { readVoltageRows } from "./voltage-log-rows";
import { pulsedLoadPattern } from "./pulsed-load-observations";
import { logTimePattern, logTimeUnit, readLogTime, readSamplePeriodSeconds } from "./sampling-window";
import { readTimestampSequence } from "./timestamp-sequence";

const channel = `(?:the )?(${pulsedLoadPattern})`;
const instrument = "(?:the |my |our )?(?:logger|recorder|scope|oscilloscope)";
const rate = "(?:\\d+(?:\\.\\d+)?\\s*(?:khz|hz|ks/s|s/s|samples per second))";
const incident = "(?:stumble|cutout|flicker|symptom|event)";
const during = `(?: (?:throughout|during) (?:the|that) ${incident})`;
const saved = new RegExp(`^across ${channel},? ${instrument} (?:saved|recorded) (?:raw|instantaneous) voltage samples (at ${rate}|every ${logTimePattern})(${during})?$`);
const configured = new RegExp(`^${instrument} was (?:set|configured) to (${rate}) for ${channel} voltage channel$`);
const stamps = new RegExp(`^across ${channel},? consecutive raw voltage samples(${during})? were at (.+)$`);
const means = new RegExp(`^across ${channel},? ${instrument} (?:saved|recorded) (?:one|a) (?:mean|average) voltage every (${logTimePattern})(${during})?$`);
const card = new RegExp(`^(?:(?:job card|shop note|export): )?${channel} raw voltage timestamps \\((${logTimeUnit})\\)(${during})?: (.+)$`);
const table = new RegExp(`^(?:(?:job card|shop note|export): )?${channel} voltage log(${during})? \\((${logTimeUnit})\\): (.+)$`);
const display = new RegExp(`^(?:the |my |our )?(?:meter )?display (?:updated|refreshed) at (${rate}) across ${channel}(${during})?$`);
const ended = new RegExp(`^(?:the )?(?:recording|capture) (?:ended before|started after) (?:the|that) ${incident}$`);
const allNormal = /^(?:all|the) (?:saved )?(?:samples|rows|points) (?:looked|were|stayed) normal$/;

function secondsPerSample(cadence: string) {
  const hz = cadence.replace(/^at /, "").match(/^(\d+(?:\.\d+)?)\s*(khz|hz|ks\/s|s\/s|samples per second)$/);
  if (hz) {
    const perSecond = Number(hz[1]) * (hz[2].startsWith("k") ? 1000 : 1);
    if (!Number.isFinite(perSecond) || perSecond <= 0) return;
    return 1 / perSecond;
  }
  return readSamplePeriodSeconds(cadence);
}

export function readVoltageCapture(lines: string[], replyStarts: ReadonlySet<number>, needsDuration: boolean) {
  let device: string | undefined, setting: number | undefined, period: number | undefined, rowSpacing: number | undefined;
  let gaps: number[] | undefined;
  let rows: ReturnType<typeof readVoltageRows>, refresh: number | undefined;
  let durationReply: number | undefined;
  let outside = false, aligned = false, partial = false;
  for (const [index, line] of lines.entries()) {
    if (needsDuration && durationReply === undefined && replyStarts.has(index)) {
      const stated = readLogTime(line);
      if (stated) { durationReply = stated.seconds; continue; }
    }
    if (replyStarts.has(index) && line === "the raw samples covered the symptom") { aligned = true; continue; }
    if (replyStarts.has(index) && line === "the raw samples did not cover the whole symptom") { partial = true; continue; }
    if (replyStarts.has(index) && !gaps && !rows && (setting || refresh)) {
      const reply = readTimestampSequence(line);
      if (reply && !reply.values) { gaps = reply.gaps; aligned = true; continue; }
    }
    if (allNormal.test(line)) continue;
    if (ended.test(line)) { outside = true; continue; }
    const setup = configured.exec(line), raw = saved.exec(line), times = stamps.exec(line), mean = means.exec(line);
    const savedTimes = card.exec(line), savedRows = table.exec(line), screen = display.exec(line);
    const name = savedTimes?.[1] ?? savedRows?.[1] ?? screen?.[2] ?? setup?.[2] ?? raw?.[1] ?? times?.[1] ?? mean?.[1];
    if (!name || (device && name !== device)) return;
    device = name;
    if (savedTimes && !gaps && !rows) {
      gaps = readTimestampSequence(savedTimes[4], savedTimes[2])?.gaps;
      if (!gaps) return;
      aligned ||= Boolean(savedTimes[3]);
    } else if (savedRows && !gaps && !rows) {
      rows = readVoltageRows(savedRows[4], savedRows[3]);
      if (!rows) return;
      gaps = rows.gaps;
      aligned ||= Boolean(savedRows[2]);
    } else if (screen && refresh === undefined) {
      refresh = secondsPerSample(screen[1]);
      if (!refresh) return;
    } else if (setup && setting === undefined) setting = secondsPerSample(setup[1]);
    else if (raw && period === undefined) {
      period = secondsPerSample(raw[2]);
      if (!period) return;
      aligned ||= Boolean(raw[3]);
    } else if (times && !gaps) {
      const sequence = readTimestampSequence(times[3]);
      if (!sequence || sequence.values) return;
      gaps = sequence.gaps;
      aligned ||= Boolean(times[2]);
    } else if (mean && rowSpacing === undefined) {
      rowSpacing = readLogTime(mean[2])?.seconds;
      if (!rowSpacing) return;
      aligned ||= Boolean(mean[3]);
    } else return;
    if (setup && !setting) return;
  }
  if (!device || (outside && aligned) || (rowSpacing !== undefined && (period || gaps))) return;
  return { device, setting, period, rowSpacing, gaps, aligned, outside, partial, rows, refresh, durationReply };
}
