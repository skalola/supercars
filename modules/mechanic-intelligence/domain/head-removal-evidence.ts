import { reference } from "./mechanical-measurement-evidence";

const scope = {
  competencyIds: ["head-valve-motion", "engine-mechanical-condition"],
  sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
} as const;
const gasket = reference("reinz-composite-gasket-damage", "Victor Reinz", "Composite cylinder-head gasket damage analysis",
  "https://www.victorreinz.com/en/service-downloads/practical-information/composite-cylinder-head-gaskets-and-damage-analysis.aspx");

export const headRemovalEvidence = {
  record: {
    ...scope, id: "head-gasket-as-found-leak-location", source: gasket,
    relationship: "Record the suspected leak location before disturbing the joint. Photograph both faces of the removed gasket in their original orientation, identify the cylinder numbers, and match the marks to the same places on the head and block before cleaning. Keep the gasket for comparison with the earlier test results.",
    assumptions: ["Preserve the distinction between pre-existing marks and damage during removal", "Use pre-removal observations when available"],
  },
  track: {
    ...scope, id: "head-gasket-combustion-track-endpoints", source: gasket,
    relationship: "On a composite head gasket a dark track across the bridge between two cylinder openings can support combustion gas passing between those cylinders. Trace both ends and compare the matching deck surfaces with any earlier compression or leak-down results. The track alone cannot establish why the joint lost its seal.",
    assumptions: ["Locate both endpoints before inferring the destination", "Confirm gasket construction"],
  },
  jacket: {
    ...scope, id: "head-gasket-combustion-to-coolant-track", source: gasket,
    relationship: "A continuous track from a combustion sealing ring to a coolant opening suggests a possible gas path into the cooling jacket. Compare that route with the corresponding head and block surfaces and any pre-removal evidence of combustion gas in coolant. A stain near the opening alone leaves the path unconfirmed.",
    assumptions: ["Identify both endpoints on the same gasket face", "Confirm continuity and distinguish damage during removal"],
  },
  liquid: {
    ...scope, id: "head-gasket-fluid-trace-limit", source: gasket,
    relationship: "White deposits near a coolant passage can be a clue to coolant leakage. Compare their location with earlier leak observations or pressure-test results. Oil and coolant leaks may leave little visible evidence on a removed composite gasket, even when it looks normal.",
    assumptions: ["Identify which fluid and boundary are involved", "A deposit cannot by itself identify a failed gasket or cracked casting"],
  },
  release: {
    ...scope, id: "head-bolt-release-and-casting-distortion",
    source: reference("honda-insight-head-bolt-release", "American Honda", "16-101, cylinder head removal and inspection, page 9",
      "https://static.nhtsa.gov/odi/tsbs/2017/SB-10108291-9340.pdf#page=9"),
    relationship: "Unload the cylinder head bolts in the removal order and stages specified for the engine. Uneven release can distort the casting, which also compromises a later flatness measurement. Obtain the loosening diagram for the installed engine before starting.",
    assumptions: ["The Honda procedure is an example for the listed Insight engines", "Removal sequence and step size are engine specific"],
  },
  positions: {
    ...scope, id: "head-teardown-valvetrain-position-record",
    source: reference("subaru-head-valvetrain-position-record", "Subaru", "WTY-84R, cam cap, rocker arm and shim positions, page 10",
      "https://static.nhtsa.gov/odi/tsbs/2019/MC-10154203-9999.pdf#page=10"),
    relationship: "Record each cap, rocker and selective shim by cylinder, intake or exhaust position, and orientation as it comes out. Use a labeled tray or diagram so measurements can be traced to the original valve and mating components. If positions were lost, verify identification and clearances using the engine procedure before assembly.",
    assumptions: ["Identify the installed valve train", "Similar-looking parts can have different fitted positions"],
  },
  clean: {
    ...scope, id: "head-deck-cleaning-and-passage-protection",
    source: reference("felpro-gasket-surface-preparation", "Fel-Pro", "Tools for gasket surface preparation",
      "https://www.felpro.com/technical/tecblogs/tools-to-use-for-gasket-surface-preparation.html"),
    relationship: "After documenting the joint, shield the open passages and remove gasket residue using the method approved for the casting. A plastic scraper is suited to an aluminum sealing surface. Collect loose debris and account for every temporary cover before inspection and assembly.",
    assumptions: ["Protect the finish required by the gasket", "Follow the engine procedure for cleaners and tools"],
  },
  abrasive: {
    ...scope, id: "head-deck-abrasive-material-loss",
    source: reference("gm-surface-conditioning-disks", "General Motors", "00-06-01-012L, gasket sealing surface cleaning",
      "https://static.nhtsa.gov/odi/tsbs/2022/MC-10222732-0001.pdf"),
    relationship: "A powered abrasive disc can remove base metal, alter deck flatness and carry grit into the oil system. If one has already been used, inspect for grooves, check the specified flatness and finish, and assess contamination before assembly.",
    assumptions: ["Surface shine cannot establish geometry or finish", "Verify the cleaning process for the engine"],
  },
} as const;
