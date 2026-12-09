export { DEVELOPER_ORIGIN as developerOrigin } from "@/lib/developer-host";
export { SITE_CONTACT_EMAIL as contactEmail } from "@/lib/seo";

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
