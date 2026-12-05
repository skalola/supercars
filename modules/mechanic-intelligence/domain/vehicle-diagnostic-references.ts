import { missingVehicleReferenceDetails, readVehicleReferenceFacts } from "./vehicle-reference-applicability";
import { matchesVehicleReferenceVin } from "./vehicle-reference-vin-range";
import { vehicleDiagnosticReferenceCatalog, type VehicleReference } from "./vehicle-diagnostic-reference-catalog";
import { readScanCodeContext } from "./scan-module-context";
import { normalizeVehicleReferenceWording } from "./vehicle-reference-wording";

export type DiagnosticVehicleIdentity = {
  makeSlug?: string;
  modelSlug?: string;
  year?: number;
  vin?: string;
};

export type DiagnosticBulletinLink = Pick<VehicleReference, "label" | "href" | "applicability" | "nextCheck">
  & { missingDetails: readonly string[] };

const moduleScopedCodes = new Set(vehicleDiagnosticReferenceCatalog.flatMap(({ codes, scan }) => scan ? codes ?? [] : []));
const referencesByVehicle = new Map<string, VehicleReference[]>();
for (const entry of vehicleDiagnosticReferenceCatalog) {
  const key = `${entry.makeSlug}/${entry.modelSlug}`;
  const entries = referencesByVehicle.get(key);
  if (entries) entries.push(entry);
  else referencesByVehicle.set(key, [entry]);
}

export function isModuleScopedCode(code: string) {
  return moduleScopedCodes.has(code);
}

function normalizeModelSlug(make: string | undefined, model: string | undefined) {
  if (make === "mazda" && model && ["miata", "mx5", "mx-5-miata"].includes(model)) return "mx-5";
  if (make === "honda" && model === "crv") return "cr-v";
  return model;
}

export function readStatedVehicleIdentities(message: string) {
  // The structured picker supports the full catalog. Free text accepts explicit
  // year/make/model mentions and preserves common model-changing suffixes.
  return [...message.toLowerCase().matchAll(
    /\b(19\d{2}|20\d{2})\s+([a-z][\w-]*)\s+(model\s+[3sxy]\b|[\w-]+)(?:\s+(type[- ]r|hybrid|phv|prime|plug[- ]in|c|v)\b)?/g,
  )].map(([, year, make, model, suffix]) => ({
    makeSlug: make === "chevy" ? "chevrolet" : make,
    modelSlug: normalizeModelSlug(make, [model, suffix].filter(Boolean).join("-").replaceAll(" ", "-")),
    year: Number(year),
  }));
}

export function readReportedVehicleIdentity(message: string): DiagnosticVehicleIdentity | undefined {
  const [first, ...rest] = readStatedVehicleIdentities(message);
  if (first && rest.every(({ makeSlug, modelSlug, year }) => makeSlug === first.makeSlug && modelSlug === first.modelSlug && year === first.year)) return first;
}

export function findVehicleDiagnosticReferences(message: string, codes: readonly string[], selected?: DiagnosticVehicleIdentity, symptomSystem?: string,
  wording: "NORMALIZED" | "LITERAL" = "NORMALIZED"): DiagnosticBulletinLink[] {
  const [stated, ...otherVehicles] = readStatedVehicleIdentities(message);
  const selectedModelSlug = normalizeModelSlug(selected?.makeSlug, selected?.modelSlug);
  if (otherVehicles.some((vehicle) => vehicle.makeSlug !== stated.makeSlug || vehicle.modelSlug !== stated.modelSlug || vehicle.year !== stated.year)) return [];
  // A typed identity conflicting with a selected vehicle is too ambiguous to cite a bulletin.
  if (stated && selected && (
    (selected.makeSlug && selected.makeSlug !== stated.makeSlug) ||
    (selectedModelSlug && selectedModelSlug !== stated.modelSlug) ||
    (selected.year && selected.year !== stated.year)
  )) return [];
  const identity = stated ?? { ...selected, modelSlug: selectedModelSlug };
  if (!identity?.year || !identity.makeSlug || !identity.modelSlug) return [];
  const { year, makeSlug, modelSlug } = identity;
  const bucket = referencesByVehicle.get(`${makeSlug}/${modelSlug}`);
  if (!bucket) return [];
  const symptomText = wording === "NORMALIZED" && bucket.some(({ symptomClues }) => symptomClues?.length)
    ? normalizeVehicleReferenceWording(message) : message;
  const candidates = bucket.filter((entry) => year >= entry.yearFrom && year <= entry.yearTo
    && !entry.excludes?.test(message)
    && !(entry.symptomClues && symptomText !== message && entry.excludes?.test(symptomText))
    && (!entry.observation || entry.observation.test(message))
    && (!entry.symptomClues || entry.symptomClues.every((clue) => clue.test(symptomText)))
    && (entry.codes
      ? (entry.requiresAllCodes ? entry.codes.every((code) => codes.includes(code)) : entry.codes.some((code) => codes.includes(code)))
      : entry.symptomClues?.length
        ? !symptomSystem || entry.system === symptomSystem
        : Boolean(entry.observation && symptomSystem && entry.system === symptomSystem)),
  );
  if (!candidates.length) return [];
  const facts = readVehicleReferenceFacts(message);
  return candidates.flatMap(({ label, href, applicability, nextCheck, scope, vinRange, codes: referenceCodes, scan }) => {
    if (scan) {
      const matchesScan = referenceCodes?.some((code) => {
        const reported = readScanCodeContext(message, code);
        return !reported.ambiguous && reported.suffix === scan.suffix && reported.module === scan.module;
      });
      if (!matchesScan) return [];
    }
    const checkVin = vinRange?.modelYear === year;
    const vinMatches = checkVin ? matchesVehicleReferenceVin(vinRange, selected?.vin) : undefined;
    if (vinMatches === false) return [];
    const missingDetails = missingVehicleReferenceDetails(scope ?? {}, facts, vinMatches);
    if (!missingDetails) return [];
    if (checkVin && vinMatches === undefined) missingDetails.push("VIN range");
    return [{ label, href, applicability, missingDetails, nextCheck: missingDetails.length ? undefined : nextCheck }];
  });
}
