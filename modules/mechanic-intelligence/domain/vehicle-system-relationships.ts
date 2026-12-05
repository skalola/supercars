import type { ComponentRelationship, FailureModeKnowledge, InspectionRule, MechanicalComponentKnowledge, MechanicalSystemKnowledge } from "./contracts";
import { VEHICLE_SYSTEM_KNOWLEDGE } from "./vehicle-system-knowledge";

// Original summaries of general system behavior. Configuration-specific values
// belong in reviewed vehicle evidence and service information.
const components = {
  "engine-combustion": ["cylinder", "Cylinder and sealing surfaces", "Contain compression so the mixture can burn effectively.", "A cylinder may lose sealing."],
  "fuel-delivery": ["injector", "Fuel injector", "Meter fuel into the engine.", "Fuel delivery may be restricted or uneven."],
  "air-and-boost": ["charge-air-path", "Charge-air path", "Carry compressed air from the compressor to the intake.", "Air may escape between the compressor and the intake."],
  cooling: ["radiator", "Radiator", "Transfer engine coolant heat to the surrounding air.", "Heat transfer may fall when airflow or coolant flow is restricted."],
  lubrication: ["oil-pump", "Oil pump", "Circulate oil through the engine’s lubrication passages.", "Oil delivery may be reduced."],
  "starting-charging": ["12v-battery", "12-volt battery", "Supply electrical power before the charging system is active.", "The battery may have low available capacity."],
  "electrical-electronics": ["control-supply", "Module power and ground", "Provide a stable electrical supply for the control module.", "A poor supply or ground may interrupt communication."],
  transmission: ["torque-coupling", "Torque coupling", "Transfer engine or motor torque into the transmission according to its design.", "Torque transfer may slip or engage late."],
  driveline: ["drive-axle", "Drive axle", "Transfer torque to a driven wheel.", "A joint may develop excess play or make noise under load."],
  brakes: ["friction-brake", "Wheel friction brake", "Apply friction to slow a wheel.", "Wear or irregular contact may cause noise or pulsation."],
  "steering-suspension": ["damper", "Suspension damper", "Control spring and wheel motion.", "Reduced damping may let motion persist after a bump."],
  "wheels-tires": ["tire", "Tire", "Maintain contact with the road and transmit forces.", "A tire may lose pressure or develop uneven wear."],
  "exhaust-emissions": ["oxygen-sensor", "Oxygen sensor", "Report oxygen conditions in the exhaust.", "A signal fault may reflect wiring, exhaust conditions, or the sensor."],
  hvac: ["hvac-blower", "Cabin blower", "Move air through the HVAC system.", "Weak airflow may come from an obstruction or an air-moving fault."],
  "body-interior": ["door-controls", "Door controls and body openings", "Use mechanical latches and, where fitted, electrical controls to secure and release the door.", "A door may stay shut because the unlock command fails or the latch or linkage binds."],
  diesel: ["diesel-aftertreatment", "Diesel aftertreatment", "Control exhaust particulates and nitrogen oxides using the equipment fitted to the vehicle.", "An aftertreatment warning may reflect soot loading, a dosing fault, or an invalid sensor reading."],
  "high-voltage": ["traction-battery", "Traction battery", "Store electrical energy for propulsion.", "A charge interruption may originate in the vehicle or at the charger."],
} as const;

const interactions: readonly [keyof typeof components, keyof typeof components, string][] = [
  ["fuel-delivery", "engine-combustion", "Fuel metering and cylinder sealing both affect combustion quality."],
  ["air-and-boost", "engine-combustion", "Delivered intake air affects the amount of air available for combustion."],
  ["lubrication", "engine-combustion", "Circulating oil protects moving engine surfaces and carries away some heat."],
  ["cooling", "engine-combustion", "The cooling circuit carries heat away from combustion-heated engine parts."],
  ["exhaust-emissions", "fuel-delivery", "The controller can use exhaust oxygen readings to adjust fuel delivery."],
  ["starting-charging", "electrical-electronics", "Unstable supply voltage can create faults in several modules at once."],
  ["body-interior", "electrical-electronics", "Networked door controls depend on valid commands and electrical supply."],
  ["transmission", "driveline", "Transmission output reaches the driven wheels through the driveline."],
  ["steering-suspension", "wheels-tires", "Wheel motion and tire condition both affect handling and ride."],
  ["brakes", "wheels-tires", "The tires transmit braking force to the road."],
  ["high-voltage", "brakes", "Regenerative and friction braking can both contribute to slowing an electrified vehicle."],
];

const systems = new Map(VEHICLE_SYSTEM_KNOWLEDGE.map((system) => [system.id, system]));

export function getSystemDiagnosticKnowledge(systemId: string) {
  const guide = systems.get(systemId);
  if (!guide || !Object.hasOwn(components, systemId)) return undefined;
  const [slug, name, purpose, failure] = components[systemId as keyof typeof components];
  const evidenceIds = [guide.source.href];
  const system: MechanicalSystemKnowledge = { id: guide.id, slug: guide.id, name: guide.label, function: guide.principle, evidenceIds };
  const component: MechanicalComponentKnowledge = { id: slug, systemId, slug, name, purpose, specifications: [], evidenceIds };
  const failureMode: FailureModeKnowledge = {
    id: `${slug}:possible-fault`, componentId: slug, name: `${name} inspection`, description: failure,
    symptomCodes: [guide.id], applicableConfigurationRules: [], evidenceIds,
  };
  const inspection: InspectionRule = { id: `${slug}:initial-check`, componentId: slug, name: guide.title,
    steps: [guide.nextCheck], safetyNotes: [], applicabilityRules: [], evidenceIds };
  const relationships: ComponentRelationship[] = interactions.filter(([from]) => from === systemId)
    .map(([from, to, reason]) => ({ kind: "INTERACTS_WITH", sourceComponentId: components[from][0], targetComponentId: components[to][0], reason,
      condition: null, evidenceIds: [...new Set([guide.source.href, systems.get(to)!.source.href])] }));
  return { system, component, failureMode, inspection, relationships };
}
