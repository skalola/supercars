import { reference } from "./mechanical-measurement-evidence";

const competencyIds = ["head-valve-motion", "engine-mechanical-condition"];
export const valveRetentionEvidence = {
  seating: {
    id: "split-keeper-seating-and-valve-retention", competencyIds,
    relationship: "The keeper halves locate in the valve stem groove. The spring loads the retainer against their outer taper, holding the assembly together.",
    assumptions: ["Applies to poppet valves with split keepers and a tapered retainer", "Verify the installed position against the service information for the engine", "Spring force and installed keeper seating are separate inspections"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("subaru-installed-keeper-inspection", "Subaru", "WTY-84R, installed keeper inspection, page 26",
      "https://static.nhtsa.gov/odi/tsbs/2020/MC-10175980-0001.pdf#page=26"),
  },
  retainer: {
    id: "retainer-cone-and-keeper-contact", competencyIds,
    relationship: "Wear or a crack at the retainer's inner cone compromises the surface that holds the keeper halves together under spring load.",
    assumptions: ["Inspect the mating surfaces on the same valve", "Use the manufacturer's hardware and reuse criteria"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("motorservice-retainer-cone-inspection", "Motorservice", "Valves and valve accessories, retainer cone inspection",
      "https://www.ms-motorservice.com/int/en/product-group/7313"),
  },
  groove: {
    id: "valve-stem-groove-condition", competencyIds,
    relationship: "A burr, chip or deformation at the valve stem groove can prevent the keeper from seating correctly even when the retainer looks intact.",
    assumptions: ["Identify the keeper groove on the valve stem", "Distinguish observed damage from a suspected cause of a symptom"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("motorservice-valve-groove-condition", "Motorservice", "Completion of new cylinder heads, inspecting valve stems",
      "https://www.ms-motorservice.com/int/en/technipedia/completion-of-new-cylinder-heads"),
  },
  compatibility: {
    id: "keeper-retainer-taper-and-stem-fit", competencyIds,
    relationship: "The keeper taper must match the retainer cone. The keeper must also fit the valve stem diameter and groove profile.",
    assumptions: ["Verify the exact valve, keeper and retainer combination with the supplier", "The dimensions of one product are specific to that design"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("comp-lock-retainer-compatibility", "COMP Cams", "Super 7 valve locks, part 636-1, fit and taper",
      "https://www.compcams.com/titanium-valve-locks-super-7-8-176-angle-11-32-stem-size.html"),
  },
} as const;
