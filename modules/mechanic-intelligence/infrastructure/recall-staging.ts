import type { PrismaClient } from "@prisma/client";
import { lookupNhtsaRecallCampaigns } from "@/lib/vehicles/nhtsa-recalls";

const stagingRevision = "nhtsa-campaign-references-v1";
const dayMs = 86_400_000;

export async function stageNhtsaCampaignReferences(
  vehicle: { make: string; model: string; year: number },
  options: { db?: PrismaClient; fetcher?: typeof fetch; now?: Date } = {},
) {
  const { db, fetcher, now = new Date() } = options;
  const make = vehicle.make.trim();
  const model = vehicle.model.trim();
  if (!make || !model || make.length > 100 || model.length > 140 || !Number.isInteger(vehicle.year)
    || vehicle.year < 1886 || vehicle.year > 2200) throw new Error("Supply a valid make, model, and model year.");
  const scopeKey = JSON.stringify([make.toLowerCase(), model.toLowerCase(), vehicle.year]);
  const latest = await db?.mechanicRecallSnapshot.findUnique({
    where: { scopeKey }, select: { checkedAt: true, campaignIds: true, sourceRevision: true },
  });
  if (latest?.sourceRevision === stagingRevision && now.getTime() - latest.checkedAt.getTime() < dayMs) {
    return { status: "RECENT_SNAPSHOT" as const, campaignIds: latest.campaignIds, checkedAt: latest.checkedAt };
  }
  const lookup = await lookupNhtsaRecallCampaigns({ make, model, year: vehicle.year }, fetcher, now);
  if (lookup.status !== "LOOKUP_COMPLETE") throw new Error("NHTSA campaign lookup was unavailable. No checkpoint was changed.");

  const campaignIds = lookup.campaigns.map(({ id }) => id).sort();
  if (db) await db.$executeRaw`
    INSERT INTO "MechanicRecallSnapshot" ("scopeKey", "make", "model", "modelYear", "campaignIds", "checkedAt", "sourceRevision")
    VALUES (${scopeKey}, ${make}, ${model}, ${vehicle.year}, ${campaignIds}::text[], (${now.toISOString()}::timestamptz AT TIME ZONE 'UTC'), ${stagingRevision})
    ON CONFLICT ("scopeKey") DO UPDATE
    SET "campaignIds" = EXCLUDED."campaignIds", "checkedAt" = EXCLUDED."checkedAt", "sourceRevision" = EXCLUDED."sourceRevision"
    WHERE "MechanicRecallSnapshot"."checkedAt" < EXCLUDED."checkedAt"
  `;

  return { status: db ? "STAGED" as const : "PREVIEW" as const, campaignIds, checkedAt: now, scope: lookup.scope };
}
