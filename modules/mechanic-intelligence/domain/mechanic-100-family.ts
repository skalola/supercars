import type { Mechanic100System } from "./mechanic-100-plan";
import type { Mechanic100SourceId } from "./mechanic-100-sources";

export type DiagnosticFamily = {
  title: string;
  architectures: readonly ("GASOLINE" | "DIESEL" | "HYBRID" | "PLUG_IN_HYBRID" | "BATTERY_ELECTRIC")[];
  requirements: readonly string[];
  symptomVariants: readonly string[];
  relatedSystems: readonly Mechanic100System[];
  hypotheses: readonly {
    id: string;
    description: string;
    supports: readonly string[];
    contradicts: readonly string[];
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
