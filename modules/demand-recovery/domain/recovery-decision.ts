export const DEMAND_RECOVERY_VERSION = "1.0.0" as const;

export type RecoveryContextMode = "FACTORY_VIN_ONLY" | "CONFIRMED_VEHICLE_HISTORY";
export type RecoveryDisposition = "NEEDS_CLARIFICATION" | "READY_FOR_REVIEW";

export type RecoveryEvidence = {
  id: string;
  label: string;
  source: string;
  kind: "VEHICLE_IDENTITY" | "CATALOG_APPLICATION" | "CONFIRMED_CONFIGURATION";
  status: "REVIEWED" | "DEMONSTRATION";
};

export type RecoveryCandidate = {
  id: string;
  label: string;
  partNumber: null;
  availability: "DEMONSTRATION_ONLY";
  requiredConfiguration: string;
};

export type RecoveryDecision = {
  version: typeof DEMAND_RECOVERY_VERSION;
  caseId: string;
  disposition: RecoveryDisposition;
  vehicle: { vin: string; label: string; unresolvedAttributes: string[] };
  request: string;
  candidate: RecoveryCandidate;
  evidence: RecoveryEvidence[];
  conflicts: string[];
  questions: string[];
  preparedAction: null | {
    type: "DRAFT_QUOTE_REVIEW";
    status: "REQUIRES_HUMAN_APPROVAL";
    lineItems: Array<{ candidateId: string; quantity: number; price: null }>;
  };
  disclosure: string;
};

const identityEvidence: RecoveryEvidence = {
  id: "nhtsa-vpic-f430-demo",
  label: "VIN resolves to a 2008 Ferrari F430",
  source: "NHTSA vPIC DecodeVinValues",
  kind: "VEHICLE_IDENTITY",
  status: "REVIEWED",
};

const applicationEvidence: RecoveryEvidence = {
  id: "scd-reviewed-demo-application",
  label: "Demonstration component requires the factory airbox configuration",
  source: "SupercarDash reviewed demonstration fixture",
  kind: "CATALOG_APPLICATION",
  status: "DEMONSTRATION",
};

const configurationEvidence: RecoveryEvidence = {
  id: "scd-demo-inspection-factory-airbox",
  label: "A reviewed demonstration inspection confirms the factory airbox remains installed",
  source: "SupercarDash synthetic vehicle-history fixture",
  kind: "CONFIRMED_CONFIGURATION",
  status: "DEMONSTRATION",
};

export const DEMAND_RECOVERY_DEMO = {
  caseId: "demo-f430-air-filter-request",
  request: "Customer needs replacement engine air filters for VIN ZFFEW59A080159742 but did not state whether the intake remains stock.",
  vehicle: { vin: "ZFFEW59A080159742", label: "2008 Ferrari F430" },
  candidate: {
    id: "demo-f430-factory-airbox-filter",
    label: "Demonstration replacement filter for the factory airbox",
    partNumber: null,
    availability: "DEMONSTRATION_ONLY",
    requiredConfiguration: "Factory airbox installed",
  } satisfies RecoveryCandidate,
} as const;

export function evaluateDemandRecovery(mode: RecoveryContextMode): RecoveryDecision {
  const confirmedHistory = mode === "CONFIRMED_VEHICLE_HISTORY";
  const evidence = confirmedHistory
    ? [identityEvidence, applicationEvidence, configurationEvidence]
    : [identityEvidence, applicationEvidence];

  return {
    version: DEMAND_RECOVERY_VERSION,
    caseId: DEMAND_RECOVERY_DEMO.caseId,
    disposition: confirmedHistory ? "READY_FOR_REVIEW" : "NEEDS_CLARIFICATION",
    vehicle: {
      ...DEMAND_RECOVERY_DEMO.vehicle,
      unresolvedAttributes: confirmedHistory ? [] : ["current intake configuration"],
    },
    request: DEMAND_RECOVERY_DEMO.request,
    candidate: DEMAND_RECOVERY_DEMO.candidate,
    evidence,
    conflicts: [],
    questions: confirmedHistory
      ? []
      : ["Is the factory airbox still installed, or has the vehicle received an aftermarket intake system?"],
    preparedAction: confirmedHistory ? {
      type: "DRAFT_QUOTE_REVIEW",
      status: "REQUIRES_HUMAN_APPROVAL",
      lineItems: [{ candidateId: DEMAND_RECOVERY_DEMO.candidate.id, quantity: 2, price: null }],
    } : null,
    disclosure: "Demonstration only. The component, application, history, availability, and outcome are explicitly synthetic; no supplier part number, price, customer result, or ROI is claimed.",
  };
}
