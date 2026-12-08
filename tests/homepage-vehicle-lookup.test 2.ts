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
  assert.match(primaryNavigation, />\s*Makes\s*</);
  assert.match(primaryNavigation, /site-makes-dropdown/);
});

test("homepage composes the shared vehicle lookup over the existing hero image", () => {
  const page = readFileSync(resolve("app/page.tsx"), "utf8");
  assert.match(page, /garage-home-hero\.png\?v=garage-2/);
  assert.match(page, /<HomepageVehicleLookup makes=\{makes\} \/>/);
  assert.doesNotMatch(page, /HomepageGarageSummary|getHomepageSummary/);
});

test("homepage lookup routes VIN and model selections to canonical vehicle pages", () => {
  const lookup = readFileSync(resolve("components/home/HomepageVehicleLookup.tsx"), "utf8");
  assert.match(lookup, /router\.push\(`\/vehicle\/\$\{vin\}`\)/);
  assert.match(lookup, /router\.push\(`\/make\/\$\{selectedMake\.slug\}\/\$\{selectedModel\.slug\}`\)/);
  assert.match(lookup, /fetchCatalogModels\(\[makeId\]/);
  assert.match(lookup, /\^\[A-HJ-NPR-Z0-9\]\{17\}\$/);
});
