import assert from "node:assert/strict";
import test from "node:test";
import { projectCatalogReadiness } from "../modules/vehicle-catalog/presentation/catalog-readiness";
import { projectPublicModelCatalogItem } from "../modules/vehicle-catalog/presentation/public-model-catalog";

test("public model catalog projection contains only reusable public fields", () => {
  assert.deepEqual(projectPublicModelCatalogItem({
    name: "F40",
    slug: "f40",
    productionStartYear: 1987,
    productionEndYear: 1992,
    bodyStyle: "Coupe",
    category: "Supercar",
    images: [{ url: "https://cdn.example/f40.jpg", type: "HERO" }],
  }), {
    name: "F40",
    slug: "f40",
    production: { startYear: 1987, endYear: 1992 },
    productionLabel: "1987 - 1992",
    bodyStyle: "Coupe",
    category: "Supercar",
    heroImageUrl: "https://cdn.example/f40.jpg",
  });
});

test("catalog readiness is derived without additional database reads", () => {
  assert.deepEqual(projectCatalogReadiness({
    modelCount: 2,
    imageCount: 2,
    completeCoreSpecCount: 2,
    descriptionCount: 2,
    specificMaintenanceCount: 1,
  }), {
    status: "READY",
    statusLabel: "Enterprise ready",
    modelCount: 2,
    imageCoveragePercent: 100,
    specificationCoveragePercent: 100,
    descriptionCoveragePercent: 100,
    hasMaintenanceIntelligence: true,
  });
});
