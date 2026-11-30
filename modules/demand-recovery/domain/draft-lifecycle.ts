export type DraftDecision = "AUTHORIZE_RELEASE" | "CANCEL";

export function parseDraftDecision(input: unknown) {
  if (!isRecord(input) || (input.decision !== "AUTHORIZE_RELEASE" && input.decision !== "CANCEL")) return null;
  if (typeof input.idempotencyKey !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{7,119}$/.test(input.idempotencyKey)) return null;
  const rationale = boundedText(input.rationale, 500);
  if (rationale === undefined) return null;
  return { decision: input.decision as DraftDecision, idempotencyKey: input.idempotencyKey, rationale };
}

export function resolveDraftStatus(status: string, expiresAt: Date, now = new Date()) {
  return expiresAt <= now && status !== "CANCELLED" ? "EXPIRED" : status;
}

function boundedText(value: unknown, max: number) {
  if (value === undefined || value === null || value === "") return null;
  return typeof value === "string" && value.trim().length <= max ? value.trim() : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
