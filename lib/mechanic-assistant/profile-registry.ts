import { getMakerSlugFromHostname, MAKER_SITE_CONFIGS } from "@/lib/maker-sites/config";
import { createManufacturerMechanicProfile, MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";

export const manufacturerMechanicProfiles = MAKER_SITE_CONFIGS
  .filter(({ enabled }) => enabled)
  .map(createManufacturerMechanicProfile);

export function resolveMechanicDeliveryProfile(input:
  | { surface: "HOME" }
  | { surface: "MANUFACTURER"; hostname: string }
  | { surface: "DEVELOPER"; workflow: "PARTS_RETAILER" | "PARTS_MAKER" | "SERVICE_SHOP" }
) {
  if (input.surface === "HOME") return MECHANIC_GENERAL_PROFILES.CONSUMER;
  if (input.surface === "DEVELOPER") return MECHANIC_GENERAL_PROFILES[input.workflow];
  const makeSlug = getMakerSlugFromHostname(input.hostname);
  return makeSlug ? manufacturerMechanicProfiles.find((profile) => profile.makeSlug === makeSlug) ?? null : null;
}
