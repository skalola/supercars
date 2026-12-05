import { reference } from "./mechanical-measurement-evidence";

const competencyIds = ["head-valve-motion", "engine-control-feedback"];
const honda = reference("honda-b16a-profile-switching", "Honda", "B16A VTEC rocker coupling and mode selection",
  "https://global.honda/en/tech/engine/car/B16A_integra_vtec/");
const audi = reference("audi-sliding-cam-profiles", "Audi", "Self-study program 661, exhaust camshaft profiles, page 13",
  "https://static.nhtsa.gov/odi/tsbs/2017/MC-10127901-9999.pdf#page=17");

export const variableLiftEvidence = {
  rocker: {
    id: "variable-lift-rocker-coupling", competencyIds, source: honda,
    relationship: "On a switching-rocker design such as the B16A, oil pressure moves a locking pin so the rocker follows a different cam profile. The command identifies the requested state. Confirm the coupling or measure valve travel to verify the response.",
    assumptions: ["Identify the rocker design and oil circuit", "A command alone cannot establish mechanical engagement"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  enable: {
    id: "variable-lift-operating-conditions", competencyIds, source: honda,
    relationship: "Profile selection can depend on engine speed, load and other enabling conditions. Check the requested mode at the operating point where the symptom occurs before investigating a failed switch.",
    assumptions: ["Use the calibration for the actual engine", "A single speed threshold cannot be transferred between engines"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  pressure: {
    id: "rocker-oil-switch-evidence", competencyIds,
    source: reference("honda-rocker-pressure-switch-signal", "American Honda", "13-021, rocker oil pressure switch circuit, July 2013",
      "https://static.nhtsa.gov/odi/tsbs/2013/SB-10052884-2696.pdf#page=1"),
    relationship: "A rocker oil pressure switch reports a circuit state. Verify the switch signal and oil supply against the procedure for the installed engine. The switch cannot measure locking-pin movement or valve travel.",
    assumptions: ["Verify the signal polarity for this application", "A switch or wiring fault can give misleading feedback"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  eccentric: {
    id: "eccentric-shaft-variable-lift", competencyIds,
    source: reference("bmw-eccentric-lever-lift", "BMW Group", "7 Series Valvetronic intermediate follower and eccentric shaft",
      "https://www.press.bmwgroup.com/usa/article/attachment/T0022133EN_US/41415#page=6"),
    relationship: "Valvetronic uses a motor to position an eccentric shaft. Through an intermediate lever, shaft position changes intake valve lift. Compare commanded and reported shaft position first. Actual valve travel requires a separate check at the valve.",
    assumptions: ["Confirm the installed linkage and the meaning of the position signal", "Shaft angle is not a linear valve-travel measurement"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  sliding: {
    id: "sliding-cam-profile-and-duration", competencyIds, source: audi,
    relationship: "On a sliding-cam system an actuator shifts a cam element onto a different profile. The profiles can have the same peak lift and different opening duration. Use the expected distinguishing feature for that engine when checking a shift.",
    assumptions: ["Identify the cam element and its profiles", "Equal peak readings alone do not prove that a shift failed"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  electrohydraulic: {
    id: "electrohydraulic-intake-lift-transmission", competencyIds,
    source: reference("fiat-multiair-valve-motion", "Fiat", "MultiAir electrohydraulic intake valve operating principle",
      "https://www.media.stellantis.com/uk-en/fiat/press/new-multiair-technology-more-power-less-fuel-lower-emissions"),
    relationship: "In the cited MultiAir design, a cam-driven piston transmits motion through a hydraulic chamber when the solenoid valve closes. Opening the solenoid releases that coupling. Its timing changes the intake valve event.",
    assumptions: ["Confirm the actuator design", "An electrical command alone does not confirm hydraulic transmission to the valve"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
} as const;
