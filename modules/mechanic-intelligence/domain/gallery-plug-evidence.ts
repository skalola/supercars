import { reference } from "./mechanical-measurement-evidence";

const scope = {
  competencyIds: ["head-valve-motion", "engine-mechanical-condition"],
  sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
} as const;
const blockPlug = reference("detroit-dd-block-gallery-plug", "Detroit", "15 TS-12, rear block oil gallery cup plug",
  "https://static.nhtsa.gov/odi/tsbs/2015/MC-10129676-9999.pdf");
const feed = reference("gm-head-feed-orifice", "General Motors", "PIP4495F, cylinder head oil feed diagnosis",
  "https://static.nhtsa.gov/odi/tsbs/2018/MC-10143445-9999.pdf");

export const galleryPlugEvidence = {
  origin: {
    ...scope, id: "gallery-plug-leak-origin", source: blockPlug,
    relationship: "Identify the fluid and the passage the plug closes on the engine diagram. Trace fresh fluid to the first wet point. Oil can track down from a cover or housing above a dry plug joint.",
    assumptions: ["Identify the plug by location", "Fluid collected on a plug can originate elsewhere"],
  },
  seat: {
    ...scope, id: "head-cup-plug-bore-sealing-land",
    source: reference("detroit-head-cup-plug-pitting", "Detroit", "24CSA-02, observation of bore pitting at the coolant seal",
      "https://static.nhtsa.gov/odi/tsbs/2024/MC-10249508-0001.pdf"),
    relationship: "If coolant first beads where a water-jacket cup plug meets the head, inspect both the plug edge and the bore it seals against. Pitting across that sealing land can let coolant pass a new plug.",
    assumptions: ["Confirm coolant originates at the plug perimeter", "Use the current engine-specific repair procedure"],
  },
  internal: {
    ...scope, id: "rocker-shaft-end-plug-internal-loss",
    source: reference("mack-rocker-shaft-sealing-plugs", "Mack", "11-liter low oil pressure diagnostic process, page 3",
      "https://static.nhtsa.gov/odi/tsbs/2022/MC-10213623-0001.pdf#page=3"),
    relationship: "Where a plug closes a pressurized rocker shaft, a missing end plug lets oil escape inside the engine. Pressure can fall even when the outside stays dry. Confirm the shaft design and account for each specified end plug before returning the engine to service.",
    assumptions: ["Verify the shaft carries pressurized oil", "An oil pressure reading alone cannot identify a missing plug"],
  },
  orifice: {
    ...scope, id: "gallery-closure-and-metered-head-feed", source: feed,
    relationship: "A gallery plug closes an access opening. A feed orifice meters oil to the valve train and must remain open at its specified size. Identify the opening on the lubrication diagram before sealing it.",
    assumptions: ["Verify the installed head and passage layout", "An orifice may look like a small opening in a plug"],
  },
  pressure: {
    ...scope, id: "head-feed-localization-by-port", source: feed,
    relationship: "Compare block and head port pressures at the same engine speed and temperature against the applicable service data. If block pressure is below specification, investigate the oil supply first. On GM’s listed engines, an in-spec block reading with near-zero head pressure points to a restriction in the head feed. A smaller pressure drop can occur in normal operation.",
    assumptions: ["Identify both measurement ports and test conditions", "Confirm the suspected restriction before assigning a cause"],
  },
  conversion: {
    ...scope, id: "block-cup-plug-repair-location", source: blockPlug,
    relationship: "Use the repair approved for the exact engine, passage and plug location. Detroit prohibits drilling and tapping the rear block oil gallery cup plug below the fuel pump on the DD engines in 15 TS-12.",
    assumptions: ["Confirm which casting and fluid circuit are involved", "Plug shape alone does not determine the repair"],
  },
  headRepair: {
    ...scope, id: "dd15-exhaust-side-water-jacket-plug",
    source: reference("detroit-dd15-head-plug-procedure", "Detroit", "24CSA-16, Gen 5 DD15 cylinder head cup plug replacement",
      "https://static.nhtsa.gov/odi/tsbs/2024/MC-11008487-0001.pdf"),
    relationship: "Detroit bulletin 24CSA-16 directs technicians to a special-tool threaded-plug repair for six 24 mm water-jacket plugs below the exhaust ports on applicable Gen 5 DD15 heads. Confirm the location and current workshop procedure before choosing that repair.",
    assumptions: ["Gen 5 DD15, specified head plugs only", "The repair does not transfer to a block oil gallery"],
  },
} as const;
