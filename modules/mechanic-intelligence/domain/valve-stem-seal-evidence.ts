import { reference } from "./mechanical-measurement-evidence";

const competencyIds = ["head-valve-motion", "engine-mechanical-condition"];
const installation = reference("felpro-stem-seal-service", "Fel-Pro", "Valve stem seal designs and service methods",
  "https://www.felpro.com/technical/tecblogs/How-to-Remove-and-Install-Valve-Stem-Seals.html");

export const valveStemSealEvidence = {
  design: {
    id: "valve-stem-oil-metering-and-seal-design", competencyIds,
    relationship: "A stem seal controls the oil reaching the valve guide. A positive seal stays on the guide boss, an umbrella seal moves with the valve, and an O-ring design uses a separate stem groove below the keepers.",
    assumptions: ["Identify the seal design and its application to the intake or exhaust valve", "Some applications use more than one sealing element"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE", source: installation,
  },
  method: {
    id: "stem-seal-service-and-valve-support", competencyIds,
    relationship: "On an assembled engine the valve needs independent support before spring retention is released. With the head removed, fit the seals after guide and seat machining and cleaning.",
    assumptions: ["Use the support and spring compressor specified for the engine", "Confirm access and that the guide is serviceable before choosing on-engine replacement"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE", source: installation,
  },
  guide: {
    id: "seal-lip-and-guide-oil-entry", competencyIds,
    relationship: "A damaged seal lip and excessive stem-to-guide clearance can each increase oil entry along the valve. A new seal cannot restore the clearance between worn parts.",
    assumptions: ["Identify the affected stem and guide", "Use the engine's specified clearance check", "Protect the new lip from sharp keeper grooves during installation"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("motorservice-stem-seal-oil-entry", "Motorservice", "Oil consumption and oil loss, sections 2.2 and 2.4–2.6",
      "https://www.ms-motorservice.com/Rheinmetall%20Insurance%20Services/MediaAssets/oil-consumption-and-oil-loss_51747.pdf#page=8"),
  },
  smoke: {
    id: "startup-oil-smoke-source-ambiguity", competencyIds,
    relationship: "A brief puff of blue exhaust smoke after standing leaves several possible oil paths. On certain turbocharged engines, oil can also enter the exhaust through the turbocharger while parked.",
    assumptions: ["Confirm the smoke is from the exhaust", "BMW SI B11 16 15 concerns specified N20/N26 applications", "A similar symptom alone cannot establish bulletin applicability"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("bmw-n20-n26-startup-oil-smoke", "BMW", "SI B11 16 15, cold-start exhaust smoke",
      "https://static.nhtsa.gov/odi/tsbs/2016/MC-10151249-9999.pdf#page=1"),
  },
} as const;
