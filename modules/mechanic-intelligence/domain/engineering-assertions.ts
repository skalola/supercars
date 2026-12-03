import { getAutomotiveCompetency } from "./automotive-competencies";

const repository = "https://github.com/modelica/ModelicaStandardLibrary";
const revision = "v4.1.0";

const source = {
  id: "modelica-standard-library",
  publisher: "Modelica Association",
  revision,
  license: "BSD-3-Clause",
  licenseUrl: `${repository}/blob/${revision}/LICENSE`,
  use: "INTERNAL_REVIEW",
} as const;

const gasolineReference = {
  id: "doe-afdc-gasoline-vehicles", publisher: "U.S. Department of Energy",
  revision: "Web reference consulted 2026-12-03", url: "https://afdc.energy.gov/vehicles/how-do-gasoline-cars-work",
  rightsUrl: "https://www.energy.gov/web-policies", use: "INTERNAL_REVIEW",
} as const;

const readinessReference = {
  id: "epa-obd-inspection-guidance", publisher: "U.S. Environmental Protection Agency",
  revision: "EPA420-R-01-015, June 2001", url: "https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P1002KRN.TXT",
  rightsUrl: "https://www.epa.gov/system/files/documents/2023-02/posting_copyrighted_works_on_epa_website_policy.pdf", use: "INTERNAL_REVIEW",
} as const;

type Quantity = Readonly<{ id: string; unit: string }>;

type Assertion = Readonly<{
  id: string;
  competencyIds: readonly string[];
  relationship: string;
  assumptions: readonly string[];
}> & (
  | { inputs: readonly Quantity[]; output: Quantity; sourcePath: string }
  | { source: typeof gasolineReference | typeof readinessReference; lookupPhrases: readonly string[] }
);

