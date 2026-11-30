export const ENTERPRISE_API_VERSION = "2026-11-29" as const;

export type EnterpriseUsage = {
  operation: string;
  units: number;
  remaining: number | null;
  resetsAt: string | null;
};

export function enterpriseRequestId(value: string | null) {
  const normalized = value?.trim();
  return normalized && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/.test(normalized)
    ? normalized
    : crypto.randomUUID();
}

export function enterpriseSuccess<T>({
  requestId,
  data,
  usage,
  evidence = [],
  warnings = [],
  unresolvedAttributes = [],
}: {
  requestId: string;
  data: T;
  usage: EnterpriseUsage;
  evidence?: ReadonlyArray<unknown>;
  warnings?: ReadonlyArray<string>;
  unresolvedAttributes?: ReadonlyArray<string>;
}) {
  return {
    requestId,
    apiVersion: ENTERPRISE_API_VERSION,
    data,
    evidence,
    warnings,
    unresolvedAttributes,
    usage,
  };
}

export function enterpriseError({
  requestId,
  code,
  message,
  retryable = false,
  fieldIssues,
}: {
  requestId: string;
  code: string;
  message: string;
  retryable?: boolean;
  fieldIssues?: ReadonlyArray<{ field: string; message: string }>;
}) {
  return {
    requestId,
    apiVersion: ENTERPRISE_API_VERSION,
    error: { code, message, retryable, ...(fieldIssues ? { fieldIssues } : {}) },
  };
}
