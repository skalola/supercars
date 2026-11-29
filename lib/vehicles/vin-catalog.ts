import { prisma } from "@/lib/prisma";

export function normalizeVehicleText(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(spider|spyder|coupe|convertible|roadster|sedan|awd|rwd|fwd)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function vehicleNamesMatch(left: string, right: string) {
  const normalizedLeft = normalizeVehicleText(left);
  const normalizedRight = normalizeVehicleText(right);
  return normalizedLeft === normalizedRight || normalizedLeft.includes(normalizedRight) || normalizedRight.includes(normalizedLeft);
}

export async function findCatalogModel(makeName: string, decodedModelName: string) {
  const make = await prisma.make.findFirst({
    where: {
      name: { equals: makeName, mode: "insensitive" },
    },
    select: {
      models: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });
  if (!make) return null;

  const decoded = normalizeVehicleText(decodedModelName);
  return (
    make.models.find((model) => normalizeVehicleText(model.name) === decoded) ||
    make.models.find((model) => {
      const catalog = normalizeVehicleText(model.name);
      return decoded.includes(catalog) || catalog.includes(decoded);
    }) ||
    null
  );
}
