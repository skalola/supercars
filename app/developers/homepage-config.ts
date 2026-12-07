import { SANDBOX_PART_ID, SANDBOX_VEHICLE_FIXTURES } from "@/modules/enterprise/domain/sandbox-policy";

export const developerOrigin = "https://developers.supercardash.com";
export const contactEmail = "support@supercars.market";
export const sandboxLogin = (plan = "good", register = false, origin = "") =>
  `${origin}/login?${new URLSearchParams({
    returnTo: `/developers?plan=${plan}#enterprise-signup`,
    ...(register ? { mode: "register" } : {}),
  })}`;

export const fitmentFixture = {
  vehicle: { make: "Ferrari", model: "458 Italia", year: 2014, vinLabel: "ZFF67NFA••••08942" },
  component: "Front brake pads",
  partNumber: "BP-458-164A",
  catalogReference: "CAT-24 / 031",
  workOrder: "WO-2841",
  compatiblePackage: "Carbon ceramic",
  alternatePackage: "Steel conversion",
};

export const useCases = [
  {
    id: "maintenance", buyer: "Automakers", title: "Prioritize maintenance across CPO inventory",
    problem: "Vehicle history and maintenance schedules live in different systems.",
    workflow: ["CPO VINs + service history", "Compare mileage and intervals", "Prioritized service list"],
    metric: "{{METRIC: maintenance priority agreement %}}", cta: "Pilot CPO maintenance",
  },
  {
    id: "catalog", buyer: "Parts manufacturers", title: "Catch catalog gaps before distribution",
    problem: "Missing options and conflicting applications create downstream fitment errors.",
    workflow: ["Catalog application file", "Check configurations and exclusions", "Review queue for catalog QA"],
    metric: "{{METRIC: confirmed catalog gaps per file}}", cta: "Pilot catalog validation",
  },
  {
    id: "retailer", buyer: "Parts retailers", title: "Turn a parts inquiry into a draft cart",
    problem: "A year, make, and model lookup can miss the option that decides whether a SKU fits.",
    workflow: ["VIN + counter inquiry", "Verify application against evidence", "Draft quote or cart for approval"],
    metric: "{{METRIC: time to verified quote}}", cta: "Pilot retail fitment",
  },
] as const;

export const pricing = [
  { name: "Starter", monthlyUsd: 149, volume: "{{ALLOWANCE: Starter inquiries per month}}", summary: "Validate fitment for one team or workflow.", loginPlan: "good" },
  { name: "Growth", monthlyUsd: 279, volume: "{{ALLOWANCE: Growth inquiries per month}}", summary: "Expand into recurring retailer or catalog operations.", loginPlan: "better" },
  { name: "Enterprise", monthlyUsd: null, volume: "VIN volume scoped with your team", summary: "Plan a rollout across systems, teams or locations.", loginPlan: null },
] as const;

export const fitmentEndpoint = "https://supercardash.com/api/v1/fitment/evaluate";
export const apiExampleBody = {
  partId: SANDBOX_PART_ID,
  vehicle: { mode: "VIN", vin: SANDBOX_VEHICLE_FIXTURES[0].vin },
};
