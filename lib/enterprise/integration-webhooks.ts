import "server-only";
import crypto from "node:crypto";
import { canDeliverIntegrationWebhook } from "@/modules/integration-center/domain/adapter-policy";
import type { IntegrationAdapterState } from "@/modules/integration-center/domain/contracts";
import { integrationWebhookPayload, integrationWebhookSigningInput } from "@/modules/integration-center/domain/webhook";

export async function deliverIntegrationWebhook(adapter: IntegrationAdapterState, event: { eventId: string; eventType: string; data: unknown }) {
  if (!canDeliverIntegrationWebhook(adapter)) return { delivered: false, code: "WEBHOOK_NOT_VALIDATED" } as const;
  const hostname = new URL(adapter.webhookUrl!).hostname.toLowerCase();
  if (!allowedWebhookHosts().has(hostname)) return { delivered: false, code: "HOST_NOT_ALLOWLISTED" } as const;
  const secret = signingKeys()[adapter.webhookSigningKeyId!];
  if (!secret) return { delivered: false, code: "SIGNING_KEY_UNAVAILABLE" } as const;
  const timestamp = Math.floor(Date.now() / 1000);
  const payload = integrationWebhookPayload({ ...event, occurredAt: new Date(timestamp * 1000).toISOString() });
  const signature = crypto.createHmac("sha256", secret).update(integrationWebhookSigningInput(timestamp, payload)).digest("hex");
  try {
    const response = await fetch(adapter.webhookUrl!, {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "SupercarDash-Enterprise-Webhook/1.0", "x-supercardash-signature": `t=${timestamp},v1=${signature}` },
      body: payload,
      signal: AbortSignal.timeout(3_000),
      cache: "no-store",
    });
    return response.ok ? { delivered: true, code: "DELIVERED" } as const : { delivered: false, code: "ENDPOINT_REJECTED" } as const;
  } catch { return { delivered: false, code: "DELIVERY_FAILED" } as const; }
}

function signingKeys(): Record<string, string> {
  try {
    const parsed = JSON.parse(process.env.ENTERPRISE_WEBHOOK_SIGNING_KEYS_JSON || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch { return {}; }
}

function allowedWebhookHosts() {
  return new Set((process.env.ENTERPRISE_WEBHOOK_ALLOWED_HOSTS || "").split(",").map((value) => value.trim().toLowerCase()).filter(Boolean));
}
