import "server-only";
import { getCatalogVehicleModelDetails } from "@/lib/makes/catalog";
import type { AssistantVehicle } from "@/components/vehicles/AssistantVehicleSelector";

export type MechanicSearchParams = { modelId?: string; year?: string };

export async function getMechanicVehicleSeed({ modelId, year }: MechanicSearchParams, makeSlug?: string): Promise<AssistantVehicle | null> {
  if (typeof modelId !== "string" || !/^[a-z0-9_-]{1,80}$/i.test(modelId)) return null;
  const model = await getCatalogVehicleModelDetails(modelId);
  if (!model || (makeSlug && model.make.slug !== makeSlug)) return null;
  const modelYear = typeof year === "string" && /^\d{4}$/.test(year) ? Number(year) : 0;
  return {
    mode: "MODEL", make: model.make, model: { id: model.id, name: model.name, slug: model.slug },
    year: modelYear >= 1886 && modelYear <= new Date().getFullYear() + 1 ? modelYear : undefined,
  };
}
