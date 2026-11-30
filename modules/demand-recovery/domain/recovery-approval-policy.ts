export const RECOVERY_APPROVER_ROLES = ["OWNER", "ADMIN", "APPROVER"] as const;

export function canApproveRecoveryCase(role: string) {
  return RECOVERY_APPROVER_ROLES.includes(role.toUpperCase() as typeof RECOVERY_APPROVER_ROLES[number]);
}

export function normalizeRecoveryDecision(value: unknown) {
  return value === "APPROVED" || value === "REJECTED" ? value : null;
}

export function normalizeApprovalRationale(value: unknown) {
  if (value === undefined || value === null || value === "") return null;
  return typeof value === "string" && value.trim().length <= 500 ? value.trim() : undefined;
}
