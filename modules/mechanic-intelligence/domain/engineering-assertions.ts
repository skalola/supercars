import { masterCylinderLeakEvidence } from "./brake-sources";
import { pistonOilDeliveryEvidence } from "./piston-oil-delivery-evidence";
import { fastenerReuseEvidence } from "./engine-fastener-reuse-evidence";
import { blockDeckEvidence } from "./block-deck-evidence";
import { blockTeardownEvidence } from "./block-teardown-evidence";
import { engineInstallationEvidence } from "./engine-installation-evidence";
import { headRemovalEvidence } from "./head-removal-evidence";
import { camAccessoryEvidence } from "./cam-accessory-evidence";
import { blockPlugEvidence } from "./block-plug-replacement-evidence";
import { galleryPlugEvidence } from "./gallery-plug-evidence";
import { threadIntegrityEvidence } from "./thread-integrity-evidence";
import { variableLiftEvidence } from "./variable-lift-evidence";
import { headJointEvidence } from "./head-joint-evidence";
import { camSupportEvidence } from "./cam-support-evidence";
import { camDriveEvidence } from "./cam-drive-evidence";
import { valveSeatEvidence } from "./valve-seat-evidence";
import { cylinderHeadInspectionEvidence } from "./cylinder-head-inspection-evidence";
import { valveStemSealEvidence } from "./valve-stem-seal-evidence";
import { valveRetentionEvidence } from "./valve-retention-evidence";
import { valveMotionEvidence } from "./valve-motion-evidence";
import { condenserAirEvidence } from "./hvac-sources";
import { wheelGeometryEvidence } from "./wheel-geometry-evidence";
import { cylinderSealingEvidence } from "./cylinder-sealing-evidence";
import { mechanicalMeasurements, reference, transmissionServiceEvidence } from "./mechanical-measurement-evidence";
import { automotiveCompetencyCoverage, getAutomotiveCompetency } from "./automotive-competencies";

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

