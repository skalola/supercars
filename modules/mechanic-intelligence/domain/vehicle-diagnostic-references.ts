export type DiagnosticVehicleIdentity = {
  makeSlug?: string;
  modelSlug?: string;
  year?: number;
};

type VehicleReference = {
  makeSlug: string;
  modelSlug: string;
  yearFrom: number;
  yearTo: number;
  codes: readonly string[];
  requiresAllCodes?: boolean;
  observation?: RegExp;
  excludes?: RegExp;
  applicability: string;
  label: string;
  href: string;
};
export type DiagnosticBulletinLink = Pick<VehicleReference, "label" | "href" | "applicability">;

const fourCylinderMisfireCodes = ["P0300", "P0301", "P0302", "P0303", "P0304"];
const bothBanksLean = ["P0171", "P0174"];

// Link metadata and applicability hints only. The publisher's document remains
// authoritative for market, VIN, configuration, and service eligibility.
const references: readonly VehicleReference[] = [
  {
    makeSlug: "honda", modelSlug: "civic", yearFrom: 2016, yearTo: 2018,
    codes: [...fourCylinderMisfireCodes, "P0172"],
    excludes: /\b(?:2\.0\s*(?:l|lit(?:er|re))?\b|type[- ]r)\b/i,
    applicability: "U.S. Civic 1.5L. Ask Honda to check the VIN and software or campaign history before using this bulletin.",
    label: "Honda bulletin 19-012 — 2016–18 Civic 1.5L",
    href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10153446-0001.pdf",
  },
  {
    makeSlug: "toyota", modelSlug: "prius", yearFrom: 2013, yearTo: 2015,
    codes: fourCylinderMisfireCodes,
    observation: /\b(?:cold start|cold soak|first start(?: of the day)? after (?:a night|sitting))\b/i,
    applicability: "U.S. Prius with rough running or tapping after a cold soak. Ask Toyota to confirm the configuration and calibration before acting on this reference.",
    label: "Toyota bulletin T-SB-0147-16 — Prius cold-start misfire",
    href: "https://static.nhtsa.gov/odi/tsbs/2016/MC-10132859-9999.pdf",
  },
  {
    makeSlug: "chevrolet", modelSlug: "colorado", yearFrom: 2017, yearTo: 2020,
    codes: bothBanksLean, requiresAllCodes: true,
    applicability: "Colorado with the LGZ engine in the markets listed in the bulletin. Verify the engine code before applying the intake-leak guidance.",
    label: "GM bulletin 17-NA-391 — Colorado LGZ lean codes",
    href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10172780-9999.pdf",
  },
  {
    makeSlug: "gmc", modelSlug: "canyon", yearFrom: 2017, yearTo: 2020,
    codes: bothBanksLean, requiresAllCodes: true,
    applicability: "Canyon with the LGZ engine in the markets listed in the bulletin. Verify the engine code before applying the intake-leak guidance.",
    label: "GM bulletin 17-NA-391 — Canyon LGZ lean codes",
    href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10172780-9999.pdf",
  },
];

function statedVehicles(message: string) {
  // The structured picker supports the full catalog. Free text accepts explicit
  // year/make/model mentions and preserves common model-changing suffixes.
  return [...message.toLowerCase().matchAll(
    /\b(19\d{2}|20\d{2})\s+([a-z][\w-]*)\s+([\w-]+)(?:\s+(type[- ]r|hybrid|phv|prime|plug[- ]in|c|v)\b)?/g,
  )].map(([, year, make, model, suffix]) => ({
    makeSlug: make === "chevy" ? "chevrolet" : make,
    modelSlug: suffix ? `${model}-${suffix.replaceAll(" ", "-")}` : model,
    year: Number(year),
  }));
}

export function findVehicleDiagnosticReferences(message: string, codes: readonly string[], selected?: DiagnosticVehicleIdentity): DiagnosticBulletinLink[] {
  const [stated, ...otherVehicles] = statedVehicles(message);
  if (otherVehicles.some((vehicle) => vehicle.makeSlug !== stated.makeSlug || vehicle.modelSlug !== stated.modelSlug || vehicle.year !== stated.year)) return [];
  // A typed identity conflicting with a selected vehicle is too ambiguous to cite a bulletin.
  if (stated && selected && (
    (selected.makeSlug && selected.makeSlug !== stated.makeSlug) ||
    (selected.modelSlug && selected.modelSlug !== stated.modelSlug) ||
    (selected.year && selected.year !== stated.year)
  )) return [];
  const identity = stated ?? selected;
  if (!identity?.year || !identity.makeSlug || !identity.modelSlug) return [];
  const { year, makeSlug, modelSlug } = identity;
  return references.filter((entry) => entry.makeSlug === makeSlug && entry.modelSlug === modelSlug
    && year >= entry.yearFrom && year <= entry.yearTo
    && !entry.excludes?.test(message)
    && (!entry.observation || entry.observation.test(message))
    && (entry.requiresAllCodes ? entry.codes.every((code) => codes.includes(code)) : entry.codes.some((code) => codes.includes(code))),
  ).map(({ label, href, applicability }) => ({ label, href, applicability }));
}
