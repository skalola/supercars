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

type Quantity = Readonly<{ id: string; unit: string }>;

type Assertion = Readonly<{
  id: string;
  competencyIds: readonly string[];
  inputs: readonly Quantity[];
  output: Quantity;
  relationship: string;
  assumptions: readonly string[];
  sourcePath: string;
}>;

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
];

const indexedAssertions = new Map<string, Assertion[]>();
for (const assertion of assertions) {
  for (const id of assertion.competencyIds) {
    const linked = indexedAssertions.get(id);
    if (linked) linked.push(assertion);
    else indexedAssertions.set(id, [assertion]);
  }
}

export function getEngineeringEvidenceForReview(competencyId: string) {
  const competency = getAutomotiveCompetency(competencyId);
  if (!competency) return undefined;
  const candidates = indexedAssertions.get(competency.id) ?? [];
  return {
    competency,
    total: candidates.length,
    assertions: candidates.slice(0, 12).map(({ sourcePath, ...assertion }) => ({
      ...assertion,
      applicability: "GENERAL_ENGINEERING_MODEL",
      reviewStatus: "PENDING_INDEPENDENT_REVIEW",
      source: { ...source, url: `${repository}/blob/${revision}/Modelica/${sourcePath}` },
    })),
  };
}
