import { reference } from "./mechanical-measurement-evidence";

export const brakeSources = {
  raybestosHoseRestriction: {
    sourceType: "PART_MANUFACTURER", title: "Raybestos BPI 07-12 — Brake hose restriction", revision: "BPI 07-12",
    href: "https://www.raybestos.com/media/wysiwyg/resources/technical-bulletins/Brake_Hose_Restriction_.pdf",
    applicability: "Disc-brake hose restrictions, bleeder-open comparisons and pressure-release checks. Verify the caliper and the installed hydraulic circuit.", use: "PUBLIC_LINK_REFERENCE",
  },
  centricBrakeDrag: {
    sourceType: "PART_MANUFACTURER", title: "Centric Parts — Brake Drag Diagnostic", revision: "Technical bulletin on drag after master-cylinder replacement",
    href: "https://www.centricparts.com/media/technical_bulletins_docs/Brake_Drag_Diagnostic.pdf",
    applicability: "Examples of pedal or pushrod preload preventing pressure release after master-cylinder replacement.", use: "PUBLIC_LINK_REFERENCE",
  },
  nhtsaBrakeVacuum: {
    sourceType: "REGULATORY", title: "NHTSA investigation of increased brake pedal effort", revision: "PE18-012 closure, April 2022",
    href: "https://static.nhtsa.gov/odi/inv/2018/INCLA-PE18012-2484.PDF",
    applicability: "Specified GM trucks and SUVs illustrate diminished vacuum supply and increased stopping distance. Eligibility and test limits depend on the vehicle.", use: "PUBLIC_LINK_REFERENCE",
  },
  boschBrakeAssist: {
    sourceType: "PART_MANUFACTURER", title: "Bosch brake assist configurations", revision: "Brake boosting and brake-force distribution",
    href: "https://www.bosch-mobility.com/en/solutions/braking-systems/brake-booster/",
    applicability: "Distinguishes vacuum, electromechanical and integrated systems. Identify the fitted system before selecting tests.", use: "PUBLIC_LINK_REFERENCE",
  },
  hellaDiscInspection: {
    sourceType: "PART_MANUFACTURER", title: "HELLA brake disc and pad inspection", revision: "Technical reference on brake damage",
    href: "https://www.hella.com/techworld/en/technical/brakes/diagnosing-brake-problems/",
    applicability: "Disc-brake friction surfaces, uneven wear and caliper movement. Use the service criteria for the installed brake.", use: "PUBLIC_LINK_REFERENCE",
  },
  hondaPadIndicator: {
    sourceType: "OEM", title: "Honda foot brake and audible pad wear indicator", revision: "2017 Civic Hatchback owner's manual, Foot Brake",
    href: "https://techinfo.honda.com/rjanisis/pubs/om/ah/atgg1717om/enu/atgg1717om.pdf#page=523",
    applicability: "Illustrates audible wear indicators on equipped disc brakes and occasional initial brake noise. Rotor contact and lining condition require inspection.", use: "PUBLIC_LINK_REFERENCE",
  },
  hellaAbsSignal: {
    sourceType: "PART_MANUFACTURER", title: "HELLA wheel-speed signal diagnosis", revision: "Technical reference on ABS wheel-speed sensors",
    href: "https://www.hella.com/techworld/en/technical/sensors-and-actuators/check-and-change-abs-and-wheel-speed-sensors/",
    applicability: "Active and passive sensor designs require different electrical tests. Wheel-speed comparison and inspection of the encoder and wiring help isolate a signal dropout.", use: "PUBLIC_LINK_REFERENCE",
  },
} as const;

export const masterCylinderLeakEvidence = {
  id: "brake-master-cylinder-rear-leak-path",
  competencyIds: ["brake-pedal-pressure"],
  relationship: "On the documented assembly, fluid escaping from the rear of the master cylinder can collect at the booster interface. A falling reservoir on its own does not localize the leak.",
  assumptions: ["Ford campaign 20S31 covers specific F-150 builds. Verify the VIN and fitted system before applying its procedure.",
    "Distinguish fresh brake fluid at the interface from an unrelated spill or residue."],
  sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  source: reference("ford-20s31-master-cylinder-inspection", "Ford", "20S31 Supplement 1, Attachment III, December 2020",
    "https://static.nhtsa.gov/odi/rcl/2020/RCMN-20V332-2046.pdf#page=7"),
} as const;
