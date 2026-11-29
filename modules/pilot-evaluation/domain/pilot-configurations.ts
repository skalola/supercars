import type { PilotPath } from "./contracts";

export const PILOT_CONFIGURATIONS: ReadonlyArray<{
  path: PilotPath;
  slug: string;
  title: string;
  buyer: string;
  objective: string;
  workflow: ReadonlyArray<string>;
  acceptance: ReadonlyArray<string>;
  disclosure: string;
}> = [
  {
    path: "MANUFACTURER",
    slug: "manufacturer",
    title: "Independent manufacturer ownership demo",
    buyer: "Vehicle manufacturer aftersales and digital ownership teams",
    objective: "Evaluate a manufacturer-configured ownership experience without implying endorsement, partnership, or production readiness.",
    workflow: ["Resolve a permitted demonstration VIN", "Evaluate evidence-backed service opportunities", "Review a white-label ownership journey", "Compare buyer-controlled lifecycle economics"],
    acceptance: ["Correct vehicle identity or explicit abstention", "No private owner history", "Service output passes evidence and rights gates", "Buyer validates adoption and contribution assumptions"],
    disclosure: "Independent demonstration using synthetic or permitted fixtures. Manufacturer names, marks, procedures, and claims require written authorization.",
  },
  {
    path: "SUPPLIER_RETAILER",
    slug: "supplier-retailer",
    title: "Independent supplier and retailer fitment path",
    buyer: "Parts manufacturers, suppliers, distributors, and retailers",
    objective: "Evaluate API-led fitment and affiliate distribution using conservative outcomes and buyer-owned commercial assumptions.",
    workflow: ["Resolve a permitted vehicle fixture", "Submit a synthetic or authorized catalog part", "Inspect fitment evidence and abstention", "Compare conversion, commission, and return-cost assumptions"],
    acceptance: ["Four-state fitment result remains intact", "No unsupported compatibility claim", "Catalog rights are explicit", "Buyer validates conversion and return assumptions"],
    disclosure: "Independent demonstration using synthetic or authorized catalog inputs. It does not claim supplier approval, fitment accuracy, conversion lift, or return reduction.",
  },
] as const;

export function getPilotConfiguration(path: PilotPath) {
  return PILOT_CONFIGURATIONS.find((configuration) => configuration.path === path) ?? PILOT_CONFIGURATIONS[0];
}
