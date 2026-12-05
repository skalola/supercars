const endpoint = "https://api.nhtsa.gov/complaints/complaintsByVehicle";
const byteLimit = 1_048_576;
const reportLimit = 500;
const componentCategories = new Set(["ENGINE", "POWER TRAIN", "ELECTRICAL SYSTEM", "SERVICE BRAKES", "STEERING", "SUSPENSION", "AIR BAGS", "FUEL/PROPULSION SYSTEM", "VEHICLE SPEED CONTROL", "TIRES", "VISIBILITY", "EXTERIOR LIGHTING"]);

/** Offline reviewer signal. Keep vehicle identifiers, narratives and individual reports out of the result. */
export async function readNhtsaComplaintSignals(vehicle: { make: string; model: string; year: number }, fetcher = fetch, now = new Date()) {
  const make = vehicle.make.trim();
  const model = vehicle.model.trim();
  if (!make || !model || make.length > 100 || model.length > 140 || !Number.isInteger(vehicle.year) || vehicle.year < 1886 || vehicle.year > 2200) {
    return { status: "INVALID_VEHICLE" as const };
  }
  const url = new URL(endpoint);
  url.search = new URLSearchParams({ make, model, modelYear: String(vehicle.year) }).toString();
  const unavailable = { status: "UNAVAILABLE" as const };
  try {
    const response = await fetcher(url, { signal: AbortSignal.timeout(5_000), redirect: "error", cache: "no-store" });
    if (!response.ok || !response.body) return unavailable;
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let body = "";
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > byteLimit) {
          await reader.cancel();
          return unavailable;
        }
        body += decoder.decode(value, { stream: true });
      }
      body += decoder.decode();
    } finally {
      reader.releaseLock();
    }
    const payload: unknown = JSON.parse(body);
    if (!isRecord(payload) || !Array.isArray(payload.results) || payload.results.length > reportLimit) return unavailable;
    const unique = new Map<string, Set<string>>();
    for (const report of payload.results) {
      if (!isRecord(report) || !/^\d{6,12}$/.test(String(report.odiNumber)) || typeof report.components !== "string") continue;
      const id = String(report.odiNumber);
      const categories = unique.get(id) ?? new Set<string>();
      for (const item of report.components.split(",")) {
        const category = item.trim().toUpperCase();
        if (componentCategories.has(category)) categories.add(category);
      }
      unique.set(id, categories);
    }
    const counts = new Map<string, number>();
    for (const categories of unique.values()) for (const category of categories) counts.set(category, (counts.get(category) ?? 0) + 1);
    const signals = [...counts].filter(([, reports]) => reports >= 5).sort(([left], [right]) => left.localeCompare(right))
      .map(([component, reports]) => ({ component, reports }));
    return { status: "REVIEW_ONLY" as const, source: url.href, revision: "nhtsa-complaint-signals-v1", retrievedAt: now.toISOString(), signals };
  } catch {
    return unavailable;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
