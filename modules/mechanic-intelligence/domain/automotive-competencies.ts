export const AUTOMOTIVE_COMPETENCY_VERSION = "1.0.0";

const automobileGuide = "https://ase.com/wp-content/uploads/ASE_Automobile_Study_Guide.pdf";
const source = (page: number) => `${automobileGuide}#page=${page}`;

// These are original engineering concepts. The section letter locates the
// corresponding specification category, whose wording remains at the source.
type Topic = readonly [id: string, label: string, section: string, ...systemIds: string[]];

const foundation = [
  { code: "A1", label: "Engine Repair", sourceUrl: source(5), topics: [
    ["engine-mechanical-condition", "Engine sealing, compression and mechanical noise", "A", "engine-combustion"],
    ["head-valve-motion", "Cylinder sealing surfaces, valve motion and cam timing", "B", "engine-combustion"],
    ["rotating-assembly-geometry", "Bore geometry, crankshaft support and bearing clearances", "C"],
    ["oil-circulation", "Engine oil flow, pressure and consumption", "D", "lubrication"],
    ["engine-heat-rejection", "Coolant circulation, pressure and heat rejection", "D", "cooling"],
    ["engine-support-systems", "Fuel, ignition, airflow and electrical support at the engine", "E",
      "fuel-delivery", "engine-combustion", "air-and-boost", "starting-charging", "exhaust-emissions"],
  ] },
  { code: "A2", label: "Automatic Transmission/Transaxle", sourceUrl: source(10), topics: [
    ["automatic-shift-behavior", "Gear engagement, shift quality and speed relationships", "A", "transmission"],
    ["transmission-fluid-power", "Hydraulic pressure, converter behavior and clutch apply", "A", "transmission"],
    ["automatic-controls", "Transmission command, feedback and adaptive control", "A", "transmission", "electrical-electronics"],
    ["automatic-installed-service", "Installed-unit fluid, cooling, sealing and linkage service", "B", "transmission"],
    ["automatic-unit-handling", "Transmission removal, installation and interface checks", "C"],
    ["automatic-internal-reactions", "Gearsets, holding elements and friction-pack inspection", "C"],
  ] },
  { code: "A3", label: "Manual Drive Train and Axles", sourceUrl: source(16), topics: [
    ["clutch-torque-transfer", "Clutch engagement, release and torque capacity", "A", "transmission"],
    ["manual-gear-selection", "Manual gear selection, synchronization and shaft support", "B", "transmission"],
    ["manual-transaxle", "Integrated manual gearbox and final drive", "C", "transmission", "driveline"],
    ["shaft-joint-articulation", "Driveshaft behavior and joint articulation", "D", "driveline"],
    ["axle-load-and-backlash", "Axle bearings, differential load and backlash", "E", "driveline"],
    ["multi-axle-torque", "Transfer cases, couplings and front-rear torque distribution", "F", "driveline"],
  ] },
  { code: "A4", label: "Suspension and Steering", sourceUrl: source(21), topics: [
    ["steering-force-path", "Steering linkage, assist and driver effort", "A", "steering-suspension"],
    ["suspension-wheel-motion", "Wheel travel, damping, springs and joint play", "B", "steering-suspension"],
    ["alignment-geometry", "Static alignment geometry and its effect on handling", "C", "steering-suspension", "wheels-tires"],
    ["wheel-tire-uniformity", "Tire wear, wheel balance and rotating uniformity", "D", "wheels-tires"],
  ] },
  { code: "A5", label: "Brakes", sourceUrl: source(27), topics: [
    ["brake-pedal-pressure", "Pedal input, hydraulic pressure and brake assist", "A", "brakes"],
    ["stationary-brake-hold", "Mechanical and electronic parking brake operation", "A", "brakes"],
    ["drum-friction-geometry", "Shoe travel, drum condition and adjustment", "B", "brakes"],
    ["disc-friction-and-runout", "Disc runout, pad clearance and caliper motion", "C", "brakes"],
    ["braking-and-stability-feedback", "Wheel-speed feedback and controlled brake intervention", "D", "brakes", "electrical-electronics"],
  ] },
  { code: "A6", label: "Electrical/Electronic Systems", sourceUrl: source(33), topics: [
    ["loaded-circuit-behavior", "Voltage drop, current paths, grounds and circuit protection", "A", "electrical-electronics"],
    ["vehicle-module-networks", "Module communication and network fault isolation", "A", "electrical-electronics"],
    ["battery-starting-load", "Battery condition, starter load and cranking control", "B", "starting-charging"],
    ["charging-and-energy-management", "Charging regulation and low-voltage energy management", "C", "starting-charging"],
    ["visibility-circuit-control", "Lighting, switching and visibility circuits", "D", "lighting"],
    ["cabin-electrical-functions", "Body controls, accessories and restraint interfaces", "E", "body-interior", "restraints", "electrical-electronics"],
  ] },
  { code: "A7", label: "Heating and Air Conditioning", sourceUrl: source(39), topics: [
    ["cabin-thermal-performance", "Cabin heating and cooling performance and airflow", "A", "hvac", "cooling"],
    ["refrigeration-heat-transfer", "Refrigerant heat transfer and component roles", "B", "hvac"],
    ["cabin-air-distribution", "Blower, vent routing and zone temperature controls", "C", "hvac", "electrical-electronics"],
  ] },
  { code: "A8", label: "Engine Performance", sourceUrl: source(44), topics: [
    ["driveability-observations", "Driveability patterns, operating conditions and mechanical baselines", "A", "engine-combustion"],
    ["spark-energy-and-timing", "Ignition energy, timing and combustion consistency", "B", "engine-combustion", "electrical-electronics"],
    ["mixture-and-gas-exchange", "Fuel metering, intake flow, boost and exhaust restriction", "C",
      "fuel-delivery", "air-and-boost", "exhaust-emissions"],
    ["emissions-reaction-and-containment", "Vapor containment, recirculation and exhaust conversion", "D", "exhaust-emissions"],
    ["engine-control-feedback", "Sensor plausibility, control loops and onboard monitoring", "E",
      "engine-combustion", "electrical-electronics", "exhaust-emissions"],
  ] },
] as const satisfies readonly { code: string; label: string; sourceUrl: string; topics: readonly Topic[] }[];

