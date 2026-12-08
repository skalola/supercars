import { pulseCycle } from "./pulse-cycle";
import { logTimePattern, readLogTime } from "./sampling-window";
import { voltsFromReading } from "./voltage-reading";

export const pulsedLoadPattern = "(?:fuel pump|pump|blower(?: motor)?|cooling fan|fan|washer pump|wiper motor|headlamp|solenoid)";
const voltage = "[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)\\s*(?:mv|millivolts?|v|volts?)";
const level = `(${voltage}) for (${logTimePattern})`;
const waveform = new RegExp(`^across (?:the )?(${pulsedLoadPattern}) (?:the )?(?:scope|oscilloscope) (?:shows|showed|captured) (?:a )?(?:rectangular|two-level) (?:pwm )?waveform[:,] ${level} and ${level} (?:each|per) cycle$`);
const scopeLevels = new RegExp(`^(?:the )?(?:scope|oscilloscope) across (?:the )?(${pulsedLoadPattern}): (?:rectangular|two-level) (?:pwm|waveform), (low|high) (${voltage}), (low|high) (${voltage})$`);
const levelTime = /^(?:the )?(?:trace|waveform) (?:stayed|was) (high|low) for (\d+(?:\.\d+)?)% of each cycle$/;
const meterMinimum = new RegExp(`^(?:the |my |our )?(?:meter|dmm) minimum across (?:the )?(${pulsedLoadPattern}) was (${voltage}) during (?:that|the) same (?:stumble|cutout|event|dropout)$`);
const edges = new RegExp(`^on the same (?:trace|event capture) the falling edge was at (${logTimePattern}) and the recovery edge was at (${logTimePattern})$`);
const levelReply = new RegExp(`^(${voltage}) high, (${voltage}) low, (\\d+(?:\\.\\d+)?)% (high|low)$`);
const percentReply = /^(\d+(?:\.\d+)?)% (high|low)$/;
const meter = new RegExp(`^(?:the |my |our )?(?:meter|dmm) (?:averaged|showed an average of) (${voltage}) across (?:the )?(${pulsedLoadPattern})(?: during (?:the|that) (?:stumble|cutout|event|dropout))?$`);
const event = new RegExp(`^(during (?:that|the) same (?:stumble|cutout|event|dropout)|earlier|later) (?:the )?scope across (?:the )?(${pulsedLoadPattern}) (?:recorded|captured|showed) ${level}$`);
const symptom = new RegExp(`^(?:the |my )?(${pulsedLoadPattern}) (?:cuts out|cut out|stops|stopped) (?:briefly|intermittently)$`);
const requested = new RegExp(`^(?:the )?scan tool (?:requested|commanded|showed a request of) (\\d+(?:\\.\\d+)?)% (?:pwm|duty) for (?:the )?(${pulsedLoadPattern})$`);
const volts = (text: string) => {
  const v = voltsFromReading(text);
  return Number.isFinite(v) && Math.abs(v) <= 18 ? v : undefined;
};

export function readPulsedLoad(statements: string[], replyStarts: ReadonlySet<number>) {
  let device: string | undefined, mean: number | undefined, command: number | undefined;
  let minimum: number | undefined, widthMs: number | undefined;
  let bounds: { high: number; low: number } | undefined;
  let capture: { volts: number; duration: string; sameEvent: boolean } | undefined;
  let cycle: ReturnType<typeof pulseCycle>;
  // Only shorten a device name after its full name was established.
  function binds(label: string) {
    if (!device) device = label;
    return device === label || (label === "pump" && device.endsWith(" pump"))
      || (label === "fan" && device.endsWith(" fan")) || (label === "blower" && device === "blower motor");
  }
  for (const [index, line] of statements.entries()) {
    const complaint = symptom.exec(line);
    if (complaint && binds(complaint[1])) continue;
    const average = meter.exec(line);
    if (average && mean === undefined && binds(average[2])) {
      mean = volts(average[1]);
      if (mean === undefined) return;
      continue;
    }
    const target = requested.exec(line);
    if (target && command === undefined && binds(target[2])) {
      command = Number(target[1]);
      if (command > 100) return;
      continue;
    }
    const min = meterMinimum.exec(line);
    if (min && minimum === undefined && binds(min[1])) {
      minimum = volts(min[2]);
      if (minimum === undefined) return;
      continue;
    }
    const times = edges.exec(line);
    if (times && widthMs === undefined && (minimum !== undefined || capture?.sameEvent || mean !== undefined)) {
      const start = readLogTime(times[1])?.seconds, end = readLogTime(times[2])?.seconds;
      if (start === undefined || end === undefined || end <= start) return;
      if (!capture || capture.sameEvent) widthMs = 1000 * (end - start);
      if (widthMs !== undefined && !Number.isFinite(widthMs)) return;
      continue;
    }
    const levels = scopeLevels.exec(line);
    if (levels && !bounds && !cycle && binds(levels[1])) {
      const a = volts(levels[3]), b = volts(levels[5]);
      if (a === undefined || b === undefined || levels[2] === levels[4]) return;
      bounds = levels[2] === "high" ? { high: a, low: b } : { high: b, low: a };
      if (bounds.high <= bounds.low) return;
      continue;
    }
    const shorthand = replyStarts.has(index) && command !== undefined && !bounds && !cycle && levelReply.exec(line);
    if (shorthand) {
      const high = volts(shorthand[1]), low = volts(shorthand[2]), share = Number(shorthand[3]) / 100;
      if (high === undefined || low === undefined) return;
      cycle = pulseCycle(high, low, shorthand[4] === "high" ? share : 1 - share);
      if (!cycle) return;
      continue;
    }
    const short = replyStarts.has(index) && percentReply.exec(line);
    const fraction = levelTime.exec(line) ?? (short ? [line, short[2], short[1]] : undefined);
    if (fraction && bounds && !cycle) {
      const share = Number(fraction[2]) / 100;
      cycle = pulseCycle(bounds.high, bounds.low, fraction[1] === "high" ? share : 1 - share);
      if (!cycle) return;
      continue;
    }
    const trace = event.exec(line);
    if (trace && !capture && binds(trace[2])) {
      const v = volts(trace[3]), duration = readLogTime(trace[4]);
      if (v === undefined || !duration?.seconds) return;
      capture = { volts: v, duration: trace[4], sameEvent: trace[1].startsWith("during") };
      continue;
    }
    const wave = waveform.exec(line);
    if (!wave || cycle || bounds || !binds(wave[1])) return;
    const v1 = volts(wave[2]), v2 = volts(wave[4]);
    const t1 = readLogTime(wave[3])?.seconds, t2 = readLogTime(wave[5])?.seconds;
    if (v1 === undefined || v2 === undefined || !t1 || !t2 || !Number.isFinite(t1 + t2)) return;
    cycle = pulseCycle(Math.max(v1, v2), Math.min(v1, v2), (v1 > v2 ? t1 : t2) / (t1 + t2));
    if (!cycle) return;
  }
  if (!device) return;
  return { device, mean, command, bounds, capture, cycle, minimum, widthMs };
}
