export function integrationWebhookPayload(input: { eventId: string; eventType: string; occurredAt: string; data: unknown }) {
  return JSON.stringify({ version: "1.0.0", ...input });
}

export function integrationWebhookSigningInput(timestamp: number, payload: string) {
  if (!Number.isInteger(timestamp) || timestamp < 1) throw new Error("Webhook timestamp is invalid.");
  return `${timestamp}.${payload}`;
}
