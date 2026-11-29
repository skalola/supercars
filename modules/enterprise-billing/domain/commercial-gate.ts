export type EnterpriseBillingValidation = {
  unitCostValidated: boolean;
  dataRightsValidated: boolean;
  qualityValidated: boolean;
  buyerDemandValidated: boolean;
};

export function evaluateEnterpriseBillingGate(validation: EnterpriseBillingValidation) {
  const missing = Object.entries(validation)
    .filter(([, complete]) => !complete)
    .map(([gate]) => gate);
  return missing.length === 0
    ? { allowed: true as const }
    : { allowed: false as const, code: "COMMERCIAL_VALIDATION_INCOMPLETE" as const, missing };
}
