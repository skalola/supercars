import { reference } from "./mechanical-measurement-evidence";

const scope = {
  competencyIds: ["rotating-assembly-geometry", "engine-mechanical-condition"],
  sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
} as const;
const detroit = reference("detroit-dd-crankshaft-fastener-reuse", "Detroit", "12 01-15, DD13/DD15/DD16 crankshaft and bearing inspection, sections 4–6",
  "https://static.nhtsa.gov/odi/tsbs/2015/MC-10130403-9999.pdf#page=8");
const infiniti = reference("infiniti-vk56-rod-bolt-service-part", "INFINITI", "ITB20-019, VK56 service bolt identification and inspection, pp. 1–2",
  "https://static.nhtsa.gov/odi/tsbs/2020/MC-10179558-0001.pdf");

// Limits for the OE main-cap fasteners in Detroit 12 01-15, table 2 (millimeters).
export const detroitMainCapMaxMm = { dd13: 175.5, dd15: 200.5, dd16: 200.5 } as const;

export const fastenerReuseEvidence = {
  policy: {
    ...scope, id: "engine-fastener-joint-specific-reuse", source: detroit,
    relationship: "Identify the engine, joint and installed fastener before applying a reuse rule. An angle step controls rotation. Follow the matched procedure for mandatory replacement or inspection.",
    assumptions: ["Original and aftermarket fasteners can have different instructions", "Appearance does not establish serviceability"],
  },
  main: {
    ...scope, id: "dd-main-cap-bolt-length-inspection", source: detroit,
    relationship: "For the original main cap bolts covered by Detroit’s DD13/DD15/DD16 procedure, compare each removed bolt with the maximum allowable length for that engine. The DD13 has a different limit from the DD15 and DD16. Replace a bolt that exceeds its limit.",
    assumptions: ["Confirm the engine variant and installed hardware", "A length measurement evaluates only that criterion"],
  },
  rod: {
    ...scope, id: "dd-rod-cap-new-bolts", source: detroit,
    relationship: "Detroit’s bearing procedure for the specified DD engines calls for new rod cap bolts at assembly. An acceptable used-bolt length cannot override that replacement instruction.",
    assumptions: ["Confirm OE hardware and an applicable service procedure", "The main bearing cap has a separate rule"],
  },
  servicePart: {
    ...scope, id: "vk56-rod-bolt-revision-and-pair", source: infiniti,
    relationship: "For the QX56 and QX80 applications in ITB20-019, identify the short-thread original or long-thread service bolt. Their inspections differ. For the service bolt, subtract diameter A from diameter B at the specified locations. If replacement is called for, replace both bolts on the affected rod with the same type.",
    assumptions: ["Verify vehicle applicability and bolt revision", "The diameter difference applies only to the long-thread service bolt"],
  },
  permanent: {
    ...scope, id: "arp-rod-bolt-unloaded-permanent-elongation",
    source: reference("arp-unloaded-rod-bolt-length", "ARP", "Fastener Installation Overview, Using a Stretch Gauge",
      "https://arp-bolts.com/tech/fastener-installation-overview"),
    relationship: "For an ARP rod bolt, compare its original unloaded length with its unloaded length after removal. Stretch under installation load measures preload. Permanent growth of 0.001 inch or more meets ARP’s replacement criterion.",
    assumptions: ["Identify the installed ARP rod bolt and its applicable instructions", "Both free-length readings belong to the same bolt"],
  },
  damage: {
    ...scope, id: "arp-fastener-condition-and-history",
    source: reference("arp-fastener-condition-reuse", "ARP", "Fastener Installation FAQ, fastener reuse",
      "https://arp-bolts.com/tech/fastener-installation-faq"),
    relationship: "ARP calls for replacement when inspection shows thread galling or corrosion. Correct prior installation and torque also matter. A free-length check alone cannot establish reuse eligibility.",
    assumptions: ["Confirm the fastener manufacturer", "Inspect the fastener itself for damage"],
  },
} as const;
