import type { PartsSolution } from "@/modules/demand-recovery/domain/parts-solution";
import type { PartsAssistantTask } from "@/modules/demand-recovery/domain/enquiry-contract";

export type HistoryEntry = { id: string; title: string; pinned: boolean; canManage: boolean };

export type Organization = {
  id: string;
  name: string;
  enquiryDatasetRevisions: { id: string; name: string; classification: string; sourceReference: string }[];
  enquiryConversations: HistoryEntry[];
  auditEvents: { requestId: string | null }[];
};
export type Result = {
  solution?: PartsSolution;
  runId: string;
  conversationId: string;
  executionState: string;
  task?: PartsAssistantTask | null;
  decisionState: string | null;
  summary: string | null;
  component: string | null;
  productReference: string | null;
  questions: string[];
  reasons: string[];
  evidenceReferences: string[];
  qualification?: {
    requestedQuantity: number | null;
    configuration?: string | null;
    position?: string | null;
    stock: { availableQuantity?: number; unitsPerPackage?: number; checkedAt?: string; unitPriceMinor?: number; currency?: string; deliveryDays?: number } | null;
    applications: { productReference: string; productType?: string; requiredConfiguration?: string; evidenceReference: string }[];
    proposedAction?: { quantity: number; suppliedUnits: number; approval: "REQUIRED" } | null;
    fitmentSupported?: boolean;
  } | null;
};
export type Conversation = {
  id: string;
  title: string;
  vehicle: { mode: "VIN"; vin: string; identity?: { make: string; model: string; year?: number; variant?: string | null } } | { mode: "MODEL"; make: string; model: string; year?: number; variant?: string } | { mode: "PRODUCT" };
  datasetRevision: { id: string; name: string; classification: string; sourceReference?: string };
  turns: { message: string; result: Result }[];
};
