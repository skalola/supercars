import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/auth";
import { prisma } from "@/lib/prisma";
import { databaseIdSchema } from "@/lib/validation/common-inputs";

export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsedClubId = databaseIdSchema.safeParse(request.nextUrl.searchParams.get("clubId")?.trim());
  if (!parsedClubId.success) return NextResponse.json({ error: "Invalid club" }, { status: 400 });

  const club = await prisma.carClub.findUnique({
    where: { id: parsedClubId.data },
    select: {
      creatorId: true,
      members: {
        where: { status: "ACTIVE" },
        select: {
          userId: true,
          user: { select: { name: true, username: true, email: true } },
        },
        orderBy: { joinedAt: "asc" },
        take: 100,
      },
    },
  });
  if (!club) return NextResponse.json({ error: "Club not found" }, { status: 404 });

  return NextResponse.json(
    { members: club.members.filter((member) => member.userId !== club.creatorId) },
    { headers: { "Cache-Control": "private, no-store, max-age=0" } },
  );
}
