import { NextResponse } from "next/server";
import { refreshFerrariEbayOffers } from "@/lib/parts/offer-refresh";
import { discoverFerrariParts } from "@/lib/parts/ferrari-discovery";
import { prisma } from "@/lib/prisma";
import { isAuthorizedCronRequest } from "@/lib/security/cron-auth";
import { prepareFerrariZeroOfferRecovery } from "@/lib/parts/zero-offer-recovery";
import {
  getSupplierOfferRefreshBudget,
  isSupplierOfferRefreshEnabled,
} from "@/lib/operations/background-job-policy";

export const maxDuration = 120;

export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isSupplierOfferRefreshEnabled()) {
    return NextResponse.json(
      { ok: false, disabled: true, message: "Scheduled supplier offer refresh is disabled." },
      { status: 410 },
    );
  }

  const budget = getSupplierOfferRefreshBudget();
  const staleBefore = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const canonicalOfferRefresh = await refreshFerrariEbayOffers(prisma, {
    limit: budget.partLimit,
    staleBefore,
  });
  const recoveryMappingIds = await prepareFerrariZeroOfferRecovery(
    prisma,
    budget.discoveryQueries,
  );
  const componentDiscovery = await discoverFerrariParts(prisma, {
    maxQueries: budget.discoveryQueries,
    resultsPerQuery: 10,
    delayMs: 150,
    refreshHours: 168,
    maxRetries: 2,
    mappingIds: recoveryMappingIds,
    exhaustiveRecovery: true,
  });
  return NextResponse.json({
    ok: true,
    budget,
    canonicalOfferRefresh,
    recoveryQueued: recoveryMappingIds.length,
    componentDiscovery,
  });
}
