import { mechanicalMeasurements, reference } from "./mechanical-measurement-evidence";

const competencyIds = ["head-valve-motion", "engine-mechanical-condition"];
const cutterManual = reference("neway-valve-seat-pattern", "Neway", "Valve seat cutter manual, inspection and contact location, pages 8–9",
  "https://newaymfg.com/literature/OperMan.pdf#page=8");
const seatReference = reference("vw-cjra-valve-seat-geometry", "Volkswagen", "Routan quick reference, CJRA valve seat width and guide-axis runout",
  "https://static.nhtsa.gov/odi/tsbs/2013/MC-10074155-2280.pdf#page=31");

export const valveSeatEvidence = {
  width: {
    id: "valve-seat-width-and-matching-valve", competencyIds,
    relationship: "Compare the width of the seating surface around the valve with the specification for that engine and valve. Intake and exhaust seats can have different limits.",
    assumptions: ["Identify the valve and the measured surface", "Seat width, seat outside diameter and valve margin thickness describe different features", "A width within range at one point establishes only that local dimension"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE", source: seatReference,
  },
  location: {
    id: "valve-face-contact-band-location", competencyIds,
    relationship: "On the sloping valve face, the margin is the outer edge and the stem is toward the inner edge. The seat profile determines both where the contact band lies and how wide it is.",
    assumptions: ["Locate the transfer on the valve face", "Use the intended contact location for the fitted design", "Recheck width and location together after approved seat work"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE", source: cutterManual,
  },
  interference: {
    id: "valve-seat-interference-and-witness-mark", competencyIds,
    relationship: "In an interference-angle design, the valve face and seat angles differ intentionally. Initial contact can leave a narrow witness line. The width of that line can differ from the machined seating surface.",
    assumptions: ["Confirm whether the angle difference is intentional on this engine", "Use the prescribed marking and width measurement methods", "A narrow initial line alone cannot establish the need to remove material"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE", source: cutterManual,
  },
  alignment: {
    id: "valve-seat-runout-relative-to-guide", competencyIds,
    relationship: "An interrupted or one-sided contact pattern calls for checking the valve face and stem and measuring seat runout relative to the guide axis. The pattern alone cannot identify which part is eccentric.",
    assumptions: ["Ensure the mating surfaces are clean and the guide can provide a reliable reference", "Compare actual seat runout with its own engine-specific limit", "Check the transferred contact around the circumference"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE", source: seatReference,
  },
  sealing: {
    id: "valve-seat-contact-and-sealing-verification", competencyIds,
    relationship: "The contact mark shows where the valve touches. A separate prescribed leak or port vacuum test evaluates sealing under the test conditions.",
    assumptions: ["Check the correct assembled valve and port", "Use the applicable leakage acceptance criteria", "Verify valve recess after seat work when required"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE", source: mechanicalMeasurements.guide.source,
  },
} as const;
