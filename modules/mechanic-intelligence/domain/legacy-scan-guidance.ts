import type { ConsumerGuidance } from "./consumer-guidance";
import { isLegacyComponentField, readHeavyDutyScanFields } from "./heavy-duty-scan-fields";

const mackSource = { label: "Mack field service bulletin 293-007", href: "https://static.nhtsa.gov/odi/tsbs/2012/SB-10044962-1193.pdf" };
const prevostSource = { label: "Prevost maintenance information MI20-07", href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10179417-0001.pdf#page=4" };

export function getLegacyScanGuidance(rawSymptom: string, rawFollowUp?: string): ConsumerGuidance | undefined {
  const message = [rawSymptom, rawFollowUp].filter(Boolean).join(". ");
  const fields = readHeavyDutyScanFields(message);
  const mids = fields.filter(({ label }) => label === "MID");
  const components = fields.filter(({ label }) => isLegacyComponentField(label));
  const fmis = fields.filter(({ label }) => label === "FMI");
  const legacy = mids.some(({ value, raw }) => (value >= 128 && value <= 255) || /^MID\b/.test(raw))
    || components.some(({ label, value, raw }) => label !== "PID" && (Number.isFinite(value) || /^[PS]+ID\b/.test(raw)))
    || (components.length > 0 && fmis.length > 0);
  if (!legacy) return undefined;

  const baseline = { urgency: "UNDETERMINED", sources: [] } as const;
  const copyScan = "What is the full fault entry, including the MID, PID or SID (including any P prefix), and FMI?";
  if (fields.some(({ label }) => label === "SPN")) return {
    ...baseline,
    title: "Choose one heavy-duty fault entry",
    detail: "The scan includes both an SPN and legacy fields. Interpret each entry in its original format.",
    question: copyScan,
  };

  const conflicting = [mids, components, fmis].some((group) => new Set(group.map(({ label, value }) => `${label}/${value}`)).size > 1);
  if (conflicting || fields.some(({ label, value }) => !Number.isInteger(value) || value < 0
    || (label === "MID" ? value < 128 || value > 255 : label === "FMI" ? value > 31 : value > 999))) return {
    ...baseline,
    title: "Confirm one complete legacy fault entry",
    detail: "The scan fields are invalid or point to multiple entries. The module and identifier type are both needed to check the fault.",
    question: copyScan,
  };

  const [mid] = mids;
  const [component] = components;
  const [fmi] = fmis;
  if (!mid || !component || !fmi) return {
    ...baseline,
    title: "Complete the legacy fault entry",
    detail: "The MID identifies the reporting module. The PID or SID and the FMI identify what it reported.",
    question: copyScan,
  };

  const ordered = [mid, component, fmi].sort((a, b) => a.start - b.start);
  const sameEntry = ordered.slice(1).every((field, index) => {
    const previous = ordered[index];
    if (previous.start < rawSymptom.length && field.start >= rawSymptom.length) return true;
    return /^[\s,;/–—-]*$/.test(message.slice(previous.start + previous.raw.length, field.start));
  });
  if (!sameEntry) return {
    ...baseline,
    title: "Confirm the fields belong to one fault entry",
    detail: "A module number and a failure mode can appear in different entries on the same report.",
    question: copyScan,
  };

  const first = ordered[0];
  const last = ordered[2];
  const scan = last.start < rawSymptom.length || first.start >= rawSymptom.length
    ? message.slice(first.start, last.start + last.raw.length)
    : ordered.map(({ raw }) => raw).join(" / ");

  if (mid.value === 128 && component.label === "PID" && component.value === 411 && [3, 5, 12].includes(fmi.value)) {
    const models = [...new Set(message.toUpperCase().match(/\b(?:CHU|CXU|GU|MRU)\b/g))];
    const engines = new Set(message.toUpperCase().match(/\bMP\d+\b/g));
    const emissions = new Set(message.toUpperCase().match(/\bEPA[ \t]*\d+\b/g)?.map((value) => value.replace(/[ \t]/g, "")));
    if (/\bMack\b/i.test(message) && models.length === 1 && engines.size === 1 && engines.has("MP8")
      && emissions.size === 1 && emissions.has("EPA2007") && /\b(?:North America(?:n)?|U\.S\. market|US market|Canada|Canadian market)\b/i.test(message)
      && !/\b(?:Australia(?:n)?|Volvo|Prevost|(?:not|maybe|possibly) (?:a |the )?(?:Mack|MP8|EPA))\b/i.test(message)) return {
      ...baseline,
      title: `${scan} — EGR differential pressure sensor signal fault`,
      detail: "Mack identifies worn connector contacts as one possible source of an unreliable signal for this configuration.",
      nextChecks: ["Share the full scan with a shop and ask it to inspect the connector and verify the signal before replacing components."],
      vehicleReferences: [{ ...mackSource, applicability: `Matches the reported North American Mack ${models[0]} with an EPA2007 MP8 engine.`, missingDetails: [] }],
    };
    return {
      ...baseline,
      title: `Check applicability for ${scan}`,
      detail: "The available reference covers specific Mack models and one engine emissions family.",
      question: "What are the truck make and model, engine, emissions label, and original market?",
    };
  }

  if (mid.value === 188 && component.label === "SID" && component.value === 107 && fmi.value === 2) {
    const units = [...new Set(message.toUpperCase().match(/\bL-\d{4}\b/g))];
    if (/\bPrevost\b/i.test(message) && /\bTPMS Lite\b/i.test(message) && units.length === 1
      && ["L-0909", "L-6516", "L-7684"].includes(units[0])
      && !/\b(?:Mack|(?:not|maybe|possibly) (?:a |the )?(?:Prevost|TPMS Lite))\b/i.test(message)) return {
      ...baseline,
      title: `${scan} — Tire pressure monitoring sensor not responding`,
      detail: "The Prevost bulletin directs technicians to the accompanying fault to narrow down the monitoring problem.",
      nextChecks: ["Record the accompanying TPMS fault and share both entries with the shop. If the vehicle is safely parked, check tire pressures using the operator manual."],
      vehicleReferences: [{ ...prevostSource, applicability: `Matches the reported Prevost TPMS Lite installation on unit ${units[0]}.`, missingDetails: [] }],
    };
    return {
      ...baseline,
      title: `Check applicability for ${scan}`,
      detail: "The available reference covers specific Prevost vehicles with TPMS Lite.",
      question: "What is the coach make and unit identifier, and does it have TPMS Lite?",
    };
  }

  return {
    ...baseline,
    title: `Identify the vehicle for ${scan}`,
    detail: "I don’t have a verified definition for this exact module, identifier type, and failure mode.",
    question: "What is the vehicle make and model, and what description appears next to this entry?",
  };
}
