import { evaluateSolutionFitment, type SolutionVehicle } from "@/modules/demand-recovery/domain/parts-fitment";
import { repairOperations, type RepairOperationId } from "@/modules/mechanic-intelligence/domain/repair-operations";
import { capabilityAllowed, type AgentCapabilityContext } from "../domain/agent-capability-policy";

type AuthorizedProduct = {
  reference: string;
  componentCategory: string;
  applications: Parameters<typeof evaluateSolutionFitment>[0];
};

/** The caller supplies verified findings and tenant-authorized catalog records. */
export function evaluateRepairParts(input: {
  operationId: RepairOperationId;
  verifiedFindingReference?: string;
  safety: "IMMEDIATE" | "UNDETERMINED";
  vehicle: SolutionVehicle;
  products: readonly AuthorizedProduct[];
}, context: AgentCapabilityContext) {
  if (!capabilityAllowed(context, "CHECK_FITMENT") || !capabilityAllowed(context, "FIND_PART")) {
    return { status: "NOT_AUTHORIZED", products: [] } as const;
  }
  if (input.safety === "IMMEDIATE") return { status: "SAFETY_FIRST", products: [] } as const;
  const operation = repairOperations[input.operationId];
  if (!operation || !input.verifiedFindingReference?.trim()) {
    return { status: "REPAIR_UNCONFIRMED", products: [] } as const;
  }
  if (!input.vehicle.make || !input.vehicle.model || !input.vehicle.year) {
    return { status: "VEHICLE_UNRESOLVED", products: [] } as const;
  }
  return {
    status: "EVALUATED",
    products: input.products.filter(({ componentCategory }) => componentCategory === operation.componentCategory)
      .map(({ reference, applications }) => ({ reference, fitment: evaluateSolutionFitment(
        applications.filter(({ evidenceReference }) => typeof evidenceReference === "string" && evidenceReference.trim()), input.vehicle,
      ) })),
  } as const;
}
