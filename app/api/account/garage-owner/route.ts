import { auth } from "@/auth";
import { getGaragePartListings, getGaragePartSellerContext } from "@/lib/parts/user-part-marketplace";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  const username = new URL(request.url).searchParams.get("username")?.trim();
  if (!userId || !username) return NextResponse.json({ isOwner: false });

  const owner = await prisma.user.findFirst({
    where: { id: userId, username },
    select: { id: true },
  });
  if (!owner) return NextResponse.json({ isOwner: false });

  const [partListings, partCatalog] = await Promise.all([
    getGaragePartListings(owner.id, true),
    getGaragePartSellerContext(owner.id),
  ]);
  return NextResponse.json(
    { isOwner: true, partListings, partCatalog },
    { headers: { "Cache-Control": "private, no-store, max-age=0" } },
  );
}
