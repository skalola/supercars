import { reference } from "./mechanical-measurement-evidence";

const scope = { competencyIds: ["rotating-assembly-geometry"], sourceApplicability: "SCOPED_SOURCE_EXAMPLE" } as const;
const rods = reference("honda-fracture-rod-identification", "American Honda", "ServiceNews, working with fracture-split rods",
  "https://static.nhtsa.gov/odi/tsbs/2017/MC-10108292-9340.pdf");
const pistons = reference("honda-piston-rod-removal-record", "American Honda", "16-101, piston and rod removal, page 12",
  "https://static.nhtsa.gov/odi/tsbs/2017/SB-10108291-9340.pdf#page=12");
const mains = reference("detroit-series60-main-cap-location", "Detroit", "2–01–13, Series 60 crankshaft installation, pp. 2–3",
  "https://static.nhtsa.gov/odi/tsbs/2013/MC-10141048-9999.pdf#page=3");

export const blockTeardownEvidence = {
  index: {
    ...scope, id: "short-block-teardown-location-record", source: pistons,
    relationship: "Before separating an assembly, record its cylinder or journal position and its orientation relative to a fixed engine reference. Photograph the installed marks and give each position a labeled place on the bench. Keep that record with the parts through cleaning and inspection.",
    assumptions: ["Confirm the engine's cylinder numbering and reference end", "Keep the record legible after cleaning"],
  },
  rod: {
    ...scope, id: "connecting-rod-cap-pair-and-orientation", source: rods,
    relationship: "Keep each connecting rod cap with its original rod and record which way it faces before separation. On fracture-split rods the two irregular faces register the big end in its original shape. Similar bolt spacing or a cap that appears to fit cannot establish the pair.",
    assumptions: ["Confirm the rod design", "Cap identity and orientation are separate checks"],
  },
  stamp: {
    ...scope, id: "rod-big-end-size-code-and-cylinder-identity", source: rods,
    relationship: "On the Honda rods described in ServiceNews, the factory stamp identifies a big-end size class. Multiple rods can share that code. Correlate a cylinder number with the teardown marks, photographs or records for this engine before assigning a cap.",
    assumptions: ["Decode factory markings with the applicable service data", "A size grade alone cannot uniquely identify a part"],
  },
  face: {
    ...scope, id: "fracture-face-registration", source: rods,
    relationship: "Preserve the irregular fracture faces. Filing, grinding or smoothing them removes features that locate the cap on its rod and can change the assembled bore. Protect the faces during cleaning. If either face is damaged, set the pair aside for evaluation to the engine maker’s criteria.",
    assumptions: ["Applies to fracture-split mating faces", "A close visual fit cannot establish bore geometry"],
  },
  main: {
    ...scope, id: "main-cap-machined-saddle-and-direction", source: mains,
    relationship: "On a block whose main caps were bored in position, each cap belongs to its original saddle in its original direction. Record the station and the side carrying its reference mark. A cap that bolts on elsewhere can put the bore out of alignment.",
    assumptions: ["Confirm the cap or bedplate design", "The direction of the marked side is engine specific"],
  },
  shell: {
    ...scope, id: "bearing-shell-as-found-half-and-journal", source: mains,
    relationship: "Keep each removed bearing shell indexed by journal and by upper or lower half. Record wear on the corresponding shell and journal before cleaning. If the procedure permits reuse, the original location is only the starting point. Condition and clearance still require inspection.",
    assumptions: ["Preserving a shell for inspection does not authorize reuse", "Match the procedure to the crankshaft and bearings being installed"],
  },
  feed: {
    ...scope, id: "bearing-shell-oil-feed-registration", competencyIds: ["rotating-assembly-geometry", "oil-circulation"],
    source: reference("mahle-bearing-oil-hole-alignment", "MAHLE", "Engine component failure guide, bearing oil supply, page 59",
      "https://www.mahle-aftermarket.com/media/local-media-north-america/pdfs-%26-thumbnails/mahle-engine-component-%26-filters-failure-guide.pdf#page=59"),
    relationship: "Check that the correct shell is in the specified half and its oil hole aligns with the housing oil feed. A seated locating tang alone cannot verify that passage. A reversed or misplaced shell can obstruct oil delivery to the journal.",
    assumptions: ["Identify the oil feed and specified shell for that housing", "Shell holes and grooves vary by application"],
  },
  piston: {
    ...scope, id: "piston-cylinder-and-reference-direction", source: pistons,
    relationship: "Record each piston’s cylinder number and its installed direction relative to the front of the engine before removal. Keep the piston and rod assembly indexed together. Use the engine’s service drawing to interpret an existing arrow, notch or other crown mark.",
    assumptions: ["Verify what the manufacturer calls the front", "A directional mark alone does not identify the original bore"],
  },
} as const;
