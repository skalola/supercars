import type { ConsumerGuidance } from "./consumer-guidance";

const displaySource = { label: "Freightliner example of an SPN/FMI fault display", href: "https://dtnacontent-dtna.prd.freightliner.com/content/dam/dtna-servicelit/dtna/pspdfs/f545000/f545601.pdf" };
const stopSource = { label: "Western Star 49X driver’s manual", href: "https://dtnacontent-dtna.prd.freightliner.com/content/dam/enterprise/documents/49X%20Drivers%20Manual_Techlit.pdf#page=45" };
const detroitSource = { label: "Detroit Diesel bulletin 17 TS-13", href: "https://static.nhtsa.gov/odi/tsbs/2017/MC-10189084-9999.pdf" };
const coveredEngineModels = new Set(["471927", "471933", "471934", "471935"]);
const pressureFindings = new Map([
  ["102/18", "Intake manifold pressure below range"],
  ["102/16", "Intake manifold pressure above range"],
  ["3464/16", "Intake manifold pressure above range in restricted mode"],
]);

function readScanFields(message: string) {
  return [...message.matchAll(/\b(SPN|FMI)\b[ \t]*(?:[:#=][ \t]*)?([+-]?[a-z0-9_]+(?:\.[a-z0-9_]+)*)?/gi)].map((match) => ({
    label: match[1].toUpperCase(),
    value: /^\d+$/.test(match[2] ?? "") ? Number(match[2]) : NaN,
    start: match.index,
    raw: match[0].trimEnd(),
  }));
}

export function startsNewJ1939Scan(message: string, previous: string) {
  const currentFields = readScanFields(message);
  const previousFields = readScanFields(previous);
  return ["SPN", "FMI"].every((label) => currentFields.some((field) => field.label === label))
    && previousFields.some(({ label, value }) => !currentFields.some((field) => field.label === label && field.value === value));
}

export function getJ1939Guidance(rawSymptom: string, rawFollowUp?: string): ConsumerGuidance | undefined {
  const message = [rawSymptom, rawFollowUp].filter(Boolean).join(". ");
  const fields = readScanFields(message);
  if (!fields.length) return undefined;

  const baseline = { urgency: "UNDETERMINED", sources: [displaySource] } as const;
  if (/\b(?:red stop (?:engine )?(?:light|lamp)|stop engine (?:warning|light|lamp)|dash (?:says|shows) ["“]?stop engine)\b/i.test(message)) return {
    urgency: "IMMEDIATE",
    title: "Pull over safely for a stop-engine warning",
    detail: "Pull over as soon as it is safe, shut down the engine, and arrange roadside assistance. Follow the instructions in the truck’s operator manual.",
    sources: [stopSource],
  };

  const spns = fields.filter(({ label }) => label === "SPN");
  const fmis = fields.filter(({ label }) => label === "FMI");
  if (fields.some(({ label, value }) => !Number.isInteger(value) || (label === "SPN" ? value < 1 || value > 524287 : value > 31))
    || new Set(spns.map(({ value }) => value)).size > 1 || new Set(fmis.map(({ value }) => value)).size > 1) return {
    ...baseline,
    title: "Confirm one SPN and FMI from the same scan entry",
    detail: "The numbers are incomplete, conflicting, or outside the expected range. Multiple scanner entries can belong to different control modules.",
    question: "Can you paste one complete fault line, including the reporting module and any warning message?",
  };

  const [spn] = spns;
  const [fmi] = fmis;
  if (!spn || !fmi) return {
    ...baseline,
    title: `Find the ${spn ? "FMI" : "SPN"} for ${(spn ?? fmi).raw}`,
    detail: "The SPN and FMI must come from the same scanner entry.",
    question: `What ${spn ? "FMI" : "SPN"} and reporting module appear on that fault line?`,
  };

  const [first, second] = [spn, fmi].sort((a, b) => a.start - b.start);
  const separator = message.slice(first.start + first.raw.length, second.start);
  const adjacent = /^[\s,;/–—-]*$/.test(separator);
  const fromFollowUp = first.start < rawSymptom.length && second.start >= rawSymptom.length;
  const scan = adjacent ? message.slice(first.start, second.start + second.raw.length) : `${spn.raw} / ${fmi.raw}`;
  const finding = pressureFindings.get(`${spn.value}/${fmi.value}`);
  const engineModel = [...new Set(message.match(/\b471\d{3}\b/g))];
  const hasDetroitScope = (adjacent || fromFollowUp) && /\bDD13\b/i.test(message) && /\bGHG\s*14\b/i.test(message)
    && engineModel.length === 1 && coveredEngineModels.has(engineModel[0])
    && /\b(?:MCM|motor control module)\b/i.test(message)
    && !/\b(?:GHG\s*(?:17|21)|EPA\s*(?:07|10)|DD1[56]|Cummins|PACCAR|Mack|ACM|CPC|TCM|ABS|ECM|(?:other|another|different) (?:control )?module)\b/i.test(message)
    && !/\b(?:not|maybe|possibly) (?:an? |the )?(?:MCM|motor control module|GHG\s*14|DD13)\b/i.test(message);
  if (finding && hasDetroitScope) return {
    urgency: "UNDETERMINED",
    title: `${scan} — ${finding}`,
    detail: "This fault reports a pressure condition. The code alone cannot establish which component, if any, needs replacement.",
    nextChecks: ["Save the complete scan and tell the shop when the warning occurred. Ask it to follow the Detroit troubleshooting guide for the reported code and engine model."],
    vehicleReferences: [{ ...detroitSource, applicability: `Matches the reported MCM and GHG14 DD13 engine model ${engineModel[0]}.`, missingDetails: [] }],
    sources: [],
  };

  return {
    ...baseline,
    title: `Identify the module for ${scan}`,
    detail: "I don’t have a verified definition for this scan entry and configuration. The engine and reporting controller determine which troubleshooting reference applies.",
    question: finding
      ? "What is the engine model number and emissions family, and which module reported the fault?"
      : "What truck and engine is this for, and what module or source address and description does the scan show?",
  };
}
