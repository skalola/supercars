import { auth } from "@/auth";
import { isCurrentAdmin } from "@/lib/auth/current-user";
import { getCatalogMakeOptions } from "@/lib/makes/catalog";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const session = await auth();
  const sessionUser = session?.user;
  const userId = sessionUser?.id;
  const slug = new URL(request.url).searchParams.get("slug")?.trim();
  if (!userId || !slug) return NextResponse.json({ signedIn: false });

  const [club, membership] = await Promise.all([
    prisma.carClub.findUnique({
      where: { slug },
      select: { id: true, creatorId: true },
    }),
    prisma.carClubMember.findFirst({
      where: { userId, club: { slug } },
      select: { id: true, status: true, role: true },
    }),
  ]);
  if (!club) return NextResponse.json({ signedIn: true, exists: false }, { status: 404 });

  const isAdmin = sessionUser?.role === "ADMIN" && await isCurrentAdmin(userId);
  const canModerate = Boolean(isAdmin || (membership?.status === "ACTIVE" && ["OWNER", "MODERATOR"].includes(membership.role)));
  const canInvite = Boolean(isAdmin || membership?.status === "ACTIVE");
  const [moderationClub, makeOptions] = canModerate ? await Promise.all([
    prisma.carClub.findUnique({
      where: { id: club.id },
      select: {
        id: true, name: true, city: true, state: true, visibility: true, description: true, logoUrl: true, creatorId: true,
        models: { select: { modelId: true, model: { select: { id: true, name: true, makeId: true } } }, orderBy: { createdAt: "asc" } },
        members: {
          where: { status: { in: ["ACTIVE", "PENDING"] } },
          select: { id: true, userId: true, role: true, status: true, user: { select: { name: true, username: true, email: true } } },
          orderBy: [{ status: "asc" }, { joinedAt: "asc" }],
          take: 500,
        },
      },
    }),
    getCatalogMakeOptions(),
  ]) : [null, null];

  return NextResponse.json({
    signedIn: true,
    exists: true,
    membership: membership ? { id: membership.id, status: membership.status, role: membership.role } : null,
    isCreator: club.creatorId === userId,
    canModerate,
    canInvite,
    inviterName: sessionUser?.name || sessionUser?.email || "A SUPERCAR DASH member",
    moderation: canModerate && moderationClub ? {
      club: {
        id: moderationClub.id, name: moderationClub.name, city: moderationClub.city, state: moderationClub.state, visibility: moderationClub.visibility,
        description: moderationClub.description, logoUrl: moderationClub.logoUrl, creatorId: moderationClub.creatorId,
      },
      members: moderationClub.members,
      models: moderationClub.models,
      makeOptions,
    } : null,
  }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
}
