export const PARTNER_EXPERIENCES = [
  {
    slug: "vehicle-manufacturers",
    name: "Vehicle manufacturers",
    outcome: "Power branded ownership and aftersales tools.",
    products: ["Vehicle resolution", "Service intelligence", "Lifetime VIN intelligence"],
    benchmark: "Configuration coverage, appropriate abstention, and service opportunity quality",
  },
  {
    slug: "dealers",
    name: "Dealers",
    outcome: "Resolve inventory vehicles before reviewing reconditioning needs.",
    products: ["Vehicle resolution", "Service intelligence", "Vehicle history"],
    benchmark: "Inventory identity coverage and unresolved equipment",
  },
  {
    slug: "parts-manufacturers",
    name: "Parts manufacturers",
    outcome: "Verify fitment and find catalog gaps.",
    products: ["Parts fitment", "Component dependencies", "Application expansion"],
    benchmark: "Verified fitment, false-positive avoidance, and catalog coverage",
  },
  {
    slug: "parts-retailers",
    name: "Parts retailers & distributors",
    outcome: "Find compatible parts and reduce returns.",
    products: ["Vehicle resolution", "Fitment evaluation", "Compatible alternatives"],
    benchmark: "Fitment accuracy, abstention quality, latency, and cost per lookup",
  },
  {
    slug: "service-platforms",
    name: "Service providers & software platforms",
    outcome: "Turn vehicle history into service recommendations.",
    products: ["Maintenance intelligence", "Mechanic intelligence", "Parts requirements"],
    benchmark: "Recommendation evidence, missed work, and unsupported conclusions",
  },
] as const;

export type PartnerExperienceSlug = typeof PARTNER_EXPERIENCES[number]["slug"];

export function getPartnerExperience(slug: string | null | undefined) {
  return PARTNER_EXPERIENCES.find((experience) => experience.slug === slug) ?? PARTNER_EXPERIENCES[0];
}
