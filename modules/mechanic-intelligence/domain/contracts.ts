export const MECHANIC_INTELLIGENCE_CONTRACT_VERSION = "1.0.0" as const;

export const MECHANIC_CONFIDENCE_LEVELS = ["VERIFIED", "HIGH", "MEDIUM", "LOW", "UNKNOWN"] as const;
export type MechanicConfidence = (typeof MECHANIC_CONFIDENCE_LEVELS)[number];

export type MechanicEvidence = {
  id: string;
  sourceType: "OEM" | "REGULATORY" | "SERVICE_PROVIDER" | "PART_MANUFACTURER" | "TRUSTED_REFERENCE" | "OWNER_REPORTED" | "DERIVED";
  sourceName: string;
  sourceUrl: string | null;
  usageRights: "PERMITTED" | "RESTRICTED" | "UNKNOWN";
  verificationStatus: "VERIFIED" | "REVIEWED" | "NEEDS_REVIEW" | "REJECTED";
  capturedAt: Date;
};

export type VehicleConfigurationReference = {
  makeId: string;
  modelId: string;
  variantId: string | null;
  year: number | null;
  region: string | null;
  engineCode: string | null;
  transmission: string | null;
  drivetrain: string | null;
  factoryEquipmentCodes: string[];
  installedComponentIds: string[];
  unresolvedAttributes: string[];
  evidenceIds: string[];
};

export type MechanicalSystemKnowledge = {
  id: string;
  slug: string;
  name: string;
  function: string;
  evidenceIds: string[];
};

export type MechanicalComponentKnowledge = {
  id: string;
  systemId: string;
  slug: string;
  name: string;
  purpose: string;
  specifications: ReadonlyArray<{ name: string; value: string; unit: string | null }>;
  evidenceIds: string[];
};

export type ComponentRelationship = {
  sourceComponentId: string;
  targetComponentId: string;
  kind: "REQUIRES" | "RECOMMENDS" | "CONFLICTS" | "INCLUDES" | "REDUNDANT_WITH" | "INTERACTS_WITH";
  condition: string | null;
  reason: string;
  evidenceIds: string[];
};

export type FailureModeKnowledge = {
  id: string;
  componentId: string;
  name: string;
  description: string;
  symptomCodes: string[];
  applicableConfigurationRules: string[];
  evidenceIds: string[];
};

export type InspectionRule = {
  id: string;
  componentId: string;
  name: string;
  steps: string[];
  safetyNotes: string[];
  applicabilityRules: string[];
  evidenceIds: string[];
};

export type ServiceProcedure = {
  id: string;
  componentId: string;
  name: string;
  requirements: string[];
  requiredPartTypeIds: string[];
  supportingComponentIds: string[];
  evidenceIds: string[];
};

export type ReportedSymptom = {
  code: string;
  description: string;
  reportedBy: "OWNER" | "TECHNICIAN" | "IMPORTED";
  observedAt: Date | null;
  mileage: number | null;
};

export type TechnicianFinding = {
  id: string;
  componentId: string | null;
  status: "OBSERVED" | "CONFIRMED" | "INCONCLUSIVE";
  description: string;
  providerName: string;
  observedAt: Date;
  evidenceIds: string[];
};

export const MECHANIC_RECOMMENDATION_KINDS = [
  "REQUIRED_MAINTENANCE",
  "UPCOMING_MAINTENANCE",
  "HISTORY_GAP",
  "SUGGESTED_INSPECTION",
  "POSSIBLE_CAUSE",
  "CONFIRMED_FINDING",
  "SERVICE_OPPORTUNITY",
  "PART_OPPORTUNITY",
] as const;
export type MechanicRecommendationKind = (typeof MECHANIC_RECOMMENDATION_KINDS)[number];

export type MechanicRecommendation = {
  code: string;
  kind: MechanicRecommendationKind;
  status: "ACTIONABLE" | "NEEDS_INFORMATION" | "NOT_APPLICABLE";
  priority: "LOW" | "MEDIUM" | "HIGH" | "IMMEDIATE";
  title: string;
  explanation: string;
  confidence: MechanicConfidence;
  evidenceIds: string[];
  unresolvedAttributes: string[];
  inspectionRuleIds: string[];
  serviceProcedureIds: string[];
  componentIds: string[];
  relatedPartTypeIds: string[];
};

export type MechanicIntelligenceAssessment = {
  contractVersion: typeof MECHANIC_INTELLIGENCE_CONTRACT_VERSION;
  configuration: VehicleConfigurationReference;
  historyRevision: string | null;
  recommendations: MechanicRecommendation[];
  evidence: MechanicEvidence[];
  generatedAt: Date;
};
