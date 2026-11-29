import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import {
  VEHICLE_WORKSPACE_FIELD_POLICY,
} from "../modules/vehicle-workspace/presentation/contracts";
import {
  canViewVehicleField,
} from "../modules/vehicle-workspace/domain/visibility";
import {
  formatEngineeringLabel,
  formatMaintenanceInterval,
  formatPartPrice,
  formatProductionYears,
} from "../modules/vehicle-workspace/presentation/formatters";
import {
  createPassportCardView,
  orderModelFamilyHistory,
} from "../modules/vehicle-workspace/presentation/identity";
import {
  createVehicleGallery,
  isLikelyDetailVehicleImage,
  selectVehicleModelHeroImage,
} from "../modules/vehicle-workspace/presentation/media";
import { createModelHistorySummary } from "../modules/vehicle-workspace/presentation/model-history";
import { projectServiceRecordRows } from "../modules/service-intelligence/presentation/service-records";
import { projectMarketIntelligence } from "../modules/market-intelligence/presentation/market-summary";
import { projectBuildPerformance, projectBuildSheet } from "../modules/parts-build/presentation/build-sheet";
import {
  getMaintenanceHealth,
  getMaintenanceSummary,
} from "../modules/maintenance/domain/maintenance-health";

test("vehicle workspace field policy prevents private data from entering shared caches", () => {
  for (const [field, policy] of Object.entries(VEHICLE_WORKSPACE_FIELD_POLICY)) {
    if (policy.visibility !== "PUBLIC") {
      assert.equal(policy.sharedCacheEligible, false, `${field} must not enter a shared cache`);
    }
    if (!policy.transferable) {
      assert.equal(policy.sharedCacheEligible, false, `${field} is owner-bound and cannot be shared`);
    }
  }
  assert.equal(VEHICLE_WORKSPACE_FIELD_POLICY["ownership.ownerId"].visibility, "INTERNAL");
  assert.equal(VEHICLE_WORKSPACE_FIELD_POLICY["documents.file"].visibility, "OWNER");
});

test("viewer visibility is explicit and administrators receive owner projections", () => {
  const publicViewer = { userId: null, isMember: false, isOwner: false, isAdmin: false };
  const owner = { userId: "owner", isMember: true, isOwner: true, isAdmin: false };
  const admin = { userId: "admin", isMember: true, isOwner: false, isAdmin: true };
  assert.equal(canViewVehicleField("PUBLIC", publicViewer), true);
  assert.equal(canViewVehicleField("OWNER", publicViewer), false);
  assert.equal(canViewVehicleField("OWNER", owner), true);
  assert.equal(canViewVehicleField("OWNER", admin), true);
  assert.equal(canViewVehicleField("INTERNAL", admin), false);
});

test("vehicle presentation formatters preserve existing model and VIN labels", () => {
  assert.equal(formatProductionYears(1987, 1992), "1987 - 1992");
  assert.equal(formatProductionYears(2025, null), "2025 - present");
  assert.equal(formatMaintenanceInterval(10_000, 12), "10,000 mi / 12 mo");
  assert.equal(formatPartPrice(125_000), "$1,250");
  assert.equal(formatEngineeringLabel("TWIN_TURBO"), "Twin Turbo");
});

test("maintenance health remains a pure service-history calculation", () => {
  const rules = [{
    serviceName: "Engine Oil Service",
    category: "Engine",
    description: "Replace oil and filter",
    intervalMiles: 5_000,
    intervalMonths: 12,
  }];
  const records = [{ description: "[Engine Oil Service] Completed", shopName: "Independent", mileage: 5_000 }];
  assert.deepEqual(getMaintenanceSummary(rules[0], 7_500, records), { dueAt: "10,000 mi", orBy: "12 mo" });
  const health = getMaintenanceHealth(7_500, rules, records);
  assert.equal(health.items.find((item) => item.label === "Engine")?.status, "Good");
});

test("domain and presentation module layers cannot depend on framework or database infrastructure", () => {
  const modulesRoot = resolve("modules");
  const violations: string[] = [];
  for (const file of sourceFiles(modulesRoot)) {
    const layer = file.includes("/domain/") ? "domain" : file.includes("/presentation/") ? "presentation" : null;
    if (!layer) continue;
    const source = readFileSync(file, "utf8");
    const blocked = layer === "domain"
      ? ["@/lib/prisma", "@prisma/client", "next/", "react", "@/app/", "@/components/"]
      : ["@/lib/prisma", "@prisma/client"];
    for (const dependency of blocked) {
      if (source.includes(`from \"${dependency}`) || source.includes(`from '${dependency}`)) {
        violations.push(`${relative(modulesRoot, file)} imports ${dependency}`);
      }
    }
  }
  assert.deepEqual(violations, []);
});

