import { Suspense } from "react";
import { PartsTuningShop } from "@/components/parts/PartsTuningShop";
import { getPublicPartsStoreShell } from "@/lib/parts/storefront";
import { unstable_cache } from "next/cache";

export const revalidate = 86_400;

export default async function PartsPage() {
  const publicCatalog = await getPublicPartsStoreShellCached();

  return (
    <Suspense fallback={<div className="parts-page-loading">Loading parts workspace...</div>}>
      <PartsTuningShop
        categories={publicCatalog.categoryRows}
        brands={publicCatalog.brandRows}
        garageCars={[]}
        fitmentMakes={publicCatalog.fitmentMakes}
        fitmentModels={publicCatalog.fitmentModels}
      />
    </Suspense>
  );
}

const getPublicPartsStoreShellCached = unstable_cache(
  getPublicPartsStoreShell,
  ["public-parts-store-catalog-v3"],
  { revalidate: 86_400, tags: ["parts-catalog"] },
);
