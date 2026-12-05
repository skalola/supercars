import { reference } from "./mechanical-measurement-evidence";

const scope = {
  competencyIds: ["rotating-assembly-geometry", "engine-mechanical-condition"],
  sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
} as const;

const mahle = reference("mahle-piston-cooling-nozzle-damage", "MAHLE", "Technical Messenger 02/2026, Damaged Cooling Oil Nozzle",
  "https://www.mahle-aftermarket.com/media/media-global-%26-europe/products-and-services/technical_messenger/tm_issues_2026/technical_messenger_2_2026_en.pdf");
const audi = reference("audi-switchable-piston-cooling-gallery", "Audi", "Third-generation EA888, piston cooling jets and function monitoring, page 33",
  "https://static.nhtsa.gov/odi/tsbs/2013/SB-10067764-2280.pdf#page=33");
const porsche = reference("porsche-225-24-piston-cooling-nozzle", "Porsche", "225/24, affected crankcases and installed nozzle inspection, pp. 1 and 5",
  "https://static.nhtsa.gov/odi/tsbs/2025/MC-11015143-0001.pdf");

export const pistonOilDeliveryEvidence = {
  path: {
    ...scope, id: "piston-cooling-oil-path", source: mahle,
    relationship: "Identify whether this engine uses jets and where each jet should deliver oil. Depending on the piston, oil reaches the underside of the crown or enters a cooling gallery. Inspect the nozzle for damage or restriction and verify its aim using the engine’s procedure.",
    assumptions: ["Establish the cooling design and the target for the installed piston"],
  },
  restriction: {
    ...scope, id: "piston-nozzle-local-restriction", source: mahle,
    relationship: "When other jets spray under the same conditions, trace the dry outlet back through its nozzle and local feed. Debris or gasket residue can restrict the outlet. Compare equivalent branches before attributing the loss to the pump.",
    assumptions: ["The outlets share a supply and are enabled under the same test conditions"],
  },
  contact: {
    ...scope, id: "piston-nozzle-skirt-contact", source: mahle,
    relationship: "A witness mark in the skirt recess can indicate contact during assembly or operation. Inspect the nozzle for deformation or breakage and verify its installed clearance and aim before reassembly. Skirt scoring alone leaves the cause open.",
    assumptions: ["Match the mark to the nozzle location", "Confirm condition and clearance on the actual assembly"],
  },
  aim: {
    ...scope, id: "piston-nozzle-spray-target", source: reference("cat-piston-cooling-jet-target", "Caterpillar", "5P-8709 piston cooling jet alignment fixture",
      "https://parts.cat.com/en/catcorp/product/5P-8709"),
    relationship: "Oil leaving a nozzle establishes flow at the outlet. Use the specified target or fixture to check where the stream lands and inspect its pattern. Follow the engine procedure for adjustment or replacement if the stream misses.",
    assumptions: ["The fixture and target suit this engine", "A direction check alone does not measure flow rate"],
  },
  passage: {
    ...scope, id: "piston-nozzle-passage-test-scope", source: porsche,
    relationship: "A prescribed air check can demonstrate an open passage. Installed oil delivery also depends on feed conditions and spray aim. Porsche checks passage after installation on the crankcases covered by bulletin 225/24. Use the test specified for the fitted nozzle.",
    assumptions: ["An air-passage test is authorized for this nozzle", "The required target and operating conditions still need verification"],
  },
  retention: {
    ...scope, id: "piston-nozzle-retention-and-pressure-loss", source: porsche,
    relationship: "Check the nozzle’s retention and seat. A loose nozzle can allow oil to escape at its mounting point and reduce pressure. Porsche ties its repair to specific crankcase part numbers. Identify the installed part and mounting design before choosing the repair.",
    assumptions: ["Distinguish leakage at the mount from restriction at the tip", "Identify the crankcase before applying a bulletin"],
  },
  supply: {
    ...scope, id: "piston-cooling-gallery-pressure-and-outlet-flow", source: audi,
    relationship: "A gauge or switch establishes pressure at the measurement point. If every jet appears dry, verify the shared supply and whether this design enables jet flow under the test conditions. Pressure alone leaves flow and direction at each individual nozzle unverified.",
    assumptions: ["Identify the pressure measurement location", "Distinguish the engine main gallery from a switched jet gallery"],
  },
  control: {
    ...scope, id: "ea888-piston-jet-command-and-feedback", source: audi,
    relationship: "On the Audi system described in the reference, energizing N522 closes the feed to the jets. With cooling requested, F447 monitors pressure in the jet gallery. Its signal cannot verify spray from each nozzle. Match the engine and valve design before interpreting command polarity.",
    assumptions: ["Confirm the N522 and F447 circuit described in this source", "ECM command and hydraulic response are separate observations"],
  },
} as const;
