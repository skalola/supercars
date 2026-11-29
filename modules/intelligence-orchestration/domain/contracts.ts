import type { VehicleResolutionCandidate, VehicleResolutionEvidence, VehicleResolutionRequest } from "@/modules/vehicle-resolution/domain/contracts";
import type { MechanicEvidence, MechanicRecommendation, ReportedSymptom, TechnicianFinding } from "@/modules/mechanic-intelligence/domain/contracts";
import type { FitmentPart } from "@/modules/parts-intelligence/domain/fitment";

export const INTELLIGENCE_EVALUATION_VERSION = "1.0.0" as const;
export type IntelligenceProduct = "SERVICE" | "MECHANIC" | "PARTS";

export type IntelligenceEvaluationRequest = {
  product: IntelligenceProduct;
  vehicle: VehicleResolutionRequest;
  mileage?: number | null;
  serviceRecords?: Array<{ mileage: number | null; serviceDate?: string; description: string | null }>;
  symptoms?: ReportedSymptom[];
  findings?: TechnicianFinding[];
  partId?: string;
};

export type CommercialMaintenanceRule = {
  id: string;
  serviceName: string;
  description: string | null;
  intervalMiles: number | null;
  intervalMonths: number | null;
  priority: string;
  evidence: MechanicEvidence;
  relatedPartTypeIds: string[];
};

export type IntelligenceRepositories = {
  maintenanceRules(vehicle: VehicleResolutionCandidate): Promise<CommercialMaintenanceRule[]>;
  mechanicRecommendations(vehicle: VehicleResolutionCandidate, symptoms: ReportedSymptom[]): Promise<{ recommendations: MechanicRecommendation[]; evidence: MechanicEvidence[] }>;
  fitmentPart(partId: string, vehicle: VehicleResolutionCandidate): Promise<FitmentPart | null>;
};

export type IntelligenceEvaluation = {
  contractVersion: typeof INTELLIGENCE_EVALUATION_VERSION;
  product: IntelligenceProduct;
  disposition: "ACTION" | "ABSTAIN" | "REJECT";
  vehicle: VehicleResolutionCandidate;
  codes: string[];
  recommendations: MechanicRecommendation[];
  fitment: ReturnType<typeof import("@/modules/parts-intelligence/domain/fitment").evaluatePartFitment> | null;
  evidence: Array<MechanicEvidence | VehicleResolutionEvidence>;
  warnings: string[];
  unresolvedAttributes: string[];
};
