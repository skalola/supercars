import { reference } from "./mechanical-measurement-evidence";

const scope = {
  competencyIds: ["rotating-assembly-geometry", "engine-mechanical-condition"],
  sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
} as const;
const ford = reference("ford-1993-mustang-core-plug-service", "Ford", "1993 Mustang Workshop Manual, 03-00, Core Plugs",
  "https://www.fordservicecontent.dealerconnection.com/pubs/content/~WSPB/~MUS~LEN/19/SPB30022.HTM");
const melling = reference("melling-expansion-plug-fit", "Melling", "2026 Expansion/Freeze Plug Guide, hole preparation and driving the plug",
  "https://melling.com/wp-content/uploads/2025/05/2026-plug-catalog.pdf#page=2");
const toyota = reference("toyota-corolla-rear-block-galley-plug", "Toyota", "T-SB-0280-17, rear engine oil galley, pp. 5–12",
  "https://static.nhtsa.gov/odi/tsbs/2017/MC-10119410-9999.pdf#page=11");

export const blockPlugEvidence = {
  design: {
    ...scope, id: "block-plug-passage-and-design", source: ford,
    relationship: "Locate the opening on the engine diagram and identify the circuit it closes. Match the plug design and size to that location. Cup, expansion and threaded plugs use different seating methods. Extract the old plug, inspect its bore, then verify the new plug’s seating and seal.",
    assumptions: ["Identify the engine, casting and opening", "Shape alone does not identify the fluid circuit"],
  },
  removal: {
    ...scope, id: "block-plug-extraction-and-bore-inspection", source: ford,
    relationship: "Use the extraction method specified for the old plug and recover it before closing the opening. Inspect the exposed sealing surface for removal damage. If the old plug fell into the jacket, locate and retrieve it using the engine’s service procedure before installing the new plug.",
    assumptions: ["Distinguish the removable plug from the casting", "Check that the opened passage is clear before closure"],
  },
  sealer: {
    ...scope, id: "block-plug-sealer-applicability", source: melling,
    relationship: "Match the sealant or lubricant to the plug, bore and engine procedure. Melling describes a prepared press-fit bore that can seal without added sealer. Some engine procedures specify a retaining compound. Extra sealer cannot compensate for a loose or damaged seat.",
    assumptions: ["Use requirements for the fitted plug and circuit", "Inspect the fit before choosing a compound"],
  },
  bore: {
    ...scope, id: "block-plug-bore-fit", source: ford,
    relationship: "Inspect the cleaned bore for gouges, corrosion and loss of fit across the sealing surface. A bead of sealer cannot restore an interference fit. Ford’s cited procedure allows machining for a specified oversize plug. Check what bore repair the actual engine permits before selecting a replacement.",
    assumptions: ["The bore belongs to a press-fit plug", "Oversize repairs require an application-specific procedure"],
  },
  cup: {
    ...scope, id: "block-cup-plug-driver-contact", source: melling,
    relationship: "For the cup design in Melling’s guide, the driver bears on the inside bottom and keeps the cup square to the bore. Loading the sealing rim or bottoming the plug can deform it. Use the driver and seating depth specified for the fitted plug.",
    assumptions: ["Confirm a cup-style press fit", "Disc and threaded plugs need their own installation method"],
  },
  recess: {
    ...scope, id: "pressed-gallery-plug-seating-datum",
    source: reference("gm-pip4836a-gallery-cup-plugs", "General Motors", "PIP4836A, Duramax LGH/LML rear gallery cup plugs, p. 2",
      "https://static.nhtsa.gov/odi/tsbs/2015/MC-10127197-9999.pdf#page=2"),
    relationship: "Measure the specified recess from the casting face to the pressed plug, using the datum for that opening. GM’s PIP4836A specifies a recess and sealer for its listed rear gallery cups. Verify both against the exact application.",
    assumptions: ["Confirm a pressed gallery cup and its location", "A recess and a projection are opposite measurements"],
  },
  chips: {
    ...scope, id: "gallery-plug-repair-debris-control", source: toyota,
    relationship: "Thread cutting can put metal chips into the oil feed. In Toyota’s specified Corolla repair, a temporary barrier protects the gallery. Clean the bore, remove the temporary plug and account for debris before fitting the permanent closure. First verify that threading is an approved repair for this location.",
    assumptions: ["Confirm the applicable repair before machining", "No temporary barrier may remain in the oil supply"],
  },
  projection: {
    ...scope, id: "threaded-gallery-plug-projection-clearance", source: toyota,
    relationship: "In Toyota’s rear galley repair for the listed 2009–2017 Corolla engines, measure projection above the bore boss at four positions a quarter-turn apart. The highest point controls clearance to the flywheel or drive plate. Check the installed height separately from tightening torque.",
    assumptions: ["Listed 2ZR-FE or 2ZR-FAE and the rear block repair in T-SB-0280-17", "Four measurements from the same boss"],
  },
  coolant: {
    ...scope, id: "water-jacket-plug-seal-verification",
    source: reference("jlr-core-plug-coolant-leak-check", "Land Rover", "SSM 59917, cooling circuit and plug leak inspection",
      "https://static.nhtsa.gov/odi/tsbs/2012/MC-10072217-0699.pdf"),
    relationship: "With the engine cool, refill as specified and perform the cooling-system pressure test at the pressure authorized for that vehicle. Watch the cleaned plug perimeter for fresh coolant. A pressure drop alone cannot locate the leak.",
    assumptions: ["The plug closes the coolant jacket", "Use the applicable cooling circuit and service limit"],
  },
} as const;
