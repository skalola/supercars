import type { PrismaClient } from "@prisma/client";

export async function waivePartsShadowSettlement(db: PrismaClient, input: {
  organizationId: string;
  runId: string;
  operator: string;
  reason: string;
}) {
  const operator = input.operator.trim();
  const reason = input.reason.trim();
  if (!operator || operator.length > 120 || !reason || reason.length > 500) {
    throw new Error("A waiver requires an operator and a reason of up to 500 characters.");
  }
  return db.$transaction(async (tx) => {
    const settlement = await tx.enterprisePartsShadowSettlement.findFirst({
      where: { runId: input.runId, organizationId: input.organizationId, disposition: { in: ["MEASURED", "DETERMINISTIC"] } },
      select: { runId: true },
    });
    if (!settlement) throw new Error("No chargeable shadow settlement exists for that organization and run.");
    await tx.enterprisePartsShadowWaiver.createMany({ data: [{ runId: settlement.runId, operator, reason }], skipDuplicates: true });
    const waiver = await tx.enterprisePartsShadowWaiver.findUniqueOrThrow({ where: { runId: settlement.runId } });
    if (waiver.operator !== operator || waiver.reason !== reason) throw new Error("This run already has a different waiver.");
    return waiver;
  });
}
