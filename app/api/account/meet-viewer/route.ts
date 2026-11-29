import { auth } from "@/auth";
import { getCatalogMakeOptions } from "@/lib/makes/catalog";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { isCurrentAdmin } from "@/lib/auth/current-user";
import { canViewMeet, canViewMeetAddress } from "@/lib/community/access-policy";

export async function GET(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  const slug = new URL(request.url).searchParams.get("slug")?.trim();
  if (!userId || !slug) return NextResponse.json({ signedIn: false });

  const [meet, viewerRsvp] = await Promise.all([
    prisma.meet.findUnique({
      where: { slug },
      select: {
        id: true, hostId: true, status: true, visibility: true, exactAddress: true,
        club: { select: { members: { where: { userId }, select: { status: true }, take: 1 } } },
      },
    }),
    prisma.meetRsvp.findFirst({
      where: { userId, status: { not: "CANCELLED" }, meet: { slug } },
      select: { id: true, status: true },
    }),
  ]);
  if (!meet) return NextResponse.json({ signedIn: true, exists: false }, { status: 404 });

  const isHost = meet.hostId === userId;
  const isAdmin = session?.user?.role === "ADMIN" && await isCurrentAdmin(userId);
  const canView = canViewMeet({
    status: meet.status,
    visibility: meet.visibility,
    hostId: meet.hostId,
    rsvpStatus: viewerRsvp?.status,
    clubMembershipStatus: meet.club?.members[0]?.status,
    viewer: { userId, isAdmin },
  });
  if (!canView) return NextResponse.json({ signedIn: true, exists: false }, { status: 404 });
  const canViewExactAddress = Boolean(meet.exactAddress && canViewMeetAddress({
    hostId: meet.hostId,
    rsvpStatus: viewerRsvp?.status,
    viewerId: userId,
    isAdmin,
  }));
  const [garageVehicles, hostDetail, hostableClubs, makeOptions] = await Promise.all([
    meet.status === "COMPLETED" ? prisma.vehicle.findMany({
      where: { ownerId: userId, status: "CLAIMED" },
      select: { id: true, year: true, model: { select: { name: true, make: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" }, take: 50,
    }) : Promise.resolve([]),
    isHost ? prisma.meet.findUnique({
      where: { id: meet.id },
      select: {
        id: true, title: true, type: true, startsAt: true, capacity: true, city: true, state: true,
        locationName: true, locationDetail: true, exactAddress: true, description: true, visibility: true,
        allowedMakes: true, clubId: true, hostId: true, status: true,
        rsvps: {
          where: { status: { not: "CANCELLED" } },
          select: {
            id: true, userId: true, status: true,
            user: { select: { name: true, username: true, email: true } },
            vehicle: { select: { year: true, model: { select: { name: true, make: { select: { name: true } } } } } },
          },
          orderBy: { createdAt: "asc" }, take: 250,
        },
      },
    }) : Promise.resolve(null),
    isHost ? prisma.carClub.findMany({
      where: { status: "ACTIVE", OR: [{ creatorId: userId }, { members: { some: { userId, status: "ACTIVE", role: { in: ["OWNER", "MODERATOR"] } } } }] },
      orderBy: { name: "asc" }, select: { id: true, name: true, city: true, state: true },
      take: 100,
    }) : Promise.resolve([]),
    isHost ? getCatalogMakeOptions() : Promise.resolve([]),
  ]);

  return NextResponse.json({
    signedIn: true,
    isHost,
    exactAddress: canViewExactAddress ? meet.exactAddress : null,
    hasPrivateAddress: Boolean(meet.exactAddress),
    viewerRsvp: viewerRsvp ? { id: viewerRsvp.id, status: viewerRsvp.status } : null,
    garageVehicles,
    host: isHost && hostDetail ? {
      meet: { ...hostDetail, rsvps: undefined, startsAt: hostDetail.startsAt.toISOString() },
      attendees: hostDetail.rsvps,
      hostableClubs,
      makeOptions,
    } : null,
  }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
}
