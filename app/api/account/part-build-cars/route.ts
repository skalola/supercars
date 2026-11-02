import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ garageCars: [] });

  const vehicles = await prisma.vehicle.findMany({
    where: { ownerId: userId, status: "CLAIMED" },
    select: {
      id: true, vin: true, year: true, trim: true, modelId: true,
      photos: { orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }], select: { filePath: true }, take: 1 },
      images: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }], select: { url: true }, take: 1 },
      model: {
        select: {
          name: true, makeId: true, make: { select: { name: true } },
          images: { orderBy: [{ type: "asc" }, { createdAt: "asc" }], select: { url: true }, take: 1 },
        },
      },
    },
    orderBy: [{ year: "desc" }, { createdAt: "desc" }], take: 25,
  });

  const garageCars = vehicles.map((vehicle) => ({
    id: vehicle.id,
    vin: vehicle.vin,
    label: [vehicle.year, vehicle.model.make.name, vehicle.model.name, vehicle.trim].filter(Boolean).join(" "),
    detail: `VIN ${vehicle.vin.slice(-6)}`,
    makeId: vehicle.model.makeId,
    modelId: vehicle.modelId,
    imageUrl: vehicle.photos[0]?.filePath || vehicle.images[0]?.url || vehicle.model.images[0]?.url || null,
  }));
  return NextResponse.json({ garageCars }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
}
