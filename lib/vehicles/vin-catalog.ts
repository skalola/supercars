import { prisma } from "@/lib/prisma";
import { normalizeVehicleIdentity } from "@/modules/vehicle-resolution/application/resolve-vehicle";

export function normalizeVehicleText(value: string) {
  return normalizeVehicleIdentity(value);
}

export function vehicleNamesMatch(left: string, right: string) {
  const normalizedLeft = normalizeVehicleText(left);
  const normalizedRight = normalizeVehicleText(right);
  return normalizedLeft === normalizedRight || normalizedLeft.includes(normalizedRight) || normalizedRight.includes(normalizedLeft);
}

export async function findCatalogModel(makeName: string, decodedModelName: string) {
  const candidates = await findCatalogModelCandidates(makeName, decodedModelName);
  const decoded = normalizeVehicleText(decodedModelName);
  const exact = candidates.filter((model) => normalizeVehicleText(model.modelName) === decoded);
  if (exact.length === 1) return { id: exact[0].modelId, name: exact[0].modelName };
  return candidates.length === 1
    ? { id: candidates[0].modelId, name: candidates[0].modelName }
    : null;
}

export async function findCatalogModelCandidates(makeName: string, decodedModelName: string) {
  const make = await prisma.make.findFirst({
    where: {
      name: { equals: makeName, mode: "insensitive" },
    },
    select: {
      id: true,
      name: true,
      slug: true,
      models: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
    },
  });
  if (!make) return [];

  const decoded = normalizeVehicleText(decodedModelName);
  return make.models
    .filter((model) => {
      const catalog = normalizeVehicleText(model.name);
      return catalog === decoded || decoded.includes(catalog) || catalog.includes(decoded);
    })
    .map((model) => ({
      makeId: make.id,
      makeName: make.name,
      makeSlug: make.slug,
      modelId: model.id,
      modelName: model.name,
      modelSlug: model.slug,
    }));
}
