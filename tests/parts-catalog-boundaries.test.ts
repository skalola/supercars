import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

test("part detail route delegates cached catalog reads", () => {
  const page = readFileSync(resolve("app/parts/[brandSlug]/[partSlug]/page.tsx"), "utf8");
  assert.match(page, /getPublicPartDetail\(brandSlug, partSlug\)/);
  assert.match(page, /getRelatedParts\(/);
  assert.doesNotMatch(page, /@\/lib\/prisma|@prisma\/client|prisma\./);
});

test("part detail persistence and cache policy stay in their module layers", () => {
  const query = readFileSync(resolve("modules/parts-catalog/application/public-part-detail-query.ts"), "utf8");
  const repository = readFileSync(resolve("modules/parts-catalog/infrastructure/part-detail-repository.ts"), "utf8");
  assert.doesNotMatch(query, /@\/lib\/prisma|@prisma\/client/);
  assert.match(repository, /prisma\.performancePart\.findFirst/);
  assert.match(repository, /prisma\.performancePart\.findMany/);
  assert.match(query, /\["public-part-detail-v2"\]/);
  assert.match(query, /\["public-related-parts-v2"\]/);
  assert.match(query, /revalidate: 60 \* 60, tags: \["parts-catalog"\]/);
});

test("part detail route composes focused presentation sections", () => {
  const page = readFileSync(resolve("app/parts/[brandSlug]/[partSlug]/page.tsx"), "utf8");
  const view = readFileSync(resolve("components/parts/detail/PartDetailPageView.tsx"), "utf8");
  assert.match(page, /<PartDetailPageView part={part} relatedParts={relatedParts} \/>/);
  for (const section of ["PartDetailHero", "PartDetailDashboard", "PartDetailOffers", "PartDetailRecommendations"]) {
    assert.match(view, new RegExp(`<${section}`));
  }
  assert.ok(page.split(/\r?\n/).length <= 60);
});
