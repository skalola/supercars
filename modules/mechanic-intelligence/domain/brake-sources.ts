export const brakeSources = {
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
