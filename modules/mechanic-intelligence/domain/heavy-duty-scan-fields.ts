export function readHeavyDutyScanFields(message: string) {
  return [...message.matchAll(/\b(SPN|MID|PID|SID|PPID|PSID|FMI)\b[ \t]*(?:[:#=][ \t]*)?([+-]?[a-z0-9_]+(?:\.[a-z0-9_]+)*)?/gi)].map((match) => ({
    label: match[1].toUpperCase(),
    value: /^\d+$/.test(match[2] ?? "") ? Number(match[2]) : NaN,
    start: match.index,
    raw: match[0].trimEnd(),
  }));
}

export function isLegacyComponentField(label: string) {
  return label === "PID" || label === "SID" || label === "PPID" || label === "PSID";
}

export function startsNewHeavyDutyScan(message: string, previous: string) {
  const currentFields = readHeavyDutyScanFields(message);
  const previousFields = readHeavyDutyScanFields(previous);
  const has = (label: string) => currentFields.some((field) => field.label === label);
  const modern = has("SPN");
  const legacy = has("MID") && currentFields.some(({ label }) => isLegacyComponentField(label));
  return has("FMI") && modern !== legacy
    && previousFields.some(({ label, value }) => !currentFields.some((field) => field.label === label && field.value === value));
}
