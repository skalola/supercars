import { INTEGRATION_WORKFLOWS, type IntegrationAdapterState, type IntegrationWorkflow } from "./contracts";

export function isIntegrationWorkflow(value: string): value is IntegrationWorkflow {
  return (INTEGRATION_WORKFLOWS as ReadonlyArray<string>).includes(value);
}

export function canExecuteIntegration(adapter: IntegrationAdapterState | null, organizationId: string, environment: "test" | "live", workflow: IntegrationWorkflow) {
  return Boolean(adapter
    && adapter.organizationId === organizationId
    && adapter.environment === environment
    && adapter.workflow === workflow
    && adapter.status === "VALIDATED"
    && adapter.validatedAt);
}

export function canDeliverIntegrationWebhook(adapter: IntegrationAdapterState | null) {
  if (!adapter || adapter.status !== "VALIDATED" || !adapter.validatedAt || !adapter.webhookUrl || !adapter.webhookSigningKeyId) return false;
  try {
    const url = new URL(adapter.webhookUrl);
    return url.protocol === "https:" && !isLocalHostname(url.hostname);
  } catch { return false; }
}

function isLocalHostname(hostname: string) {
  const normalized = hostname.toLowerCase();
  return normalized === "localhost"
    || normalized === "127.0.0.1"
    || normalized === "::1"
    || normalized === "0.0.0.0"
    || normalized.endsWith(".localhost")
    || normalized.endsWith(".internal")
    || /^10\./.test(normalized)
    || /^192\.168\./.test(normalized)
    || /^169\.254\./.test(normalized)
    || /^172\.(1[6-9]|2\d|3[01])\./.test(normalized)
    || normalized.startsWith("fc")
    || normalized.startsWith("fd")
    || normalized.startsWith("fe80:");
}
