import type { EvidenceSource } from "@/modules/automotive-evidence/domain/source";

type Coverage = EvidenceSource["coverage"];
const scope = "MODEL_YEAR_MATCH_ONLY" as const;
const base = "https://api.nhtsa.gov/recalls/";
const noVinWarning = "The campaign applies at model level. This lookup does not establish the status of an individual VIN.";

export async function lookupNhtsaRecallCampaigns(vehicle: Coverage, fetcher = fetch, now = new Date()) {
  const make = vehicle.make.trim();
  const model = vehicle.model.trim();
  if (!make || !model || make.length > 100 || model.length > 140 || !Number.isInteger(vehicle.year)
    || vehicle.year < 1886 || vehicle.year > 2200) return { status: "INVALID_VEHICLE" as const, scope };
  const url = new URL("recallsByVehicle", base);
  url.search = new URLSearchParams({ make, model, modelYear: String(vehicle.year) }).toString();
  try {
    const response = await fetcher(url, { signal: AbortSignal.timeout(5_000), cache: "no-store" });
    if (!response.ok) return { status: "UNAVAILABLE" as const, scope };
    const payload: unknown = await response.json();
    if (!isRecord(payload) || !Array.isArray(payload.results)) return { status: "UNAVAILABLE" as const, scope };
    const campaigns = new Map<string, { id: string; component: string | null; source: EvidenceSource }>();
    for (const value of payload.results.slice(0, 100)) {
      if (!isRecord(value) || typeof value.NHTSACampaignNumber !== "string" || !/^\d{2}[A-Z]\d{6}$/.test(value.NHTSACampaignNumber)) continue;
      const id = value.NHTSACampaignNumber;
      const campaignUrl = new URL("campaignNumber", base);
      campaignUrl.searchParams.set("campaignNumber", id);
      const source: EvidenceSource = {
        organization: "NHTSA", kind: "REGULATORY_CAMPAIGN", reference: id, url: campaignUrl.href,
        publishedAt: typeof value.ReportReceivedDate === "string" ? value.ReportReceivedDate : undefined,
        retrievedAt: now.toISOString(), coverage: { make, model, year: vehicle.year }, revision: id,
        rights: { status: "UNKNOWN", store: false, process: true, returnToClient: false },
        review: { status: "UNREVIEWED" },
      };
      campaigns.set(id, { id, component: typeof value.Component === "string" ? value.Component.slice(0, 200) : null, source });
      if (campaigns.size >= 25) break;
    }
    return { status: "LOOKUP_COMPLETE" as const, scope, campaigns: [...campaigns.values()], warning: noVinWarning };
  } catch {
    return { status: "UNAVAILABLE" as const, scope };
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