const chronoRepository = "https://github.com/projectchrono/chrono/blob/9.0.0";
const chronoSource = {
  id: "project-chrono", publisher: "Project Chrono Development Team", revision: "9.0.0",
  license: "BSD-3-Clause", licenseUrl: `${chronoRepository}/LICENSE`, use: "INTERNAL_REVIEW",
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

const canReference = {
  id: "cia-classical-can",
  publisher: "CAN in Automation",
  revision: "Web reference consulted 2026-12-03",
  url: "https://www.can-cia.org/can-knowledge/can-cc",
  rightsBasis: "Public reference link and original summary",
  use: "INTERNAL_REVIEW",
} as const;

type OfflineReference = Readonly<{
  id: string;
  publisher: string;
  revision: string;
  url: string;
  rightsBasis: string;
  use: "INTERNAL_REVIEW";
}>;

const engineHandbook = {
  id: "doe-mechanical-science-handbook",
  publisher: "U.S. Department of Energy",
  revision: "DOE-HDBK-1018/1-93, volume 1, module 1",
  url: "https://www.energy.gov/sites/default/files/2026-04/DOE-HDBK-1018-93_VOL1.pdf#page=42",
  rightsBasis: "Public reference link and original summary",
  use: "INTERNAL_REVIEW",
} as const satisfies OfflineReference;

const transaxleReference = {
  id: "infiniti-cvt-assembly-reference",
  publisher: "INFINITI",
  revision: "ITB24-001A, March 22, 2024",
  url: "https://static.nhtsa.gov/odi/tsbs/2024/MC-10252804-0001.pdf#page=47",
  rightsBasis: "Public reference link and original summary",
  use: "INTERNAL_REVIEW",
} as const satisfies OfflineReference;

const jointReference = {
  id: "dana-driveline-angle-reference",
  publisher: "Dana Incorporated",
  revision: "Web reference consulted 2026-12-03",
  url: "https://spicerparts.com/en-emea/calculators/torsional-analysis-calculator",
  rightsBasis: "Public reference link and original summary",
  use: "INTERNAL_REVIEW",
} as const satisfies OfflineReference;

const climateReference = {
  id: "gm-hvac-airflow-reference",
  publisher: "General Motors",
  revision: "PIT5660A, October 22, 2019",
  url: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10167452-9999.pdf#page=1",
  rightsBasis: "Public reference link and original summary",
  use: "INTERNAL_REVIEW",
} as const satisfies OfflineReference;

type Quantity = Readonly<{ id: string; unit: string }>;

type Assertion = Readonly<{
  id: string;
  competencyIds: readonly string[];
  relationship: string;
  assumptions: readonly string[];
}> & (
  | { inputs: readonly Quantity[]; output: Quantity; sourcePath: string; modelSource?: "CHRONO" }
  | { source: typeof gasolineReference | typeof readinessReference; lookupPhrases: readonly string[] }
  | { source: OfflineReference | typeof gasolineReference; sourceApplicability?: "SCOPED_SOURCE_EXAMPLE" }
);

// Original summaries of bounded engineering models. They supply neither vehicle
// specifications nor review approval for diagnostic, commercial or training use.
const assertions: readonly Assertion[] = [
  ...Object.values(mechanicalMeasurements),
  ...Object.values(cylinderSealingEvidence),
  ...Object.values(wheelGeometryEvidence),
  condenserAirEvidence,
  masterCylinderLeakEvidence,
  ...Object.values(valveMotionEvidence),
  ...Object.values(variableLiftEvidence),
  ...Object.values(pistonOilDeliveryEvidence),
  ...Object.values(fastenerReuseEvidence),
  ...Object.values(blockDeckEvidence),
  ...Object.values(blockTeardownEvidence),
  ...Object.values(engineInstallationEvidence),
  ...Object.values(headRemovalEvidence),
  ...Object.values(camAccessoryEvidence),
  ...Object.values(blockPlugEvidence),
  ...Object.values(galleryPlugEvidence),
  ...Object.values(threadIntegrityEvidence),
  ...Object.values(valveRetentionEvidence),
  ...Object.values(valveStemSealEvidence),
  ...Object.values(cylinderHeadInspectionEvidence),
  ...Object.values(valveSeatEvidence),
  ...Object.values(camDriveEvidence),
  ...Object.values(camSupportEvidence),
  ...Object.values(headJointEvidence),
  ...Object.values(transmissionServiceEvidence),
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
    id: "two-port-fluid-mass-balance",
    competencyIds: ["oil-circulation", "automatic-installed-service"],
    inputs: [{ id: "signed-inlet-mass-flow-rate", unit: "kg/s" }],
    output: { id: "signed-outlet-mass-flow-rate", unit: "kg/s" },
    relationship: "For a passage with no leaks, branches, or stored mass changes, the signed mass flows into its two ports add to zero.",
    assumptions: ["A single two-port control volume", "Positive flow is into the passage at either port", "Mass balance supplies no pressure or fluid-capacity specification"],
    sourcePath: "Fluid/Pipes.mo#L38-L45",
  },
  {
    id: "pinion-rotation-and-rack-travel",
    competencyIds: ["steering-force-path"],
    inputs: [{ id: "pinion-angle-change", unit: "rad" }, { id: "pinion-pitch-radius", unit: "m" }],
    output: { id: "rack-travel", unit: "m" },
    relationship: "Ideal rack displacement is pinion rotation in radians multiplied by the pinion pitch radius.",
    assumptions: ["Fixed pitch radius", "No compliance or backlash in the modeled mesh", "Rack displacement alone supplies no road-wheel angle"],
    sourcePath: "wheeled_vehicle/steering/ChRackPinion.cpp#L91-L97", modelSource: "CHRONO",
  },
  {
    id: "static-toe-and-camber-orientation",
    competencyIds: ["alignment-geometry"],
    inputs: [{ id: "toe-angle", unit: "rad" }, { id: "camber-angle", unit: "rad" }],
    output: { id: "spindle-orientation-relative-to-chassis", unit: "1" },
    relationship: "The strut template orients the spindle relative to the chassis using distinct toe and camber rotations.",
    assumptions: ["Initial geometry of the modeled strut suspension", "Angles follow the model's vehicle-side sign convention", "No alignment targets or dynamic behavior are implied"],
    sourcePath: "wheeled_vehicle/suspension/ChMacPhersonStrut.cpp#L117-L122", modelSource: "CHRONO",
  },
  {
    id: "tire-longitudinal-slip",
    competencyIds: ["wheel-tire-uniformity", "braking-and-stability-feedback"],
    inputs: [{ id: "longitudinal-hub-speed", unit: "m/s" }, { id: "wheel-angular-speed", unit: "rad/s" },
      { id: "rolling-radius", unit: "m" }],
    output: { id: "longitudinal-slip-ratio", unit: "1" },
    relationship: "The model divides the difference between wheel circumferential speed and hub longitudinal speed by the magnitude of hub longitudinal speed.",
    assumptions: ["Forward travel above the model's low-speed cutoff", "Wheel and hub values use a consistent tire coordinate frame", "Effective rolling radius is model-dependent"],
    sourcePath: "wheeled_vehicle/ChTire.cpp#L57-L77", modelSource: "CHRONO",
  },
  {
    id: "fixed-front-rear-torque-split",
    competencyIds: ["multi-axle-torque", "axle-load-and-backlash"],
    inputs: [{ id: "input-driveshaft-torque", unit: "N.m" }, { id: "front-torque-fraction", unit: "1" }],
    output: { id: "front-axle-torque", unit: "N.m" },
    relationship: "A simplified four-wheel-drive model allocates a fixed fraction of input torque to the front axle and the remainder to the rear axle.",
    assumptions: ["Fixed split from zero to one", "Ideal modeled allocation before the left-right differential split", "No real vehicle's torque strategy or gear clearance is implied"],
    sourcePath: "wheeled_vehicle/driveline/ChSimpleDriveline.cpp#L86-L103", modelSource: "CHRONO",
  },
  {
    id: "speed-band-shift-selection",
    competencyIds: ["automatic-controls", "automatic-shift-behavior"],
    inputs: [{ id: "motor-shaft-speed", unit: "rad/s" }, { id: "current-gear-index", unit: "1" },
      { id: "current-gear-speed-band", unit: "rad/s" }],
    output: { id: "selected-gear-index", unit: "1" },
    relationship: "The simple automatic controller compares shaft speed with the current gear's upshift and downshift thresholds to select a neighboring available gear.",
    assumptions: ["Automatic mode in a forward gear", "Thresholds are supplied by the model", "Adaptive control and manufacturer calibration are outside this abstraction"],
    sourcePath: "powertrain/ChAutomaticTransmissionSimpleMap.cpp#L37-L49", modelSource: "CHRONO",
  },
  {
    id: "hydraulic-piston-pressure-force",
    competencyIds: ["brake-pedal-pressure"],
    inputs: [{ id: "piston-pressure-difference", unit: "Pa" }, { id: "effective-piston-area", unit: "m2" }],
    output: { id: "hydraulic-piston-force", unit: "N" },
    relationship: "An ideal piston transmits the pressure difference across it as force proportional to its effective area.",
    assumptions: ["Uniform pressure on each side", "Single constant effective area", "Seal friction, return springs, pedal leverage, and assist are outside the piston relationship"],
    sourcePath: "Fluid/Machines.mo#L21-L29",
  },
  {
    id: "stationary-friction-brake-holding-limit",
    competencyIds: ["stationary-brake-hold"],
    inputs: [{ id: "normal-force", unit: "N" }, { id: "zero-speed-reference-friction-coefficient", unit: "1" },
      { id: "static-friction-peak-factor", unit: "1" }, { id: "effective-geometry-factor", unit: "m" }],
    output: { id: "maximum-static-holding-torque", unit: "N.m" },
    relationship: "A stationary friction brake supports opposing torque up to a limit set by clamp force, friction geometry, and the modeled peak static friction.",
    assumptions: ["Friction contact is stationary and engaged", "Normal force and friction geometry are known", "The model supplies no vehicle holding capacity or parking-brake adjustment"],
    sourcePath: "Mechanics/Rotational/Components/Brake.mo#L160-L178",
  },
  {
    id: "rotation-generated-electromotive-force",
    competencyIds: ["charging-and-energy-management"],
    inputs: [{ id: "shaft-speed-relative-to-housing", unit: "rad/s" },
      { id: "electromechanical-voltage-constant", unit: "V.s/rad" }],
    output: { id: "generated-electromotive-force", unit: "V" },
    relationship: "With fixed coupling, a modeled rotating electrical machine generates electromotive force proportional to shaft speed relative to its housing.",
    assumptions: ["Constant effective electromechanical coupling", "Conversion element only", "Regulation, rectification, load, and battery charging targets require a separate model"],
    sourcePath: "Electrical/Analog/Basic/RotationalEMF.mo#L36-L43",
  },
  {
    id: "commanded-lighting-switch-path",
    competencyIds: ["visibility-circuit-control"],
    inputs: [{ id: "close-command", unit: "1" }],
    output: { id: "switch-closed-state", unit: "1" },
    relationship: "In an ideal normally-open lighting feed, a true close command connects the switch path. Lamp operation still depends on circuit supply, return, and the load.",
    assumptions: ["Boolean command and ideal functioning normally-open switch", "Single switched path", "No PWM duty cycle, wiring topology, or fail-safe behavior is implied"],
    sourcePath: "Electrical/Analog/Ideal/IdealClosingSwitch.mo#L1-L15",
  },
  {
    id: "capacitor-current-and-voltage-transition",
    competencyIds: ["cabin-electrical-functions"],
    inputs: [{ id: "net-capacitor-current", unit: "A" }, { id: "capacitance", unit: "F" }],
    output: { id: "capacitor-voltage-change-rate", unit: "V/s" },
    relationship: "The voltage across an ideal capacitor changes at a rate equal to the signed current entering its positive terminal divided by capacitance.",
    assumptions: ["Ideal capacitor of fixed positive capacitance in an accessory circuit", "Current is signed at the capacitor terminals", "This relation supplies no vehicle-specific discharge time and no restraint-system handling guidance"],
    sourcePath: "Electrical/Analog/Basic/Capacitor.mo#L1-L18",
  },
  {
    id: "classical-can-frame-arbitration",
    competencyIds: ["vehicle-module-networks"],
    relationship: "When classical CAN data frames of the same format start together, arbitration gives bus access to the frame with the lower distinct identifier.",
    assumptions: ["Classical CAN frames of the same base or extended format", "Distinct identifiers and functioning arbitration", "Identifier priority alone does not establish the network topology or a failed module"],
    source: canReference,
  },
  {
    id: "closed-valves-and-cylinder-compression",
    competencyIds: ["engine-mechanical-condition"],
    relationship: "After the intake valve closes on a four-stroke engine, the rising piston compresses the trapped charge while the valves remain closed.",
    assumptions: ["Compression portion of a conventional four-stroke cycle after intake-valve closure", "Cylinder retains its charge through the piston-ring and valve sealing interfaces",
      "This relationship gives no cranking-pressure specification or diagnosis"],
    source: engineHandbook,
  },
  {
    id: "four-stroke-cam-and-crank-speed",
    competencyIds: ["head-valve-motion"],
    relationship: "A synchronized camshaft completes one revolution per two crankshaft revolutions in a conventional cam-driven four-stroke engine.",
    assumptions: ["Cam-actuated valves with the drive synchronized to the crankshaft", "The speed ratio gives no valve-event angles, phasing strategy, or service alignment marks"],
    source: engineHandbook,
  },
  {
    id: "battery-supplies-starting-energy",
    competencyIds: ["engine-support-systems"],
    relationship: "In a conventional electric starting system, the battery supplies electrical energy that the starter converts to crankshaft motion.",
    assumptions: ["Conventional battery and starter architecture", "Starting demand depends on the electrical circuit and mechanical load",
      "Hybrid starting architectures and diagnostic thresholds require separate evidence"],
    source: gasolineReference,
  },
  {
    id: "transaxle-mating-interface-alignment",
    competencyIds: ["automatic-unit-handling"],
    relationship: "In the cited CVT assembly, locating dowels establish alignment at the engine-to-transaxle interface. Missing dowels can leave the units misaligned.",
    assumptions: ["Manufacturer example for the 2017–2020 INFINITI QX60 (L50) CVT covered in the bulletin",
      "Use current manufacturer service information for any procedure or other application"],
    source: transaxleReference, sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
  },
  {
    id: "driveline-joint-angle-and-ride-height",
    competencyIds: ["shaft-joint-articulation"],
    relationship: "A universal joint articulates between shaft axes. Suspension ride-height changes can alter that operating angle when they change the relative shaft geometry.",
    assumptions: ["Cardan-joint driveline with an articulated shaft", "The suspension movement changes the orientation of the connected shafts",
      "No maximum angle, speed, or vibration diagnosis is implied"],
    source: jointReference,
  },
  {
    id: "hvac-mode-door-and-outlet-selection",
    competencyIds: ["cabin-air-distribution"],
    relationship: "In the cited HVAC system, the mode door controls which outlets receive blower air. The selected outlet and actual outlet can differ when the door fails to reach its commanded position.",
    assumptions: ["Manufacturer example for the North American 2019 Chevrolet Silverado 1500 and GMC Sierra 1500 identified in the bulletin",
      "Outlet mismatch alone does not identify which part or control is responsible"],
    source: climateReference, sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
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
    id: "throttle-feedback-and-mechanical-angle",
    competencyIds: ["engine-control-feedback", "driveability-observations"],
    relationship: "At wide-open throttle in the Toyota investigation figure, the plate is at 90° absolute, Techstream displays 65.0% position, and VTA1 measures 81.5% of its 5 V reference. These describe the same operating point on three different scales.",
    assumptions: ["Values apply to the throttle and channels plotted in figure 6.4.2.3-2",
      "The plotted closed stop is 6° absolute, so the mechanical travel from closed to wide open is 84°",
      "Comparing another tool or vehicle requires its channel definition, reference and calibration"],
    sourceApplicability: "SCOPED_SOURCE_EXAMPLE",
    source: reference("nesc-toyota-throttle-position-scales", "NASA Engineering and Safety Center",
      "NESC TI-10-00618, version 1.0, figure 6.4.2.3-2, page 60",
      "https://static.nhtsa.gov/odi/inv/2014/INRD-DP14003-60186P.pdf#page=60"),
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
  if ("source" in assertion) {
    if ("sourceApplicability" in assertion) {
      const { sourceApplicability, ...details } = assertion;
      return { ...details, applicability: sourceApplicability ?? "GENERAL_SYSTEM_BEHAVIOR" as const };
    }
    return { ...assertion, applicability: "GENERAL_SYSTEM_BEHAVIOR" as const };
  }
  const { sourcePath, modelSource, ...details } = assertion;
  return {
    ...details,
    applicability: "GENERAL_ENGINEERING_MODEL" as const,
    source: modelSource === "CHRONO" ? { ...chronoSource, url: `${chronoRepository}/src/chrono_vehicle/${sourcePath}` }
      : { ...source, url: `${repository}/blob/${revision}/Modelica/${sourcePath}` },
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

export function getEngineeringEvidenceForReview(competencyId: string, offset = 0) {
  if (!Number.isSafeInteger(offset) || offset < 0) throw new Error("Expected a nonnegative integer evidence offset.");
  const competency = getAutomotiveCompetency(competencyId);
  if (!competency) return undefined;
  const candidates = indexedAssertions.get(competency.id) ?? [];
  const end = offset + 12;
  return {
    competency,
    total: candidates.length,
    nextOffset: end < candidates.length ? end : null,
    assertions: candidates.slice(offset, end).map((assertion) => ({ ...assertion, reviewStatus: "PENDING_INDEPENDENT_REVIEW" })),
  };
}

export function listEngineeringEvidenceForReview(competencyId: string) {
  let page = getEngineeringEvidenceForReview(competencyId);
  const assertions = [];
  while (page) {
    assertions.push(...page.assertions);
    if (page.nextOffset === null) break;
    page = getEngineeringEvidenceForReview(competencyId, page.nextOffset);
  }
  return assertions;
}

export function engineeringEvidenceCoverage() {
  const catalog = automotiveCompetencyCoverage();
  return {
    competencyVersion: catalog.version,
    assertions: byId.size,
    sources: new Set(reviewAssertions.map(({ source }) => source.id)).size,
    domains: catalog.domains.map(({ code, phase, concepts }) => {
      const coverage = concepts.map(({ id }) => {
        const candidates = indexedAssertions.get(id) ?? [];
        return { id, candidates: candidates.length, providerReviewCandidates: candidates.filter((entry) => "lookupPhrases" in entry).length };
      });
      return { code, phase, coverage, conceptsWithoutCandidates: coverage.filter(({ candidates }) => candidates === 0).length };
    }),
  };
}
