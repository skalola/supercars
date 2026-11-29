import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { primaryNavigationLinks } from "../components/site/navigation-model";

test("primary navigation keeps the requested garage, meets, clubs, and makes layout", () => {
  assert.deepEqual(primaryNavigationLinks, [
    { href: "/garage", label: "Garage" },
    { href: "/meets", label: "Meets" },
    { href: "/clubs", label: "Clubs" },
  ]);

  const primaryNavigation = readFileSync(resolve("components/site/SitePrimaryNavigation.tsx"), "utf8");
  assert.match(primaryNavigation, /makerSiteActive \? "Models" : "Makes"/);
  assert.match(primaryNavigation, /site-makes-dropdown/);
  assert.match(primaryNavigation, /href=\{`\/models\/\$\{model\.slug\}`\}/);
});

test("manufacturer navigation lazily loads alphabetized models by subdomain make", () => {
  const header = readFileSync(resolve("components/site/SiteHeader.tsx"), "utf8");
  const catalogClient = readFileSync(resolve("lib/makes/client.ts"), "utf8");
  const catalogRoute = readFileSync(resolve("app/api/catalog/models/route.ts"), "utf8");

  assert.match(header, /fetchCatalogModelsByMakeSlug\(makerSlug\)/);
  assert.match(header, /onPrepareModels=\{loadMakerModels\}/);
  assert.match(catalogClient, /sortCatalogLabels\(payload\.models\)/);
  assert.match(catalogRoute, /getCatalogMakeWithModels\(makeSlug\)/);
});

test("homepage composes the shared vehicle lookup over the existing hero image", () => {
  const page = readFileSync(resolve("app/page.tsx"), "utf8");
  assert.match(page, /garage-home-hero\.png\?v=garage-2/);
  assert.match(page, /<HomepageVehicleLookup makes=\{makes\} \/>/);
  assert.doesNotMatch(page, /HomepageGarageSummary|getHomepageSummary/);
});

test("homepage lookup routes VIN and model selections to canonical vehicle pages", () => {
  const lookup = readFileSync(resolve("components/home/HomepageVehicleLookup.tsx"), "utf8");
  assert.match(lookup, /fetch\("\/api\/vin\/lookup"/);
  assert.match(lookup, /router\.push\(result\.href\)/);
  assert.match(lookup, /router\.push\(`\/make\/\$\{selectedMake\.slug\}\/\$\{selectedModel\.slug\}`\)/);
  assert.match(lookup, /fetchCatalogModels\(\[makeId\]/);
  assert.match(lookup, /\^\[A-HJ-NPR-Z0-9\]\{17\}\$/);
});

test("public VIN lookup is rate limited and preserves unclaimed ownership", () => {
  const route = readFileSync(resolve("app/api/vin/lookup/route.ts"), "utf8");
  const service = readFileSync(resolve("lib/vehicles/public-vin-lookup.ts"), "utf8");

  assert.match(route, /action: "public_vin_lookup"/);
  assert.match(route, /hashRateLimitIdentifier/);
  assert.match(service, /status: "UNCLAIMED"/);
  assert.match(service, /ownerId: null/);
  assert.doesNotMatch(service, /recordVehicleClaim/);
});
