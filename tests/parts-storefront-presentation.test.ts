import assert from "node:assert/strict";
import test from "node:test";
import { getProductBadge, isCleanBrandLogo, sortShopCategories } from "../components/parts/storefront/presentation";
import { readFileSync } from "node:fs";

test("parts storefront category ordering follows the automotive system sequence", () => {
  const categories = [
    { id: "w", name: "Wheels", slug: "wheels-tires", iconUrl: "", partCount: 1 },
    { id: "e", name: "Engine", slug: "engine", iconUrl: "", partCount: 1 },
    { id: "m", name: "Maintenance", slug: "maintenance-service", iconUrl: "", partCount: 1 },
  ];
  assert.deepEqual(sortShopCategories(categories).map((category) => category.id), ["m", "e", "w"]);
  assert.deepEqual(categories.map((category) => category.id), ["w", "e", "m"]);
});

test("parts storefront only displays reviewed transparent brand logos", () => {
  assert.equal(isCleanBrandLogo("/logo.svg", "TRANSPARENT", false), true);
  assert.equal(isCleanBrandLogo("/logo.svg", "WHITE", false), false);
  assert.equal(isCleanBrandLogo("/logo.svg", "TRANSPARENT", true), false);
  assert.equal(isCleanBrandLogo("/parts/placeholders/brand/acme.svg", "TRANSPARENT", false), false);
});

test("product badges retain their established priority", () => {
  assert.equal(getProductBadge(0), "New");
  assert.equal(getProductBadge(5), "Top Rated");
  assert.equal(getProductBadge(3), "Hot");
  assert.equal(getProductBadge(1), "Featured");
});

test("parts storefront consumers use focused presentation modules", () => {
  const offerList = readFileSync("components/parts/PartOfferList.tsx", "utf8");
  const selector = readFileSync("components/parts/PartTypeCategorySelector.tsx", "utf8");
  const tuningShop = readFileSync("components/parts/PartsTuningShop.tsx", "utf8");
  assert.doesNotMatch(offerList, /from ["'].\/PartsStoreExplorer["']/);
  assert.doesNotMatch(selector, /PartsStoreExplorer/);
  assert.doesNotMatch(tuningShop, /from ["'].\/PartsStoreExplorer["']/);
});