test("vehicle pages compose the shared workspace instead of defining another page shell", () => {
  const modelWorkspace = readFileSync(resolve("components/vehicle-workspace/ModelWorkspacePage.tsx"), "utf8");
  const vehicleWorkspace = readFileSync(resolve("components/vehicle-workspace/VehicleWorkspacePage.tsx"), "utf8");
  for (const source of [modelWorkspace, vehicleWorkspace]) {
    assert.match(source, /<VehicleWorkspace surface=/);
    assert.match(source, /<VehicleWorkspaceDashboard/);
    assert.doesNotMatch(source, /<main className="(?:model|vehicle)-intelligence-shell"/);
  }
});

test("site navigation keeps session behavior in its controller and content in focused views", () => {
  const controller = readFileSync(resolve("components/site/SiteHeader.tsx"), "utf8");
  const expectedViews = ["SiteBrand", "SiteMobileNavigation", "SitePrimaryNavigation", "SiteAccountNavigation"];
  for (const view of expectedViews) assert.match(controller, new RegExp(`<${view}`));
  assert.match(controller, /useSyncExternalStore/);
  assert.match(controller, /handlePointerDown/);
  assert.doesNotMatch(controller, /className="site-account-dropdown"/);
  assert.doesNotMatch(controller, /className="site-mobile-nav/);
});

test("model and VIN passports share a projection while omitting unknown fields", () => {
  const model = createPassportCardView({
    kind: "MODEL",
    status: "Reviewed",
    logoUrl: "/ferrari.svg",
    fields: [["Make", "Ferrari"], ["Production", null]],
    sourceLabel: "Ferrari Media",
    sourceHref: "https://example.com/source",
  });
  const vehicle = createPassportCardView({ kind: "VIN", status: "Verified", fields: [["VIN", "ZFFTEST"]] });
  assert.equal(model.title, "Model Passport");
  assert.deepEqual(model.fields, [{ label: "Make", value: "Ferrari" }]);
  assert.deepEqual(model.source, { label: "Ferrari Media", href: "https://example.com/source" });
  assert.equal(vehicle.title, "Vehicle Passport");
  assert.equal(vehicle.source, null);
});

test("model family history is deterministic and keeps the current model first", () => {
  const items = orderModelFamilyHistory([
    { id: "late", name: "Late", years: "2000 - 2005", productionCount: null, description: null, current: false },
    { id: "current", name: "Current", years: null, productionCount: null, description: null, current: true },
    { id: "early", name: "Early", years: "1990 - 1995", productionCount: null, description: null, current: false },
  ]);
  assert.deepEqual(items.map((item) => item.id), ["current", "early", "late"]);
});

test("vehicle media projection deduplicates sources and rejects detail shots for heroes", () => {
  const gallery = createVehicleGallery({
    title: "1990 Ferrari Test",
    heroUrl: "/hero.jpg",
    ownerPhotos: [{ id: "owner", src: "/hero.jpg" }, { id: "owner-2", src: "/owner.jpg", caption: "Delivery" }],
    listingImageUrl: "/listing.jpg",
  });
  assert.deepEqual(gallery.map((image) => image.src), ["/hero.jpg", "/owner.jpg", "/listing.jpg"]);
  assert.equal(isLikelyDetailVehicleImage("engine close-up"), true);
  assert.equal(selectVehicleModelHeroImage([
    { url: "/engine.jpg", type: "detail" },
    { url: "/official-side-profile.jpg", type: "hero", sourceName: "Manufacturer" },
  ], () => false), "/official-side-profile.jpg");
});

test("identity presentation stays outside model and VIN route markup", () => {
  const modelWorkspace = readFileSync(resolve("components/vehicle-workspace/ModelWorkspacePage.tsx"), "utf8");
  const vehicleWorkspace = readFileSync(resolve("components/vehicle-workspace/VehicleWorkspacePage.tsx"), "utf8");
  assert.doesNotMatch(modelWorkspace, /<ModelFamilyTimeline|<PassportCard/);
  assert.match(modelWorkspace, /<ModelHistoryCard/);
  assert.match(modelWorkspace, /<ModelTechnicalSpecs/);
  assert.match(vehicleWorkspace, /<PassportCard/);
  assert.doesNotMatch(modelWorkspace, /className="vehicle-intelligence-passport-specs"/);
  assert.doesNotMatch(vehicleWorkspace, /className="vehicle-intelligence-passport-specs"/);
});

test("model history combines family context within a 400-character summary", () => {
  const summary = createModelHistorySummary({
    title: "Ferrari F430",
    description: "The Ferrari F430 succeeded the 360 and introduced a new V8 platform. ".repeat(12),
    family: [
      { id: "base", name: "F430", years: "2004 - 2009", productionCount: null, description: null, current: true },
      { id: "spider", name: "F430 Spider", years: "2005 - 2009", productionCount: null, description: null, current: false },
      { id: "scuderia", name: "430 Scuderia", years: "2007 - 2009", productionCount: null, description: null, current: false },
    ],
  });

  assert.ok(summary.length <= 400);
  assert.match(summary, /model family also includes/);
  assert.match(summary, /F430 Spider/);
});

test("model history rejects internal catalog seed copy", () => {
  const summary = createModelHistorySummary({
    title: "Nissan GT-R",
    description: "Gran Turismo 7 official car list catalog seed for market intelligence, trackers, garage, and future inventory matching.",
    family: [],
  });
  assert.equal(summary, "Nissan GT-R history is awaiting a verified source summary.");
});

test("model hero keeps one marque identity and removes secondary editorial metadata", () => {
  const modelWorkspace = readFileSync(resolve("components/vehicle-workspace/ModelWorkspacePage.tsx"), "utf8");

  assert.match(modelWorkspace, /className="model-intelligence-make-row"/);
  assert.match(modelWorkspace, /className="model-intelligence-title-model"/);
  assert.match(modelWorkspace, /view\.heroHighlights/);
  assert.doesNotMatch(modelWorkspace, /<VehicleWorkspaceStats/);
  assert.doesNotMatch(modelWorkspace, /model-intelligence-title-make|model-intelligence-image-credit|view\.heroMeta/);
  assert.doesNotMatch(modelWorkspace, /view\.model\.description \? <p>/);
});

test("service record projection contains facts without maintenance recommendations", () => {
  const rows = projectServiceRecordRows([{
    id: "record-1",
    serviceDate: "2026-01-02T00:00:00.000Z",
    mileage: 12_500,
    shopName: "Independent Specialist",
    description: "Oil and filter",
    cost: 525,
  }]);
  assert.equal(rows[0].mileageLabel, "12,500 mi");
  assert.equal(rows[0].shopLabel, "Independent Specialist");
  assert.equal(rows[0].documentLabel, "$525");
  assert.equal("dueAt" in rows[0], false);
  assert.equal("health" in rows[0], false);
});

test("VIN route composes separate service and maintenance panels", () => {
  const workspace = readFileSync(resolve("components/vehicle-workspace/VehicleWorkspacePage.tsx"), "utf8");
  assert.match(workspace, /<ServiceRecordsPanel/);
  assert.match(workspace, /<MaintenancePanel/);
  assert.doesNotMatch(workspace, /className="vehicle-intelligence-record-list"/);
  assert.doesNotMatch(workspace, /className="vehicle-intelligence-health-row/);
});

test("service booking uses direct React state instead of global browser events", () => {
  const vehicleDirectory = resolve("app/vehicle/[vin]");
  const eventReferences = sourceFiles(vehicleDirectory).filter((file) =>
    readFileSync(file, "utf8").includes("supercars:open-service-booking"),
  );
  const booking = readFileSync(resolve("app/vehicle/[vin]/ServiceBookingModule.tsx"), "utf8");
  assert.deepEqual(eventReferences, []);
  assert.match(booking, /onClick={openBooking}/);
  assert.doesNotMatch(booking, /window\.addEventListener|window\.dispatchEvent|CustomEvent/);
});

test("market summary projection exposes explicit current, stale, and pending states", () => {
  const summary = {
    range: { lowestPrice: 100_000, highestPrice: 140_000, averageAskingPrice: 120_000 },
    supply: { activeListingCount: 4 },
    recentSales: { salesCount: 2 },
    trend: { label: "Increasing +2.0%" },
    hasData: true,
    refreshedAt: "2026-11-28T00:00:00.000Z",
    isStale: false,
  };
  const current = projectMarketIntelligence(summary);
  assert.equal(current.status, "CURRENT");
  assert.equal(current.rangeLabel, "$100,000 - $140,000");
  assert.equal(current.averageAskingLabel, "$120,000");
  assert.equal(current.vehicleAdjustment, null);
  assert.equal(projectMarketIntelligence({ ...summary, isStale: true }).status, "STALE");
  assert.equal(projectMarketIntelligence({ ...summary, hasData: false, refreshedAt: null }).status, "PENDING");
});

test("model and VIN routes compose one market intelligence panel", () => {
  const modelWorkspace = readFileSync(resolve("components/vehicle-workspace/ModelWorkspacePage.tsx"), "utf8");
  const vehicleWorkspace = readFileSync(resolve("components/vehicle-workspace/VehicleWorkspacePage.tsx"), "utf8");
  const modelLoader = readFileSync(resolve("modules/vehicle-workspace/application/model-workspace-loader.ts"), "utf8");
  const vehicleLoader = readFileSync(resolve("modules/vehicle-workspace/application/vehicle-workspace-loader.ts"), "utf8");
  for (const source of [modelWorkspace, vehicleWorkspace]) {
    assert.match(source, /<MarketIntelligencePanel/);
    assert.doesNotMatch(source, /<MarketPriceHistory/);
    assert.doesNotMatch(source, /className="vehicle-intelligence-mini-stats"/);
  }
  assert.match(modelLoader, /projectMarketIntelligence\(market\)/);
  assert.match(vehicleLoader, /projectMarketIntelligence\(market\)/);
});

test("build sheet projection separates catalog parts from manual modifications", () => {
  const rows = projectBuildSheet([
    {
      id: "installed-1",
      installedDate: "2026-05-01",
      part: {
        name: "Sport Exhaust",
        retailPriceCents: 450_000,
        brand: { name: "Tubi" },
        category: { name: "Exhaust" },
      },
    },
  ], [
    { id: "manual-1", name: "Alignment", brand: "Track Shop", installedDate: "2026-06-01", catalogInstall: null },
    { id: "linked-1", name: "Linked duplicate", catalogInstall: { id: "installed-1" } },
  ]);
  assert.deepEqual(rows.map((row) => row.source), ["CATALOG", "MANUAL"]);
  assert.equal(rows[0].partLabel, "Tubi · Sport Exhaust");
  assert.equal(rows[0].detailLabel, "$4,500 · 2026-05-01");
  assert.equal(rows[1].partLabel, "Track Shop · Alignment");
});

test("build performance projection keeps stock and modified values explicit", () => {
  const performance = projectBuildPerformance({
    stockHorsepower: 500,
    modifiedHorsepower: 540,
    stockTorque: 400,
    modifiedTorque: 430,
    hpGain: 40,
    torqueGain: 30,
  });
  assert.equal(performance.stockHorsepowerLabel, "500 hp");
  assert.equal(performance.currentHorsepowerLabel, "540 hp");
  assert.equal(performance.horsepowerGainLabel, "+40 hp");
});

test("model and VIN routes compose reusable parts and build panels", () => {
  const modelWorkspace = readFileSync(resolve("components/vehicle-workspace/ModelWorkspacePage.tsx"), "utf8");
  const vehicleWorkspace = readFileSync(resolve("components/vehicle-workspace/VehicleWorkspacePage.tsx"), "utf8");
  const modelLoader = readFileSync(resolve("modules/vehicle-workspace/application/model-workspace-loader.ts"), "utf8");
  const vehicleLoader = readFileSync(resolve("modules/vehicle-workspace/application/vehicle-workspace-loader.ts"), "utf8");
  assert.match(modelWorkspace, /<RecommendedPartsPanel/);
  assert.match(vehicleWorkspace, /<RecommendedPartsPanel/);
  assert.match(vehicleWorkspace, /<BuildSheetPanel/);
  assert.doesNotMatch(modelWorkspace, /className="model-intelligence-part-list"/);
  assert.doesNotMatch(vehicleWorkspace, /className="vehicle-intelligence-mod-list"/);
  assert.match(modelLoader, /source=model-recommendation&componentContext=/);
  assert.match(vehicleLoader, /source=vehicle-recommendation&vehicleId=/);
});

test("model and VIN route controllers do not access Prisma directly", () => {
  const modelPage = readFileSync(resolve("app/make/[slug]/[modelSlug]/page.tsx"), "utf8");
  const vehiclePage = readFileSync(resolve("app/vehicle/[vin]/page.tsx"), "utf8");
  for (const source of [modelPage, vehiclePage]) {
    assert.doesNotMatch(source, /@\/lib\/prisma|@prisma\/client|\bprisma\./);
  }
  assert.match(modelPage, /loadModelWorkspace/);
  assert.match(vehiclePage, /loadVehicleWorkspace/);
  for (const file of sourceFiles(resolve("modules/vehicle-workspace/application"))) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /@\/lib\/prisma|@prisma\/client|\bprisma\./);
  }
});

test("public VIN read model excludes owner identity", () => {
  const repository = readFileSync(
    resolve("modules/vehicle-workspace/infrastructure/public-vehicle-page-repository.ts"),
    "utf8",
  );
  const ownerEndpoint = readFileSync(resolve("app/api/account/vehicle-state/route.ts"), "utf8");
  assert.doesNotMatch(repository, /ownerId:\s*true/);
  assert.match(ownerEndpoint, /getPrivateVehicleState/);
  assert.doesNotMatch(ownerEndpoint, /@\/lib\/prisma|\bprisma\./);
  assert.match(ownerEndpoint, /private, no-store/);
});

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(path) ? [path] : [];
  });
}
