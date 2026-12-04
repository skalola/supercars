import { reference } from "./mechanical-measurement-evidence";

const competencyIds = ["head-valve-motion", "engine-mechanical-condition"];
export const cylinderHeadInspectionEvidence = {
  flatness: {
    id: "head-deck-gap-and-inspection-span", competencyIds,
    relationship: "Check the clean head deck with a precision straightedge and feeler gauges along the prescribed paths. Compare the largest gap with the allowable distortion for the same surface and span.",
    assumptions: ["Use the engine-specific inspection conditions and limit", "A single passing blade establishes a lower bound on the gap", "One in-limit path does not clear the other paths"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("vw-head-deck-distortion", "Volkswagen", "15F7/5F, cylinder head distortion inspection, page 65",
      "https://static.nhtsa.gov/odi/rcl/2016/RCRIT-16V403-0853.pdf#page=65"),
  },
  finish: {
    id: "head-gasket-finish-and-contact", competencyIds,
    relationship: "A straightedge checks deck shape. A profilometer measures surface texture. Compare the specified roughness parameter and units with the requirement for the engine and gasket.",
    assumptions: ["Confirm the gasket design and casting material", "Inspect the sealing land separately for defects that an average roughness reading can miss"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("felpro-cylinder-head-finish", "Fel-Pro", "Surface finish and flatness for head gaskets",
      "https://www.felpro.com/en-ca/technical/tecblogs/surface-finish.html"),
  },
  trace: {
    id: "surface-profile-roughness-parameter", competencyIds,
    relationship: "Ra averages profile deviations. Rz describes peak-to-valley heights under a specified evaluation convention. Converting length units preserves the measured parameter. A single Ra result cannot establish Rz.",
    assumptions: ["Match the parameter, measurement convention and sampling conditions", "A physical length unit must accompany each roughness value"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("mitutoyo-roughness-parameters", "Mitutoyo", "Surface roughness measurement, roughness parameters, page 4",
      "https://www.mitutoyo.com/webfoo/wp-content/uploads/Surface_Roughness_Measurement.pdf#page=4"),
  },
  machining: {
    id: "head-deck-erosion-and-machining-allowance", competencyIds,
    relationship: "Local erosion or a groove across the gasket sealing land can leave a leak path even on a flat head. Before resurfacing, verify that machining is permitted and how much material removal remains for this engine.",
    assumptions: ["Check the defect location and depth against the current service procedure", "The archived Toyota 3VZ-E campaign illustrates separate distortion, erosion and machining criteria only", "Never use the observed gap as a cutting depth"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("toyota-3vze-deck-erosion-example", "Toyota", "Archived 3VZ-E head and block inspection, sheet 2",
      "https://static.nhtsa.gov/odi/tsbs/2018/MC-10145756-9999.pdf#page=24"),
  },
  casting: {
    id: "head-coolant-jacket-leak-localization", competencyIds,
    relationship: "During an isolated cylinder head pressure test, repeated bubbles from the casting wall identify a leak path from the tested passage. Leakage at a test plate or plug belongs to the fixture until a repeat test localizes a casting leak.",
    assumptions: ["Confirm the isolated passage, specified test conditions and outlet location", "A pressure drop alone cannot distinguish a fixture leak from a casting leak", "A dry test result applies only at the test conditions"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("carmec-head-pressure-test", "Carmec", "PTR 1600L cylinder head pressure tester, operating principle",
      "https://www.carmec.si/en/new-machines/engine/cylinder-head/cylinder_head_pressure_tester"),
  },
} as const;
