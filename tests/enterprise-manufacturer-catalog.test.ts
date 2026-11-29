import assert from "node:assert/strict";
import test from "node:test";
import {
  buildManufacturerCatalogV1,
  enterprisePublicCacheHeaders,
} from "../lib/enterprise/manufacturer-catalog";

test("manufacturer API projection exposes stable public fields without internal ids", () => {
  const response = buildManufacturerCatalogV1({
    name: "Ferrari",
    slug: "ferrari",
    logoUrl: "https://cdn.example/ferrari.svg",
    region: "Italy",
    models: [{
      name: "F80",
      slug: "f80",
      productionStartYear: 2025,
      productionEndYear: null,
      bodyStyle: "Coupe",
      category: "Hypercar",
      images: [{ url: "https://cdn.example/f80.jpg", type: "HERO" }],
    }],
  }, {
    slug: "ferrari",
    hostname: "ferrari.supercardash.com",
    displayName: "Ferrari",
    flagshipModelSlug: "f80",
    accent: "#ef1b24",
    enabled: true,
  });

  assert.deepEqual(response, {
    apiVersion: "v1",
    contract: { visibility: "PUBLIC", scopes: ["catalog:read"] },
    manufacturer: {
      name: "Ferrari",
      slug: "ferrari",
      region: "Italy",
      logoUrl: "https://cdn.example/ferrari.svg",
      hostname: "ferrari.supercardash.com",
      accent: "#ef1b24",
    },
    models: [{
      name: "F80",
      slug: "f80",
      production: { startYear: 2025, endYear: null },
      productionLabel: "2025 - present",
      bodyStyle: "Coupe",
      category: "Hypercar",
      heroImageUrl: "https://cdn.example/f80.jpg",
    }],
  });
  assert.equal(JSON.stringify(response).includes("id"), false);
  assert.equal(JSON.stringify(response).includes("owner"), false);
});

test("manufacturer API responses carry a bounded public cache contract", () => {
  assert.deepEqual(enterprisePublicCacheHeaders(), {
    "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
    "X-SupercarDash-API-Version": "v1",
    Vary: "Accept-Encoding",
  });
});
