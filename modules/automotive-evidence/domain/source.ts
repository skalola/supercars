export type EvidenceSource = {
  organization: string;
  kind: "REGULATORY_IDENTITY" | "REGULATORY_CAMPAIGN" | "MANUFACTURER_COMMUNICATION" | "OFFICIAL_REFERENCE" | "AUTHORIZED_CATALOG";
  reference: string;
  url?: string;
  publishedAt?: string;
  retrievedAt: string;
  coverage: { make: string; model: string; year: number };
  revision: string;
  rights: { status: "PERMITTED" | "RESTRICTED" | "UNKNOWN"; store: boolean; process: boolean; returnToClient: boolean };
  review: { status: "REVIEWED" | "UNREVIEWED" | "REJECTED"; reviewer?: string };
};

export function mayReturnCommercialEvidence(source: EvidenceSource) {
  return source.rights.status === "PERMITTED" && source.rights.process && source.rights.returnToClient
    && source.review.status === "REVIEWED" && Boolean(source.review.reviewer);
}