// Original summaries of bounded engineering models. They supply neither vehicle
// specifications nor review approval for diagnostic, commercial or training use.
const assertions: readonly Assertion[] = [
  {
    id: "net-torque-and-inertia",
    competencyIds: ["rotating-assembly-geometry", "automatic-shift-behavior"],
    inputs: [{ id: "net-torque", unit: "N.m" }, { id: "moment-of-inertia", unit: "kg.m2" }],
    output: { id: "angular-acceleration", unit: "rad/s2" },
    relationship: "For a rigid rotor, angular acceleration equals net torque divided by the moment of inertia.",
    assumptions: ["Fixed axis with positive, constant inertia", "Net torque includes all modeled drive and resisting torques"],
    sourcePath: "Mechanics/Rotational/Components/Inertia.mo",
  },
  {
    id: "ideal-gear-speed-ratio",
    competencyIds: ["automatic-internal-reactions", "manual-gear-selection", "manual-transaxle"],
    inputs: [{ id: "input-angular-speed", unit: "rad/s" }, { id: "input-to-output-ratio", unit: "1" }],
    output: { id: "output-angular-speed", unit: "rad/s" },
    relationship: "Output speed in this model is input speed divided by the signed gear ratio.",
    assumptions: ["Fixed nonzero ratio", "Speeds measured relative to the same support", "Ideal gear mesh without slip or backlash"],
    sourcePath: "Mechanics/Rotational/Components/IdealGear.mo",
  },
  {
    id: "sliding-clutch-friction",
    competencyIds: ["clutch-torque-transfer", "transmission-fluid-power", "automatic-internal-reactions"],
    inputs: [{ id: "normal-force", unit: "N" }, { id: "sliding-friction-coefficient", unit: "1" }, { id: "effective-geometry-factor", unit: "m" }],
    output: { id: "transmitted-torque-magnitude", unit: "N.m" },
    relationship: "During slip, the model multiplies clamp force, sliding friction coefficient, and a geometry factor to get torque magnitude.",
    assumptions: ["Sliding friction regime", "Known friction coefficient at the relative speed", "Fixed effective friction geometry"],
    sourcePath: "Mechanics/Rotational/Components/Clutch.mo",
  },
  {
    id: "linear-spring-and-damper-force",
    competencyIds: ["suspension-wheel-motion"],
    inputs: [{ id: "spring-displacement", unit: "m" }, { id: "relative-velocity", unit: "m/s" },
      { id: "spring-rate", unit: "N/m" }, { id: "damping-coefficient", unit: "N.s/m" }],
    output: { id: "element-force", unit: "N" },
    relationship: "A parallel linear spring and damper add a displacement-dependent force to a velocity-dependent force.",
    assumptions: ["Spring displacement is relative to the unloaded length", "Constant spring rate and damping coefficient", "Single translation axis"],
    sourcePath: "Mechanics/Translational/Components/SpringDamper.mo",
  },
  {
    id: "sliding-brake-friction",
    competencyIds: ["disc-friction-and-runout", "drum-friction-geometry"],
    inputs: [{ id: "normal-force", unit: "N" }, { id: "sliding-friction-coefficient", unit: "1" }, { id: "effective-geometry-factor", unit: "m" }],
    output: { id: "braking-torque-magnitude", unit: "N.m" },
    relationship: "The sliding brake model relates torque magnitude to contact force, friction coefficient, and friction geometry.",
    assumptions: ["Sliding friction regime", "Known friction coefficient at the relative speed", "Fixed effective friction geometry"],
    sourcePath: "Mechanics/Rotational/Components/Brake.mo",
  },
  {
    id: "resistive-loaded-voltage-drop",
    competencyIds: ["loaded-circuit-behavior", "battery-starting-load"],
    inputs: [{ id: "branch-current", unit: "A" }, { id: "effective-resistance", unit: "Ohm" }],
    output: { id: "branch-voltage-drop", unit: "V" },
    relationship: "Voltage drop over an ohmic path is branch current multiplied by effective resistance at the operating temperature.",
    assumptions: ["Ohmic path represented as one element", "Current and resistance refer to the same operating state"],
    sourcePath: "Electrical/Analog/Basic/Resistor.mo",
  },
  {
    id: "conductance-and-heat-flow",
    competencyIds: ["engine-heat-rejection", "refrigeration-heat-transfer"],
    inputs: [{ id: "temperature-difference", unit: "K" }, { id: "thermal-conductance", unit: "W/K" }],
    output: { id: "heat-flow-rate", unit: "W" },
    relationship: "A lumped thermal conductor transfers heat at a rate proportional to the temperature difference across it.",
    assumptions: ["Constant thermal conductance", "No heat storage in the conductor", "Single modeled path between two temperature nodes"],
    sourcePath: "Thermal/HeatTransfer/Components/ThermalConductor.mo",
  },
  {
    id: "heat-storage-and-temperature-rise",
    competencyIds: ["engine-heat-rejection", "cabin-thermal-performance"],
    inputs: [{ id: "net-heat-flow-rate", unit: "W" }, { id: "thermal-capacity", unit: "J/K" }],
    output: { id: "temperature-change-rate", unit: "K/s" },
    relationship: "In a lumped body, the rate of temperature change is net heat flow into the body divided by its heat capacity.",
    assumptions: ["Uniform body temperature", "Positive and constant heat capacity", "No phase change"],
    sourcePath: "Thermal/HeatTransfer/Components/HeatCapacitor.mo",
  },
  {
    id: "spark-initiates-combustion", competencyIds: ["driveability-observations", "spark-energy-and-timing"],
    relationship: "In spark ignition, a commanded spark starts combustion of the air and fuel charge.",
    assumptions: ["Spark-ignition engine", "Relevant while the engine is cranking or running"],
    lookupPhrases: ["spark timing", "ignition timing", "spark plug"], source: gasolineReference,
  },
  {
    id: "injection-location-and-mixture", competencyIds: ["mixture-and-gas-exchange"],
    relationship: "Gasoline injection can deliver fuel into the air intake or directly into the combustion chamber, depending on system architecture.",
    assumptions: ["Gasoline injection system", "Installed injection architecture needs confirmation before selecting a check"],
    lookupPhrases: ["fuel injection", "direct injection", "port injection"], source: gasolineReference,
  },
  {
    id: "catalyst-exhaust-treatment", competencyIds: ["emissions-reaction-and-containment"],
    relationship: "A three-way catalyst treats engine exhaust downstream of combustion.",
    assumptions: ["Vehicle uses a three-way catalyst", "This component role supplies no conversion threshold"],
    lookupPhrases: ["three way catalyst", "catalytic converter"], source: gasolineReference,
  },
  {
    id: "engine-control-command-roles", competencyIds: ["engine-control-feedback"],
    relationship: "The engine controller coordinates fuel mixture, spark timing and emissions functions while monitoring system operation.",
    assumptions: ["Electronically controlled spark-ignition engine", "Manufacturer data is required to interpret specific signals or commands"],
    lookupPhrases: ["engine controller", "spark timing", "ignition timing", "fuel mixture"], source: gasolineReference,
  },
  {
    id: "obd-monitor-completion", competencyIds: ["engine-control-feedback", "driveability-observations"],
    relationship: "Readiness describes whether a supported onboard emissions monitor has completed. Diagnostic trouble codes report detected conditions separately.",
    assumptions: ["OBD II vehicle with a supported monitor", "Vehicle-specific enable criteria require applicable service information"],
    lookupPhrases: ["readiness monitor", "monitor readiness", "monitor not ready", "incomplete monitor"], source: readinessReference,
  },
];

const reviewAssertions = assertions.map((assertion) => {
  if ("source" in assertion) return { ...assertion, applicability: "GENERAL_SYSTEM_BEHAVIOR" as const };
  const { sourcePath, ...details } = assertion;
  return {
    ...details,
    applicability: "GENERAL_ENGINEERING_MODEL" as const,
    source: { ...source, url: `${repository}/blob/${revision}/Modelica/${sourcePath}` },
  };
});

export type EngineeringAssertion = (typeof reviewAssertions)[number];
const byId = new Map(reviewAssertions.map((assertion) => [assertion.id, assertion]));
const indexedAssertions = new Map<string, EngineeringAssertion[]>();
for (const assertion of reviewAssertions) {
  for (const id of assertion.competencyIds) {
    const linked = indexedAssertions.get(id);
    if (linked) linked.push(assertion);
    else indexedAssertions.set(id, [assertion]);
  }
}

export function getEngineeringAssertion(id: string) {
  return byId.get(id);
}

export function getEngineeringEvidenceForReview(competencyId: string) {
  const competency = getAutomotiveCompetency(competencyId);
  if (!competency) return undefined;
  const candidates = indexedAssertions.get(competency.id) ?? [];
  return {
    competency,
    total: candidates.length,
    assertions: candidates.slice(0, 12).map((assertion) => ({ ...assertion, reviewStatus: "PENDING_INDEPENDENT_REVIEW" })),
  };
}
