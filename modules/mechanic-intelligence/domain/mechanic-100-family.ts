import type { Mechanic100System } from "./mechanic-100-plan";
import type { Mechanic100SourceId } from "./mechanic-100-sources";

export type MechanicArchitecture = "GASOLINE" | "DIESEL" | "HYBRID" | "PLUG_IN_HYBRID" | "BATTERY_ELECTRIC";

export type DiagnosticObservationDefinition = {
  id: string;
  kind: "SYMPTOM" | "TEST_RESULT";
  description: string;
};

export type DiagnosticFamily = {
  title: string;
  architectures: readonly MechanicArchitecture[];
  requirements: readonly string[];
  symptomVariants: readonly string[];
  relatedSystems: readonly Mechanic100System[];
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
  }[];
  verifiedFinding: string;
  escalation: string;
};