const planned = [
  { code: "A9", label: "Light Vehicle Diesel Engines", sourceUrl: source(50) },
  { code: "L1", label: "Advanced Engine Performance", sourceUrl: "https://ase.com/tests/l1/" },
  { code: "L2", label: "Electronic Diesel Engine Diagnosis", sourceUrl: "https://ase.com/tests/l2/", scope: "Medium- and heavy-duty diesel" },
  { code: "L3", label: "Hybrid/Electric Vehicles", sourceUrl: "https://ase.com/tests/l3/" },
  { code: "L4", label: "Advanced Driver Assistance Systems", sourceUrl: "https://ase.com/tests/l4/" },
  { code: "G1", label: "Maintenance and Light Repair", sourceUrl: "https://ase.com/tests/g1/" },
  { code: "P2", label: "Automobile Parts Specialist", sourceUrl: "https://ase.com/tests/p1-p2/", scope: "Future B2B parts specialization" },
] as const;

type AutomotiveCompetency = Readonly<{
  id: string;
  label: string;
  domain: (typeof foundation)[number]["code"];
  section: string;
  sourceUrl: string;
  systemIds: readonly string[];
}>;

const concepts: readonly AutomotiveCompetency[] = foundation.flatMap(({ code, sourceUrl, topics }) =>
  (topics as readonly Topic[]).map(([id, label, section, ...systemIds]) => ({
    id, label, domain: code, section, sourceUrl, systemIds,
  })));

const conceptById = new Map(concepts.map((concept) => [concept.id, concept]));

export function getAutomotiveCompetency(id: string) {
  return conceptById.get(id);
}

export function listAutomotiveCompetenciesForSystem(systemId: string) {
  return concepts.filter(({ systemIds }) => systemIds.includes(systemId));
}

export function automotiveCompetencyCoverage() {
  return {
    version: AUTOMOTIVE_COMPETENCY_VERSION,
    referenceUse: "TAXONOMY_ONLY",
    domains: [
      ...foundation.map(({ code, label, sourceUrl }) => ({
        code, label, sourceUrl, phase: "FOUNDATION",
        concepts: concepts.filter((concept) => concept.domain === code).map(({ id, label, section, systemIds }) => ({
          id, label, section, systemIds,
        })),
      })),
      ...planned.map((domain) => ({ ...domain, phase: "PLANNED", concepts: [] })),
    ],
  };
}
