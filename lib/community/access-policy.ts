export type MembershipState = {
  status: string;
  role?: string | null;
} | null;

export type CommunityViewer = {
  userId: string | null;
  isAdmin?: boolean;
};

export function canViewClub(input: {
  status: string;
  visibility: string;
  creatorId: string;
  membership: MembershipState;
  viewer: CommunityViewer;
}) {
  if (input.status !== "ACTIVE") return false;
  // Club visibility controls join approval, not whether the club page is public.
  return true;
}

export function canViewMeet(input: {
  status: string;
  visibility: string;
  hostId: string;
  rsvpStatus?: string | null;
  clubMembershipStatus?: string | null;
  viewer: CommunityViewer;
}) {
  if (!["PUBLISHED", "FULL", "COMPLETED"].includes(input.status)) return false;
  // Invite-only meets remain discoverable. Invitation status gates RSVP and
  // the exact address, not the public event page.
  return true;
}

export function canRsvpToMeet(input: {
  visibility: string;
  hostId: string;
  rsvpStatus?: string | null;
  clubMembershipStatus?: string | null;
  viewerId: string;
  isAdmin?: boolean;
}) {
  if (input.visibility === "PUBLIC") return true;
  return Boolean(
    input.isAdmin
    || input.hostId === input.viewerId
    || (input.rsvpStatus && input.rsvpStatus !== "CANCELLED")
    || input.clubMembershipStatus === "ACTIVE",
  );
}

export function canViewMeetAddress(input: {
  hostId: string;
  rsvpStatus?: string | null;
  viewerId: string;
  isAdmin?: boolean;
}) {
  return Boolean(
    input.isAdmin
    || input.hostId === input.viewerId
    || input.rsvpStatus === "GOING",
  );
}
