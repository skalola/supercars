import type { ConsumerGuidance } from "./consumer-guidance";
import { resolveJ1939Reference } from "./j1939-references";

const displaySource = { label: "Freightliner example of an SPN/FMI fault display", href: "https://dtnacontent-dtna.prd.freightliner.com/content/dam/dtna-servicelit/dtna/pspdfs/f545000/f545601.pdf" };
const stopSource = { label: "Western Star 49X driver’s manual", href: "https://dtnacontent-dtna.prd.freightliner.com/content/dam/enterprise/documents/49X%20Drivers%20Manual_Techlit.pdf#page=45" };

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
  if (/\b(?:red stop (?:engine )?(?:light|lamp)|stop engine (?:warning|light|lamp)|dash (?:says|shows) ["“]?stop engine)\b/i.test(message)) return {
    urgency: "IMMEDIATE",
    title: "Pull over safely for a stop-engine warning",
    detail: "Pull over as soon as it is safe, shut down the engine, and arrange roadside assistance. Follow the instructions in the truck’s operator manual.",
    sources: [stopSource],
  };

  const fields = readScanFields(message);
  if (!fields.length) return undefined;

  const baseline = { urgency: "UNDETERMINED", sources: [displaySource] } as const;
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
  const reference = resolveJ1939Reference(`${spn.value}/${fmi.value}`, message);
  if ((adjacent || fromFollowUp) && reference.bulletin) return {
    urgency: "UNDETERMINED",
    title: `${reference.pairedCode ?? scan} — ${reference.finding}`,
    detail: reference.detail,
    nextChecks: [reference.nextCheck],
    vehicleReferences: [reference.bulletin],
    sources: [],
  };

  return {
    ...baseline,
    title: `Identify the module for ${scan}`,
    detail: "I don’t have a verified definition for this scan entry and configuration. The engine and reporting controller determine which troubleshooting reference applies.",
    question: reference.question ?? (reference.knownCode
      ? "What engine model and emissions family does the engine label show, and which module reported the fault?"
      : "What truck and engine is this for, and what module or source address and description does the scan show?"),
  };
}
