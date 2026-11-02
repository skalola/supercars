"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  leaveClubAction,
  manageClubMemberAction,
  requestJoinClubAction,
  updateClubModelsAction,
  updateClubProfileAction,
} from "@/app/actions/clubs";
import type { MakeOption } from "@/lib/makes/catalog";
import { NAV_SESSION_EVENT, readCachedNavigationSession } from "@/components/site/navigation-session-cache";
import ClubConfirmButton from "./ClubConfirmButton";
import ClubEditModal from "./ClubEditModal";
import ClubInviteLink from "./ClubInviteLink";
import ClubLogoCropField from "./ClubLogoCropField";
import ClubModelSelector from "./ClubModelSelector";

type ViewerPayload = {
  signedIn: boolean;
  membership?: { id: string; status: string; role: string } | null;
  isCreator?: boolean;
  canModerate?: boolean;
  canInvite?: boolean;
  inviterName?: string;
  moderation?: {
    club: { id: string; name: string; city: string | null; state: string | null; visibility: string; description: string | null; logoUrl: string | null; creatorId: string };
    members: Array<{ id: string; userId: string; role: string; status: string; user: { name: string | null; username: string | null; email: string | null } }>;
    models: Array<{ modelId: string; model: { id: string; name: string; makeId: string } }>;
    makeOptions: MakeOption[];
  } | null;
};

const viewerRequests = new Map<string, Promise<ViewerPayload>>();

export function ClubViewerActions({ clubId, slug }: { clubId: string; slug: string }) {
  const viewer = useClubViewer(slug);
  return (
    <div className="club-detail-actions">
      {viewer?.signedIn ? (
        viewer.membership?.status === "ACTIVE" && !viewer.isCreator ? (
          <form action={leaveClubAction}><input type="hidden" name="clubId" value={clubId} /><button type="submit" className="meets-secondary-button">Leave Club</button></form>
        ) : viewer.membership?.status === "PENDING" ? (
          <span className="club-status-pill">Request Pending</span>
        ) : viewer.membership?.status === "ACTIVE" ? null : (
          <form action={requestJoinClubAction}><input type="hidden" name="clubId" value={clubId} /><button type="submit" className="meets-primary-button">Join Club</button></form>
        )
      ) : <Link href={`/login?returnTo=${encodeURIComponent(`/clubs/${slug}`)}`} className="meets-primary-button">Sign In to Join</Link>}
      <Link href={`/meets/host?club=${slug}`} className="meets-secondary-button">Host a Meet</Link>
    </div>
  );
}

export function ClubMemberControls({ clubId, clubName, slug }: { clubId: string; clubName: string; slug: string }) {
  const viewer = useClubViewer(slug);
  const moderation = viewer?.moderation;
  if (!viewer?.canInvite && !moderation) return null;
  const pending = moderation?.members.filter((member) => member.status === "PENDING") ?? [];
  const active = moderation?.members.filter((member) => member.status === "ACTIVE" && member.userId !== moderation.club.creatorId) ?? [];

  return (
    <>
      {viewer.canInvite ? <ClubInviteLink clubId={clubId} clubName={clubName} inviterName={viewer.inviterName || "SUPERCAR DASH member"} /> : null}
      {moderation ? (
        <ClubEditModal>
          <form action={updateClubProfileAction} className="club-form">
            <input type="hidden" name="clubId" value={clubId} />
            <div className="meets-panel-title"><span>Club Profile</span><strong>Edit Details</strong></div>
            <label><span>Club Name</span><input name="name" defaultValue={moderation.club.name} required /></label>
            <div className="club-form-grid">
              <label><span>City</span><input name="city" defaultValue={moderation.club.city || ""} required /></label>
              <label><span>State</span><input name="state" defaultValue={moderation.club.state || ""} maxLength={2} required /></label>
            </div>
            <label><span>Visibility</span><select name="visibility" defaultValue={moderation.club.visibility}><option value="PUBLIC">Public</option><option value="PRIVATE">Private Approval</option></select></label>
            <ClubLogoCropField initialLogoUrl={moderation.club.logoUrl} />
            <label><span>Description</span><textarea name="description" rows={4} defaultValue={moderation.club.description || ""} /></label>
            <button type="submit">Save Club</button>
          </form>
          <form action={updateClubModelsAction} className="club-form">
            <input type="hidden" name="clubId" value={clubId} />
            <div className="meets-panel-title"><span>Model Links</span><strong>Edit Makes & Models</strong></div>
            <ClubModelSelector makes={moderation.makeOptions} initialModels={moderation.models.map(({ model }) => model)} initialModelIds={moderation.models.map(({ modelId }) => modelId)} />
            <button type="submit">Save Models</button>
          </form>
          <section className="club-edit-section">
            <div className="meets-panel-title"><span>Members</span><strong>Requests & Roles</strong></div>
            <div className="club-moderation-list">
              {pending.map((member) => <MemberModerationRow key={member.id} member={member} pending />)}
              {active.map((member) => <MemberModerationRow key={member.id} member={member} />)}
            </div>
            {pending.length === 0 && active.length === 0 ? <p className="meet-empty-note">No membership actions pending.</p> : null}
          </section>
        </ClubEditModal>
      ) : null}
    </>
  );
}

function MemberModerationRow({ member, pending = false }: { member: NonNullable<ViewerPayload["moderation"]>["members"][number]; pending?: boolean }) {
  return (
    <div className="club-moderation-row">
      <div><strong>{member.user.name || member.user.username || member.user.email || "Member"}</strong><span>{pending ? "Pending approval" : member.role}</span></div>
      <form action={manageClubMemberAction}>
        <input type="hidden" name="memberId" value={member.id} />
        {pending ? <button type="submit" name="action" value="APPROVE">Approve</button> : null}
        <ClubConfirmButton name="action" value={pending ? "DECLINE" : member.role === "MODERATOR" ? "DEMOTE" : "PROMOTE"} message={pending ? "Decline this club request?" : member.role === "MODERATOR" ? "Demote this moderator to member?" : "Promote this member to moderator?"}>{pending ? "Decline" : member.role === "MODERATOR" ? "Demote" : "Promote"}</ClubConfirmButton>
        {!pending ? <ClubConfirmButton name="action" value="REMOVE" message="Remove this member from the club?">Remove</ClubConfirmButton> : null}
      </form>
    </div>
  );
}

function useClubViewer(slug: string) {
  const [viewer, setViewer] = useState<ViewerPayload | null>(null);
  useEffect(() => {
    function load() {
      let request = viewerRequests.get(slug);
      if (!request) {
        request = fetch(`/api/account/club-viewer?${new URLSearchParams({ slug })}`, { credentials: "same-origin", cache: "no-store" })
          .then(async (response) => response.ok ? response.json() as Promise<ViewerPayload> : { signedIn: true });
        viewerRequests.set(slug, request);
      }
      request.then(setViewer).catch(() => setViewer({ signedIn: true }));
    }
    if (readCachedNavigationSession()?.state.isSignedIn) load();
    function handleSession(event: Event) { if ((event as CustomEvent<{ isSignedIn: boolean }>).detail?.isSignedIn) load(); }
    window.addEventListener(NAV_SESSION_EVENT, handleSession);
    return () => window.removeEventListener(NAV_SESSION_EVENT, handleSession);
  }, [slug]);
  return viewer;
}
