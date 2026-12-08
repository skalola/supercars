import "server-only";
import { prisma } from "@/lib/prisma";
import type { FitmentPart } from "@/modules/parts-intelligence/domain/fitment";

export async function findEnterpriseFitmentPart(partId: string, makeId: string, modelId: string, publishedOnly = false): Promise<FitmentPart | null> {
  const part = await prisma.performancePart.findUnique({
    where: { id: partId, ...(publishedOnly ? {status:"ACTIVE",sourceConfidence:"SOURCE_VERIFIED",sourceUrl:{not:null}} : {}) },
    select: {
      id: true,
      name: true,
      partNumber: true,
      sourceName: true,
      sourceUrl: true,
      componentTypeId: true,
      compatibility: {
        where: { ...(publishedOnly ? {makeId,modelId,modelVariantId:null,bodyStyle:null,aspiration:null,electrificationLevel:null} : {}), OR: [
          { makeId: null, modelId: null },
          { makeId, modelId: null },
          { makeId, modelId },
        ] },
        select: {
          id: true, makeId: true, modelId: true, yearStart: true, yearEnd: true,
          trim: true, engine: true, transmission: true, drivetrain: true,
          confidence: true,
        },
      },
    },
  });
  if (!part) return null;

  const overrides = part.componentTypeId ? await prisma.partApplicabilityOverride.findMany({
    where: {
      partTypeId: part.componentTypeId,
      vehicleMakeId: makeId,
      active: true,
      OR: [{ vehicleModelId: null }, { vehicleModelId: modelId }],
    },
    select: { id: true, vehicleMakeId: true, vehicleModelId: true, overrideStatus: true, source: true },
  }) : [];

  return {
    id: part.id,
    componentTypeId: part.componentTypeId,
    name: part.name,
    partNumber: part.partNumber,
    assertions: [
      ...part.compatibility.map((row) => ({
        id: row.id,
        outcome: "COMPATIBLE" as const,
        makeId: row.makeId,
        modelId: row.modelId,
        yearStart: row.yearStart,
        yearEnd: row.yearEnd,
        variant: row.trim,
        engine: row.engine,
        transmission: row.transmission,
        drivetrain: row.drivetrain,
        confidence: row.confidence,
        source: part.sourceName ?? part.sourceUrl,
      })),
      ...overrides.filter((row) => /INCOMPATIBLE|EXCLUDED|BLOCKED/i.test(row.overrideStatus)).map((row) => ({
        id: row.id,
        outcome: "INCOMPATIBLE" as const,
        makeId: row.vehicleMakeId,
        modelId: row.vehicleModelId,
        yearStart: null,
        yearEnd: null,
        variant: null,
        engine: null,
        transmission: null,
        drivetrain: null,
        confidence: "VERIFIED",
        source: row.source,
      })),
    ],
  };
}
