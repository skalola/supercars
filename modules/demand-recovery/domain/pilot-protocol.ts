export type PilotProtocolAction = "SAVE_DRAFT" | "MARK_READY" | "CLOSE";

export function parsePilotProtocol(input: unknown, now = new Date()) {
  if (!isRecord(input) || !["SAVE_DRAFT", "MARK_READY", "CLOSE"].includes(String(input.action))) return null;
  const action = input.action as PilotProtocolAction;
  if (action === "CLOSE") return { action } as const;
  const name = boundedText(input.name, 3, 120);
  const productFamily = boundedText(input.productFamily, 3, 160);
  const eligibilityDefinition = boundedText(input.eligibilityDefinition, 10, 1_000);
  const startsAt = parseDate(input.startsAt);
  const endsAt = parseDate(input.endsAt);
  const minimumCompletedOutcomes = Number(input.minimumCompletedOutcomes);
  if (!name || !productFamily || !eligibilityDefinition || !startsAt || !endsAt || endsAt <= startsAt) return null;
  if (endsAt.getTime() - startsAt.getTime() > 180 * 86_400_000) return null;
  if (!Number.isInteger(minimumCompletedOutcomes) || minimumCompletedOutcomes < 30 || minimumCompletedOutcomes > 10_000) return null;
  if (action === "MARK_READY" && endsAt <= now) return null;
  return { action, name, productFamily, eligibilityDefinition, assignmentMethod: "PARTNER_ASSIGNED" as const, minimumCompletedOutcomes, startsAt, endsAt };
}

export function nextPilotProtocolStatus(current: string | null, action: PilotProtocolAction) {
  if (action === "SAVE_DRAFT") return current === null || current === "DRAFT" ? "DRAFT" : null;
  if (action === "MARK_READY") return current === null || current === "DRAFT" ? "READY" : null;
  if (action === "CLOSE") return current === "READY" ? "CLOSED" : null;
  return null;
}

export function isPilotProtocolActive(protocol: { status: string; startsAt: Date; endsAt: Date } | null, now = new Date()) {
  return Boolean(protocol && protocol.status === "READY" && protocol.startsAt <= now && protocol.endsAt >= now);
}

export function isPilotCohortAssignmentAllowed(current: { pilotCohort: string | null; pilotProtocolId: string | null } | undefined, nextCohort: string | null, nextProtocolId: string | null) {
  return !current?.pilotCohort || (current.pilotCohort === nextCohort && current.pilotProtocolId === nextProtocolId);
}

function boundedText(value: unknown, min: number, max: number) {
  if (typeof value !== "string") return null;
  const result = value.trim();
  return result.length >= min && result.length <= max ? result : null;
}

function parseDate(value: unknown) {
  if (typeof value !== "string") return null;
  const result = new Date(value);
  return Number.isFinite(result.getTime()) ? result : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
