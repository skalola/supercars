import { reference } from "./mechanical-measurement-evidence";

const competencyIds = ["head-valve-motion", "engine-mechanical-condition"];
const inspection = reference("mitsubishi-camshaft-inspection", "Mitsubishi Motors", "2022 DG engine inspection, camshaft runout, journal clearance and end play",
  "https://mitsubishitechinfo.com/data/DG/2022/02/HTML/N502010480006R00USA.htm");
const capInstallation = reference("mahle-camshaft-cap-position", "MAHLE", "Camshaft installation, split cam towers",
  "https://www.mahle-aftermarket.com/na/en/support/installation-tips/camshaft-installation.jsp");
const boreAlignment = reference("king-cam-bearing-alignment", "King Engine Bearings", "Camshaft bearings, housing misalignment and localized wear",
  "https://www.kingbearings.com/wp-content/uploads/2015/03/Camshaft-Bearings.pdf#page=4");

export const camSupportEvidence = {
  alignment: {
    id: "camshaft-support-common-axis", competencyIds, source: boreAlignment,
    relationship: "Each bore can be the right diameter while its center is offset. Check whether the assembled supports share a common axis using the engine's prescribed alignment check.",
    assumptions: ["Use the intended housing assembly and clamping condition", "An alignment fault can load one side of a journal", "One local clearance reading cannot establish alignment across the tunnel"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  caps: {
    id: "camshaft-cap-position-and-clamping", competencyIds, source: capInstallation,
    relationship: "On split cam towers, verify each cap's original position and direction, then check seating and the specified tightening sequence and torque. Stop if the cam binds under the prescribed test conditions.",
    assumptions: ["Identify whether the caps and head are a matched assembly", "Use the prescribed valve loading and piston position for any rotation check"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  runout: {
    id: "camshaft-journal-runout-on-supports", competencyIds, source: inspection,
    relationship: "With the removed camshaft on the specified support journals, measure the indicated journal through a full turn. Total indicated runout (TIR) is the highest reading minus the lowest reading.",
    assumptions: ["Use the specified supports and measuring journal for this shaft", "Lobe lift and sprocket runout are separate measurements", "An in-limit shaft reading leaves housing alignment to be checked separately"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  clearance: {
    id: "camshaft-journal-local-clearance", competencyIds, source: inspection,
    relationship: "At one journal, subtract the shaft diameter from the assembled bearing bore diameter to get diametral oil clearance. Measure the bore under the specified clamping condition.",
    assumptions: ["Match the bore and journal location", "Use the limits for the installed bearing design"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  matched: {
    id: "camshaft-cap-and-housing-serviceability", competencyIds, source: inspection,
    relationship: "When the caps and head are machined together, preserve the matched set. Check the engine's service instructions before substituting a cap or authorizing machining.",
    assumptions: ["Identify the installed carrier design", "Individual cap replacement is restricted on the cited application"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  thrust: {
    id: "camshaft-thrust-travel", competencyIds, source: inspection,
    relationship: "Camshaft end play is axial travel between thrust faces. It checks a different direction from journal runout and cannot establish whether the support bores share a common axis.",
    assumptions: ["Check axial travel against the engine-specific thrust specification separately"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
} as const;
