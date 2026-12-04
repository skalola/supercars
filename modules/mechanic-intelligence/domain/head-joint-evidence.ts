import { cylinderHeadInspectionEvidence } from "./cylinder-head-inspection-evidence";
import { reference } from "./mechanical-measurement-evidence";

const competencyIds = ["head-valve-motion", "engine-mechanical-condition"];
const fasteners = reference("felpro-head-bolt-load-and-reuse", "Fel-Pro", "Comparing torque-to-angle and torque-to-yield fasteners",
  "https://www.felpro.com/en-ca/technical/tecblogs/tta-vs-tty-bolts.html");

// Original relationships. Application-specific torques, angles and inspection limits come from the matched procedure.
export const headJointEvidence = {
  seal: {
    id: "head-joint-sealed-passages", competencyIds, source: cylinderHeadInspectionEvidence.finish.source,
    relationship: "The head gasket seals combustion pressure around each cylinder and separates coolant and oil passages at the head-to-block joint. To investigate leakage, identify which fluid or gas crosses which boundary.",
    assumptions: ["Confirm the source of an observed leak", "External residue alone cannot identify the failed interface"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  clamp: {
    id: "head-joint-friction-and-clamp-load", competencyIds, source: fasteners,
    relationship: "Bolt tension supplies the gasket's clamping force. Thread and under-head friction consume part of the applied torque, so a torque wrench click alone cannot verify preload. Match the specified thread condition, lubricant and seating surfaces.",
    assumptions: ["Identify the engine and installed fastener set", "A torque reading alone cannot quantify clamp force"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  sequence: {
    id: "head-joint-staged-tightening", competencyIds,
    source: reference("elring-head-joint-tightening-sequence", "Elring", "Cylinder-head bolts, staged tightening, page 14",
      "https://www.elring.com/CELUM/10008/10019/43905.pdf#page=14"),
    relationship: "The seating torque and each angle pass distribute load across the joint. Follow the specified bolt order and complete each stage across the required group. Combining passes on one bolt changes how the gasket is loaded.",
    assumptions: ["Match fastener type, location and revision", "Tightening order and values vary by application"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  reuse: {
    id: "head-bolt-yield-and-reuse-policy", competencyIds, source: fasteners,
    relationship: "An angle step specifies rotation. It does not establish the bolt's reuse policy. Replace used bolts identified as torque-to-yield or single-use. When the engine procedure permits inspection for reuse, apply all its criteria.",
    assumptions: ["Use the procedure for the fitted bolts or studs", "Appearance alone cannot establish eligibility"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  diameter: {
    id: "head-bolt-diameter-at-inspection-points", competencyIds,
    source: reference("honda-accord-head-bolt-inspection", "American Honda", "17-089, 2013–14 Accord L4 except Hybrid, head bolt inspection, page 22",
      "https://static.nhtsa.gov/odi/tsbs/2018/MC-10133019-9999.pdf#page=22"),
    relationship: "Where the service procedure specifies a minimum diameter at two locations, compare each point on the same bolt with that minimum. Averaging the two readings can conceal local necking.",
    assumptions: ["The specific bolt must be eligible for this inspection", "Use the prescribed measurement locations and minimum", "A dimensional pass alone cannot approve reuse"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  hole: {
    id: "head-bolt-bottoming-and-blind-hole-fluid", competencyIds,
    source: reference("payen-head-bolt-hole-preparation", "Payen", "Head bolt fitting instructions, page XXI",
      "https://www.felpro.com/content/dam/marketing/emea/fmmp/ecat/EMEA_CAT_PA_HEADBOLTS_CATPA1201_2012-2013_EN_HQ.pdf#page=23"),
    relationship: "A bottomed bolt can register torque before it clamps the head. Check bolt length against its assigned position, available thread depth and debris. Trapped liquid in a blind hole can hydraulically load the casting. Clear pooled fluid before tightening and use the specified thread preparation.",
    assumptions: ["Distinguish blind from through holes", "Verify actual hole depth and fastener seating"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  orientation: {
    id: "head-gasket-bank-and-orientation", competencyIds,
    source: reference("felpro-head-gasket-orientation", "Fel-Pro", "Gasket orientation and directional markings",
      "https://www.felpro.com/technical/tecblogs/which-direction-to-install-a-gasket.html"),
    relationship: "Verify the part number, bank and directional marks against the engine and gasket instructions. A gasket can sit on the dowels in the wrong orientation.",
    assumptions: ["Use the markings for the specific gasket", "Some designs are reversible"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  passages: {
    id: "head-gasket-coolant-metering", competencyIds,
    source: reference("felpro-head-gasket-coolant-metering", "Fel-Pro", "Coolant hole size and position",
      "https://www.felpro.com/en-ca/technical/tecblogs/size-and-position-of-coolant-holes-on-gaskets.html"),
    relationship: "Gasket openings can meter coolant flow and intentionally differ from casting openings. Confirm fitment and orientation before assembly. Keep the gasket unmodified.",
    assumptions: ["Check the specific engine and gasket design", "A smaller opening alone is insufficient evidence of a mismatch"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  coating: {
    id: "head-gasket-coating-and-sealant", competencyIds,
    source: reference("felpro-coated-gasket-installation", "Fel-Pro", "Clean and dry gasket installation",
      "https://www.felpro.com/en-ca/technical/tecblogs/clean-dry.html"),
    relationship: "Use the gasket maker's specified surface preparation. Coated gaskets designed for dry installation rely on their own coating. Added sealant can interfere with sealing or enter a passage. Apply sealant only at explicitly specified locations.",
    assumptions: ["Identify the gasket construction and any specified joint intersections", "Check surface finish and flatness separately"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
} as const;
