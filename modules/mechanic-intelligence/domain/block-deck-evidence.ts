import { reference } from "./mechanical-measurement-evidence";

const scope = {
  competencyIds: ["rotating-assembly-geometry", "engine-mechanical-condition"],
  sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
} as const;
const toyota = reference("toyota-3vze-block-deck-inspection", "Toyota", "3VZ-E block inspection, distortion and erosion, sheets 4–5",
  "https://static.nhtsa.gov/odi/tsbs/2018/MC-10145756-9999.pdf#page=26");

export const blockDeckEvidence = {
  flatness: {
    ...scope, id: "block-deck-flatness-path-and-temperature",
    source: reference("subaru-fa-fb-block-deck-inspection", "Subaru", "02-160-15, block measuring conditions and deck paths, page 3",
      "https://static.nhtsa.gov/odi/tsbs/2015/MC-10141513-9999.pdf#page=3"),
    relationship: "Bring the clean block to the inspection temperature specified for that engine. Check all prescribed straightedge paths with feeler gauges. Compare the largest gap with the block-deck limit for the same span and direction.",
    assumptions: ["Confirm the reference surface is the block deck", "An individual path samples only part of the deck"],
  },
  erosion: {
    ...scope, id: "block-deck-erosion-sealing-land", source: toyota,
    relationship: "A block deck can meet its flatness limit and still have a groove or pit crossing the gasket sealing land. Map the defect against the fire ring and fluid passages. Measure its depth relative to adjacent sound metal using the specified method. Toyota’s 3VZ-E inspection uses a dial indicator.",
    assumptions: ["Identify which sealed boundary the defect crosses", "Straightedge gap and local erosion depth are separate measurements"],
  },
  machining: {
    ...scope, id: "block-deck-machining-history-and-allowance", source: toyota,
    relationship: "A measured gap does not specify a cut depth. Establish whether resurfacing is permitted and how much material was previously removed. Some procedures, including the cited 3VZ-E procedure, limit the combined removal from the head and block. Check the remaining allowance before authorizing a cut.",
    assumptions: ["Use the allowance for the actual engine", "Unknown prior machining leaves the remaining allowance unverified"],
  },
  liner: {
    ...scope, id: "block-liner-deck-leak-evidence",
    source: reference("gm-liner-deck-porosity", "General Motors", "18-NA-115, liner-to-deck coolant entry, page 2",
      "https://static.nhtsa.gov/odi/tsbs/2024/MC-11006353-0001.pdf#page=2"),
    relationship: "Surface pock marks alone cannot establish a passage into the coolant jacket. On the engines in GM’s bulletin, the shop uses coolant tracer dye and a borescope under the prescribed test conditions to trace entry at the liner-to-deck area. A wet piston crown alone leaves the fluid and its origin uncertain.",
    assumptions: ["Match the bulletin's engine and symptoms", "Distinguish coolant entry from residual fuel"],
  },
  internal: {
    ...scope, id: "block-porosity-and-shared-fluid-boundaries",
    source: reference("cummins-block-porosity-differential", "Cummins", "TSB200162, internal block porosity and alternate leak paths",
      "https://static.nhtsa.gov/odi/tsbs/2021/MC-10188844-9999.pdf#page=2"),
    relationship: "Oil and coolant mixing establishes communication between circuits. An oil cooler is another shared boundary. Use the engine's diagnostic sequence to test applicable coolers and other leak paths before assigning the fault to internal block porosity.",
    assumptions: ["Confirm which fluid entered which circuit", "Test only components present on the engine"],
  },
  external: {
    ...scope, id: "block-wall-external-leak-origin",
    source: reference("stellantis-coolant-residue-leak-origin", "Stellantis", "S2307000002 Rev. B, external coolant leak inspection",
      "https://static.nhtsa.gov/odi/tsbs/2024/MC-11001459-0001.pdf#page=2"),
    relationship: "Coolant from a hose, cover or gasket above the block can leave residue on its wall. Trace the first fresh wet point under the specified cooling-system test before attributing the leak to a crack in the casting.",
    assumptions: ["Trace the source rather than the lowest wet point", "Identify whether leakage emerges from the casting itself"],
  },
} as const;
