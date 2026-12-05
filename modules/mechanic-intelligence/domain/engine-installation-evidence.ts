import { reference } from "./mechanical-measurement-evidence";

const scope = {
  competencyIds: ["rotating-assembly-geometry", "oil-circulation"],
  sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
} as const;
const vw = reference("vw-replacement-engine-priming", "Volkswagen", "13-20-01TT, pre-start oil circulation",
  "https://static.nhtsa.gov/odi/tsbs/2020/MC-10178419-0001.pdf");
const ls = reference("chevrolet-ls-long-block-priming", "Chevrolet Performance", "LS3 / LS376 long block installation guide, sheets 3–4",
  "https://www.chevrolet.com/content/dam/chevrolet/na/us/english/index/performance/resources/installation-guides/crate-engines/03-pdf/LS3-LS376-480%20-LS476-525-Performance-Long-Block-Installation-Guide-1.pdf#page=4");

export const engineInstallationEvidence = {
  level: {
    ...scope, id: "replacement-engine-fill-and-prime", source: vw,
    relationship: "Confirm the installed engine and its oil-fill procedure. A full dipstick shows oil level in the reservoir. It cannot establish that oil has circulated through the galleries to the bearings. Before first start, use the priming method and verification specified for that assembly.",
    assumptions: ["Confirm the engine and lubrication system fitted", "Shipping fill and residual oil can vary"],
  },
  distributor: {
    ...scope, id: "distributor-drive-pump-priming",
    source: reference("chevrolet-ct-pump-shaft-prime", "Chevrolet Performance", "CT350 / CT400 technical manual, recommended break-in procedure",
      "https://www.chevrolet.com/content/dam/chevrolet/na/us/english/index/performance/resources/02-pdfs/02-15-2023/CT350-400-Tech-Manual-FINAL-2-13-23.pdf#page=10"),
    relationship: "On the covered CT350 and CT400 engines, the distributor opening gives the specified priming tool access to the oil-pump drive shaft. This lets the pump circulate oil before the engine fires. Confirm the tool and completion check in the matching engine manual.",
    assumptions: ["The installed oil pump must have the matching mechanical drive", "A Chevrolet badge alone does not establish this arrangement"],
  },
  external: {
    ...scope, id: "external-preluber-and-gallery-response", source: ls,
    relationship: "For the covered LS3 and LS376 long blocks, Chevrolet specifies an external preluber connected to an oil gallery. The procedure checks both delivery into the engine and a response on the engine oil-pressure gauge. Restore the gallery plug and verify the final oil level as specified.",
    assumptions: ["Confirm the exact long block and installation guide", "Pressure inside the priming tool alone does not establish delivery into the engine"],
  },
  crank: {
    ...scope, id: "start-inhibited-engine-oil-priming", source: vw,
    relationship: "Where the engine procedure specifies cranking with starting inhibited, follow its prescribed inhibit method, cranking intervals and starter cooling periods. This circulates oil before combustion loads the bearings. Crank only within the procedure and verify its completion criterion before enabling start.",
    assumptions: ["Use the applicable engine procedure", "Starter duty cycle and how starting is inhibited vary"],
  },
  verify: {
    ...scope, id: "prestart-priming-evidence", source: ls,
    relationship: "If the prescribed priming check has not produced the expected response, keep the engine off. Verify the oil level, the delivery path and the gauge or indicator at the specified engine port. Resolve the missing response before first start. Running pressure has its own test conditions.",
    assumptions: ["Establish whether the engine is stopped or running", "Compare findings with the specific priming method and gauge location"],
  },
  debris: {
    ...scope, id: "replacement-engine-oil-circuit-carryover",
    source: reference("gm-bearing-failure-engine-replacement", "General Motors", "22-NA-074, oil circuit after bearing failure",
      "https://static.nhtsa.gov/odi/tsbs/2024/MC-10250775-0001.pdf"),
    relationship: "Rod or main bearing debris can remain in an oil cooler and its lines and enter the replacement engine. Identify which oil-fed components will be carried over. GM bulletin 22-NA-074 calls for replacement of specified components on covered gasoline engines after qualifying bearing failures. Check applicability before choosing cleaning or replacement.",
    assumptions: ["Identify the original failure mode", "Account for components supplied with the replacement assembly"],
  },
  align: {
    ...scope, id: "engine-transmission-mating-alignment",
    source: reference("nissan-engine-transmission-mating", "Nissan", "P2A19, manual transmission installation, pp. 25–27",
      "https://static.nhtsa.gov/odi/tsbs/2022/MC-10226134-0001.pdf#page=27"),
    relationship: "If a gap remains at the bellhousing, stop and check alignment and engagement at the engine-to-transmission interface. The mating faces must seat flush before tightening the fasteners. Pulling the assemblies together with the bolts can load misaligned parts. The cited manual-transmission procedure checks input-shaft alignment with the clutch disc.",
    assumptions: ["Identify transmission type", "Use its installation and seating checks"],
  },
} as const;
