import assert from "node:assert/strict";
import test from "node:test";
import {
  countAffiliateClickRoutes,
  getAdminPartWhere,
  parseAffiliateClickRoute,
  publicReadyPartWhere,
} from "../lib/admin/part-filters";

test("admin part filters compose catalog facets, trust, and search", () => {
  const where = getAdminPartWhere({
    search: "brake",
    category: "Brakes",
    brand: "Brembo",
    status: "ACTIVE",
    trust: "PUBLIC_READY",
  });

  assert.ok(Array.isArray(where.AND));
  assert.equal(where.AND.length, 5);
  assert.equal(where.AND.includes(publicReadyPartWhere), true);
});

test("needs-review filtering remains the inverse of the public-ready contract", () => {
  assert.deepEqual(
    getAdminPartWhere({ search: "", category: "", brand: "", status: "", trust: "NEEDS_REVIEW" }),
    { AND: [{ NOT: publicReadyPartWhere }] },
  );
});

test("affiliate route parsing and counts share one canonical interpretation", () => {
  assert.deepEqual(parseAffiliateClickRoute("affiliate:ebay"), { type: "affiliate", source: "ebay" });
  assert.deepEqual(parseAffiliateClickRoute("source:owner"), { type: "source", source: "owner" });
  assert.deepEqual(parseAffiliateClickRoute("legacy"), { type: "unknown", source: "legacy" });
  assert.deepEqual(parseAffiliateClickRoute(null), { type: "unknown", source: null });
  assert.deepEqual(countAffiliateClickRoutes([
    { sourcePath: "affiliate:ebay" },
    { sourcePath: "affiliate:direct" },
    { sourcePath: "source:owner" },
    { sourcePath: null },
  ]), { affiliate: 2, source: 1 });
});
