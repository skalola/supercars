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
  const modelPage = readFileSync(resolve("app/make/[slug]/[modelSlug]/page.tsx"), "utf8");
  const vehiclePage = readFileSync(resolve("app/vehicle/[vin]/page.tsx"), "utf8");
  for (const source of [modelPage, vehiclePage]) {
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

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(path) ? [path] : [];
  });
}
