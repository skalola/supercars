import { reference } from "./mechanical-measurement-evidence";

const context = {
  competencyIds: ["head-valve-motion", "engine-mechanical-condition"],
  sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
} as const;
const arp = reference("arp-thread-cleaning-and-seating", "ARP", "Fastener installation FAQ, head studs",
  "https://www.arp-bolts.com/tech/fastener-installation-faq");
const toyota = reference("toyota-2az-fe-block-thread-repair", "Toyota", "T-SB-0015-11, applicability and insert locations, pp. 1, 6–7",
  "https://cartipsdaily.com/wp-content/uploads/2025/11/sb0015t11.pdf#page=7");

export const threadIntegrityEvidence = {
  designation: {
    ...context, id: "metric-thread-diameter-and-pitch",
    source: reference("bolt-depot-metric-designation", "Bolt Depot", "How fastener measurements are notated",
      "https://boltdepot.com/fastener-information/measuring/notation"),
    relationship: "In a metric thread designation the first number gives nominal thread diameter and the second gives pitch, both in millimeters. Compare both with the specified mating thread. Bolt length is a separate dimension.",
    assumptions: ["Use explicit metric diameter and pitch for both threads", "A wrench size measures the head across flats"],
  },
  bind: {
    ...context, id: "head-fastener-obstructed-entry", source: arp,
    relationship: "If the fastener binds as it starts by hand, stop. Verify diameter and pitch, inspect the first threads on the fastener and in the hole for damage, and look for debris before applying torque.",
    assumptions: ["Confirm a hand-start application", "Resistance alone cannot identify its cause"],
  },
  cleaning: {
    ...context, id: "thread-cleaning-and-material-loss", source: arp,
    relationship: "For intact but dirty threads ARP specifies a matching thread chaser for its head studs. A cutting tap removes metal. Cleaning cannot restore missing load-bearing threads.",
    assumptions: ["Follow the installed fastener's preparation instructions", "Inspect the parent threads after cleaning"],
  },
  repair: {
    ...context, id: "block-thread-insert-eligibility", source: toyota,
    relationship: "An insert repair depends on the engine, the damaged hole's position and the condition of the block. Check the manufacturer's repair limits before machining. A new bolt cannot replace stripped threads in the block.",
    assumptions: ["Distinguish damage on the bolt from damage in the block", "An approved repair for one position does not authorize another"],
  },
  position: {
    ...context, id: "2az-fe-thread-repair-hole-location", source: toyota,
    relationship: "For vehicles covered by Toyota T-SB-0015-11, figure 3 identifies six insert locations and excludes the end holes. Toyota calls for block replacement if an excluded hole is damaged. The procedure also requires checking deck flatness.",
    assumptions: ["Confirm the vehicle against the bulletin's applicability table", "Identify the exact hole on the diagram and check current service information"],
  },
} as const;
