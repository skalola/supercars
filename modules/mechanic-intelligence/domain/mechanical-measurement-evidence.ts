// Original measurement relationships. Publisher links identify the method;
// each vehicle's operating conditions and limits must come from its own data.
function reference(id: string, publisher: string, revision: string, url: string) {
  return { id, publisher, revision, url, rightsBasis: "Public reference link and original summary", use: "INTERNAL_REVIEW" } as const;
}

export const mechanicalMeasurements = {
  converter: {
    id: "engine-turbine-speed-difference", competencyIds: ["transmission-fluid-power", "automatic-controls"],
    relationship: "Subtract turbine speed from engine speed at the same instant to obtain signed converter slip speed.",
    assumptions: ["Torque converter with a turbine speed signal", "Both speeds from the same sample in rpm",
      "Interpret using commanded clutch state, load and the applicable slip specification"],
    source: reference("sonnax-converter-control", "Sonnax", "Hydraulics Fundamentals Part IV, 2019",
      "https://www.sonnax.com/tech_resources/713-hydraulics-fundamentals-part-iv-converter-clutch-control"),
  },
  bearing: {
    id: "installed-bearing-diametral-clearance", competencyIds: ["rotating-assembly-geometry"],
    relationship: "Installed bearing inside diameter minus journal outside diameter gives diametral oil clearance.",
    assumptions: ["Measure the assembled bearing under its specified clamping conditions", "Use matched locations and units; radial clearance is a different quantity"],
    source: reference("mahle-bearing-clearance", "MAHLE Aftermarket", "Engine bearing installation tips, consulted 2026-12-04",
      "https://www.mahle-aftermarket.com/na/en/support/installation-tips/engine-bearing-fitting-tips.jsp"),
  },
  guide: {
    id: "valve-guide-diametral-clearance", competencyIds: ["head-valve-motion"],
    relationship: "Subtract valve stem diameter from the mating guide bore diameter to obtain diametral clearance.",
    assumptions: ["Use the matching guide and stem at the specified locations", "A single diameter pair cannot establish taper or ovality"],
    source: reference("motorservice-valve-guide-fit", "Motorservice", "Completion of new cylinder heads, consulted 2026-12-04",
      "https://www.ms-motorservice.com/int/en/technipedia/completion-of-new-cylinder-heads"),
  },
  runout: {
    id: "flywheel-full-sweep-indication", competencyIds: ["clutch-torque-transfer", "rotating-assembly-geometry"],
    relationship: "The high reading minus the low reading on a complete indicator sweep gives total indicated runout.",
    assumptions: ["One full turn at the same contact location and reference", "The Eaton example supplies no general passenger-vehicle limit"],
    source: reference("eaton-flywheel-indication", "Eaton", "CLIB-0019, flywheel checks, page 7",
      "https://www.eaton.com/content/dam/eaton/products/clutches-brakes/clutch-technical-service-bulletins/eaton-clutch-service-bulletin-clib-0019-en-us.pdf#page=7"),
  },
} as const;

export const transmissionServiceEvidence = {
  linePressure: {
    id: "transmission-line-pressure-command-and-gauge", competencyIds: ["transmission-fluid-power", "automatic-controls"],
    relationship: "The pressure command is a controller target. Compare it with a physical main-line gauge reading obtained at the corresponding operating point. The applicable gauge specification determines whether delivered pressure is acceptable.",
    assumptions: ["Identify the transmission and main-line port", "Match the selector range, engine load, temperature and time of the readings",
      "A solenoid current or duty command alone does not specify hydraulic pressure", "The Ford procedure illustrates a case where gauge pressure can be below the command"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("ford-line-pressure-comparison", "Ford", "TSB 25-2301, August 14, 2025, diagnostic procedure B",
      "https://static.nhtsa.gov/odi/tsbs/2025/MC-11021972-0001.pdf#page=11"),
  },
  temperature: {
    id: "transmission-level-test-temperature", competencyIds: ["automatic-installed-service", "automatic-shift-behavior"],
    relationship: "A fluid-level observation can be compared to the prescribed level only under the specified test conditions, including fluid temperature.",
    assumptions: ["Use the level procedure for the installed transmission", "The cited Toyota bulletin illustrates one procedure and its own temperature requirements"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("toyota-level-check-conditions", "Toyota", "T-SB-0036-13 Rev2, page 3",
      "https://static.nhtsa.gov/odi/tsbs/2016/MC-10134401-9999.pdf#page=3"),
  },
  clutchPack: {
    id: "clutch-pack-apply-clearance", competencyIds: ["automatic-internal-reactions", "transmission-fluid-power"],
    relationship: "A clutch pack's released clearance affects its apply behavior. Compare the measured clearance with the assembly's specified interval before interpreting it.",
    assumptions: ["Match the clutch and assembly procedure to the service specification", "The source discusses RFE units; no numeric limit transfers to another design"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("sonnax-rfe-clutch-clearance", "Sonnax", "Troubleshooting RFE Overdrive Clutch Failure, section on clutch clearance",
      "https://www.sonnax.com/tech_resources/1310-troubleshooting-rfe-overdrive-clutch-failure-three-key-areas-to-check"),
  },
} as const;
