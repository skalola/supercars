import crypto from "node:crypto";

export function parseManualHandoffRequest(input: unknown) {
  if (!isRecord(input) || typeof input.idempotencyKey !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{7,119}$/.test(input.idempotencyKey)) return null;
  return { idempotencyKey: input.idempotencyKey };
}

export function buildManualHandoffArtifact(input: {
  packageId: string;
  generatedAt: Date;
  requestReference: string;
  productReference: string;
  evidenceReferences: string[];
  quantity: number;
  unitPriceMinor: number;
  currency: string;
  deliveryDays: number | null;
  expiresAt: Date;
}) {
  return {
    schema: "supercardash.recovery-handoff",
    version: "1.0.0",
    packageId: input.packageId,
    generatedAt: input.generatedAt.toISOString(),
    requestReference: input.requestReference,
    quote: {
      productReference: input.productReference,
      evidenceReferences: input.evidenceReferences,
      quantity: input.quantity,
      unitPriceMinor: input.unitPriceMinor,
      totalPriceMinor: input.quantity * input.unitPriceMinor,
      currency: input.currency,
      deliveryDays: input.deliveryDays,
      expiresAt: input.expiresAt.toISOString(),
    },
    controls: {
      externalDelivery: "DISABLED",
      execution: "BLOCKED",
      inventoryReservation: "NOT_CREATED",
      order: "NOT_CREATED",
      payment: "NOT_CREATED",
    },
  } as const;
}

export function hashManualHandoffArtifact(artifact: ReturnType<typeof buildManualHandoffArtifact>) {
  return crypto.createHash("sha256").update(JSON.stringify(artifact)).digest("hex");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
