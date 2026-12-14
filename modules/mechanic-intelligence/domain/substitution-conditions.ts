export const conditionAxes = "pressure|temperature|load|speed|rpm|gear|flow|voltage|setpoint|duty cycle|frequency|command|level";
export const referredAxes = new RegExp("\\b(?:same|identical|matched|original|that) (?:[a-z-]+ ){0,2}?(" +
  conditionAxes + ")(?: and (?:[a-z-]+ ){0,2}?(" + conditionAxes + "))?\\b", "gi");
export const unrecordedAxes = new RegExp("\\b(" + conditionAxes +
  ")\\b[^.;!?]{0,20}\\bnot (?:recorded|measured|reported)\\b", "gi");

export function conditions(clause: string) {
  const point: Record<string, string> = {};
  const rpm = [...new Set([...clause.matchAll(/\b(\d+(?:\.\d+)?)\s*rpm\b/gi)].map(match => String(Number(match[1]))))];
  if (rpm.length === 1) point.rpm = rpm[0];
  if (rpm.length > 1) return null;
  const speed = [...new Set([...clause.matchAll(/\b(\d+(?:\.\d+)?)\s*(mph|km\/h|kph)\b/gi)].map(match =>
    String(Number(match[1]) * (match[2].toLowerCase() === "mph" ? 1.609344 : 1))))];
  if (speed.length === 1) point.speed = speed[0];
  if (speed.length > 1) return null;
  const voltages = [...new Set([...clause.matchAll(/\b(\d+(?:\.\d+)?)\s*(volts?|mv|v)\b/gi)]
    .map(match => String(Number(match[1]) * (match[2].toLowerCase() === "mv" ? 0.001 : 1))))];
  if (voltages.length === 1) point.voltage = voltages[0];
  if (voltages.length > 1) return null;
  const frequencies = [...new Set([...clause.matchAll(/\b(\d+(?:\.\d+)?)\s*(khz|hz)\b/gi)]
    .map(match => String(Number(match[1]) * (match[2].toLowerCase() === "khz" ? 1000 : 1))))];
  if (frequencies.length === 1) point.frequency = frequencies[0];
  if (frequencies.length > 1) return null;
  const dutyCycles = [...new Set([...clause.matchAll(/\b(?:(\d+(?:\.\d+)?)\s*%\s+duty cycle|duty cycle\s+(?:of\s+|at\s+)?(\d+(?:\.\d+)?)\s*%)/gi)]
    .map(match => String(Number(match[1] ?? match[2]))))];
  if (dutyCycles.length === 1) point["duty cycle"] = dutyCycles[0];
  if (dutyCycles.length > 1) return null;
  const commands = [...new Set([...clause.matchAll(/\b(?:(\d+(?:\.\d+)?)\s*%\s+|(quarter|half|full)\s+)command\b/gi)]
    .map(match => match[1] ? String(Number(match[1])) : String({ quarter: 25, half: 50, full: 100 }[match[2].toLowerCase() as "quarter" | "half" | "full"])))];
  if (commands.length === 1) point.command = commands[0];
  if (commands.length > 1) return null;
  for (const [axis, pattern] of [
    ["temperature", /\b(cold|warm|hot|room temperature)\b/gi],
    ["operation", /\b(idle|cranking|cruise|acceleration)\b/gi],
    ["load", /\b(no load|unloaded|light load|full load|under load|loaded)\b/gi],
  ] as const) {
    const values = [...new Set([...clause.matchAll(pattern)].map(match =>
      match[0].toLowerCase().replace(/^no load$/, "unloaded").replace(/^under load$/, "loaded")))];
    if (values.length === 1) point[axis] = values[0];
    if (values.length > 1) return null;
  }
  return point;
}

export function changedConditionAxes(before: string, retest: string) {
  const original = conditions(before);
  const repeated = conditions(retest);
  const numericOrCategorical = Object.keys(original ?? {}).filter(axis =>
    repeated?.[axis] && original?.[axis] !== repeated[axis]);
  const relative = new RegExp("\\b(?:different|changed|higher|lower|heavier|lighter|greater|less|more) (?:recorded |actual |commanded |fluid |supply )?(" +
    conditionAxes + ")\\b", "gi");
  const temperatureRelative = /\b(?:colder|cooler|warmer|hotter) (?:test |bench |ambient |fluid |oil |coolant )?(?:temperature|fixture|assembly|environment|conditions?|run)\b/i.test(retest);
  return [...new Set([...numericOrCategorical, ...(temperatureRelative ? ["temperature"] : []),
    ...[...retest.matchAll(relative)].map(match => match[1].toLowerCase())])];
}

export function hasMatchedNamedAxes(before: string, after: string) {
  const requested = [...before.matchAll(referredAxes)].flatMap(match => match.slice(1).filter(Boolean))
    .map(axis => axis.toLowerCase());
  const matched = new Set([...after.matchAll(referredAxes)].flatMap(match => match.slice(1).filter(Boolean))
    .map(axis => axis.toLowerCase()));
  return requested.length > 0 && requested.every(axis => matched.has(axis));
}
