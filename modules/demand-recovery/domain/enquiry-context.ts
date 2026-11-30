import type { PartsEnquiry } from "./enquiry-contract";

type Vehicle = NonNullable<Extract<PartsEnquiry, { datasetRevisionId: string }>["vehicle"]>;

export function inferEnquiryVehicle(message: string, records: readonly unknown[]): Vehicle | null {
  const vins = [...new Set(message.toUpperCase().match(/\b[A-HJ-NPR-Z0-9]{17}\b/g) ?? [])].filter((vin) => /\d/.test(vin));
  if (vins.length) return vins.length === 1 ? { mode: "VIN", vin: vins[0] } : null;
  const text = normalize(message);
  const candidates = new Map<string, { make: string; model: string }>();
  for (const row of records) {
    if (!object(row) || row.kind !== "APPLICATION" || typeof row.make !== "string" || typeof row.model !== "string") continue;
    const name = normalize(`${row.make} ${row.model}`);
    if (name.trim() && text.includes(name)) candidates.set(name, { make: row.make, model: row.model });
  }
  // Prefer the longer exact model name when a dataset also lists its base model.
  const matches = [...candidates.keys()].filter((name) => ![...candidates.keys()].some((other) => other !== name && other.includes(name)));
  if (matches.length !== 1) return null;
  const years = [...new Set(message.match(/\b(?:18[89]\d|19\d\d|20\d\d|21\d\d|2200)\b/g) ?? [])];
  return { mode: "MODEL", ...candidates.get(matches[0])!, ...(years.length === 1 ? { year: Number(years[0]) } : {}) };
}

export function enquiryVehiclesConflict(left: Vehicle, right: Vehicle) {
  if (left.mode === "VIN" && right.mode === "VIN") return left.vin !== right.vin;
  if (left.mode !== "MODEL" || right.mode !== "MODEL") return false;
  return normalize(left.make) !== normalize(right.make) || normalize(left.model) !== normalize(right.model)
    || Boolean(left.year && right.year && left.year !== right.year);
}

export function applyExplicitClarification(answer: string, result: unknown, records: readonly unknown[]) {
  const snapshot = object(result) && Array.isArray(result.cases) ? result.cases[0] : null;
  const questions = object(snapshot) && Array.isArray(snapshot.questions) ? snapshot.questions : [];
  const clean = answer.trim().replace(/[.!]$/, "");
  if (questions.includes("What is the vehicle production year?") && /^\d{4}$/.test(clean)) {
    const year = Number(clean);
    if (year >= 1886 && year <= 2200) return { year };
  }
  if (questions.includes("How many individual units are required?")) {
    const words = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
    const amount = clean.toLowerCase().match(/^(\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten)(?:\s+(?:individual\s+)?units?)?$/)?.[1];
    const quantity = amount ? Number(amount) || words.indexOf(amount) + 1 : 0;
    if (quantity >= 1 && quantity <= 100) return { quantity };
  }
  if (questions.some((question) => typeof question === "string" && /^(Confirm the current configuration relevant to|Can the customer confirm this configuration:|Which of the listed configurations)/.test(question))) {
    const matching = records.find((row) => object(row) && row.kind === "APPLICATION" && typeof row.requiredConfiguration === "string" && normalize(row.requiredConfiguration) === normalize(clean));
    if (object(matching) && typeof matching.requiredConfiguration === "string") return { currentConfiguration: matching.requiredConfiguration };
  }
  return {};
}

function normalize(value: string) {
  return ` ${value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
