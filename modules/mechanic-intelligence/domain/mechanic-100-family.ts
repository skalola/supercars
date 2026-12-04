import type { ChargingComparisonRequirement } from "./charging-session-evidence";
import type { Mechanic100System } from "./mechanic-100-plan";
import type { Mechanic100SourceId } from "./mechanic-100-sources";

export const MECHANIC_ARCHITECTURES = ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID", "BATTERY_ELECTRIC"] as const;
export type MechanicArchitecture = (typeof MECHANIC_ARCHITECTURES)[number];
export type MechanicTransmission = "STEPPED_TORQUE_CONVERTER" | "MANUAL_FRICTION_CLUTCH" | "OTHER";

export type DiagnosticReadingRequirement = { id: string; unit: string; maximumPossibleValue?: number };

export type DiagnosticMeasurementRequirement = {
  readings: readonly DiagnosticReadingRequirement[];
  prerequisiteMinimums?: readonly DiagnosticReadingRequirement[];
  conditions: readonly string[];
  comparison: "ANY_ABOVE_MAXIMUM" | "ALL_ABOVE_MAXIMUM" | "ALL_AT_OR_BELOW_MAXIMUM" | "ANY_BELOW_MINIMUM" | "ALL_AT_OR_ABOVE_MINIMUM"
    | "ANY_AT_OR_ABOVE_UPPER_THRESHOLD" | "ALL_BELOW_UPPER_THRESHOLD";
};

export type DiagnosticComponentComparisonRequirement = {
  conditions: readonly string[];
  outcome: "FOLLOWED_COMPONENT" | "REMAINED_ON_ORIGINAL_CYLINDER";
};

export type DiagnosticObservationDefinition = {
  id: string;
  kind: "SYMPTOM" | "TEST_RESULT";
  description: string;
  measurementRequirement?: DiagnosticMeasurementRequirement;
  componentComparisonRequirement?: DiagnosticComponentComparisonRequirement;
  chargingComparisonRequirement?: ChargingComparisonRequirement;
  requiredTestConditions?: readonly string[];
  requiresVerifiedTest?: true;
};

export function verifiedDiagnosticResult(id: string, description: string, requiredTestConditions: readonly string[]): DiagnosticObservationDefinition {
  return { id, description, kind: "TEST_RESULT", requiredTestConditions, requiresVerifiedTest: true };
}

export type DiagnosticFamily = {
  title: string;
  competencyIds: readonly string[];
  reviewTrack?: "OWNER_TEST";
  architectures: readonly MechanicArchitecture[];
  transmission?: MechanicTransmission;
  requirements: readonly string[];
  symptomVariants: readonly string[];
  relatedSystems: readonly Mechanic100System[];
  contextObservations?: readonly (DiagnosticObservationDefinition & { sources: readonly Mechanic100SourceId[] })[];
  hypotheses: readonly {
    id: string;
    description: string;
    supports: readonly DiagnosticObservationDefinition[];
    contradicts: readonly DiagnosticObservationDefinition[];
    sources: readonly Mechanic100SourceId[];
  }[];
  checks: readonly {
    id: string;
    actor: "OWNER_OBSERVATION" | "TECHNICIAN_TEST";
    action: string;
    prerequisite: string;
    safety: string;
    distinguishes: readonly string[];
    sources: readonly Mechanic100SourceId[];
    engineeringAssertionIds?: readonly string[];
  }[];
  verifiedFinding: string;
  escalation: string;
};
