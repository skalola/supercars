export const PARTNER_EXPERIENCES = [
  {
    slug: "vehicle-manufacturers",
    name: "Vehicle manufacturers",
    outcome: "Improve aftersales engagement and power branded ownership experiences.",
    products: ["Vehicle resolution", "Service intelligence", "Lifetime VIN intelligence"],
    benchmark: "Configuration coverage, appropriate abstention, and service opportunity quality",
  },
  {
    slug: "parts-manufacturers",
    name: "Parts manufacturers",
    outcome: "Validate applications, expose catalog gaps, and distribute fitment intelligence.",
    products: ["Parts fitment", "Component dependencies", "Application expansion"],
    benchmark: "Verified fitment, false-positive avoidance, and catalog coverage",
  },
  {
    slug: "parts-retailers",
    name: "Parts retailers & distributors",
    outcome: "Reduce returns while improving relevant product discovery.",
    products: ["Vehicle resolution", "Fitment evaluation", "Compatible alternatives"],
    benchmark: "Fitment accuracy, abstention quality, latency, and cost per lookup",
  },
  {
    slug: "service-platforms",
    name: "Service providers & software platforms",
    outcome: "Turn vehicle lifecycle facts into explainable service opportunities.",
    products: ["Maintenance intelligence", "Mechanic intelligence", "Parts requirements"],
    benchmark: "Recommendation evidence, missed work, and unsupported conclusions",
  },
] as const;

export type PartnerExperienceSlug = typeof PARTNER_EXPERIENCES[number]["slug"];

export function getPartnerExperience(slug: string | null | undefined) {
  return PARTNER_EXPERIENCES.find((experience) => experience.slug === slug) ?? PARTNER_EXPERIENCES[0];
}
