"use client";

import { useEffect, useState } from "react";
import { addMeetPhotoAction, manageMeetRsvpAction, updateHostedMeetAction } from "@/app/actions/meets";
import { AllowedMakesDropdown } from "@/app/meets/AllowedMakesDropdown";
import { HostCancelMeetForm } from "@/components/meets/HostCancelMeetForm";
import type { MakeOption } from "@/lib/makes/catalog";
import { MEET_TYPE_OPTIONS, normalizeMeetType } from "@/lib/meets/meet-types";
import { NAV_SESSION_EVENT, readCachedNavigationSession } from "@/components/site/navigation-session-cache";

type ViewerMeet = {
  id: string; title: string; type: string; startsAt: string; capacity: number | null; city: string; state: string;
  locationName: string; locationDetail: string | null; exactAddress: string | null; description: string | null;
  visibility: string; allowedMakes: string; clubId: string | null; hostId: string; status: string;
};
type Attendee = {
  id: string; userId: string; status: string;
  user: { name: string | null; username: string | null; email: string | null };
  vehicle: { year: number | null; model: { name: string; make: { name: string } } } | null;
};
type MeetViewerPayload = {
  signedIn: boolean;
  isHost?: boolean;
  exactAddress?: string | null;
  hasPrivateAddress?: boolean;
  garageVehicles?: Array<{ id: string; year: number | null; model: { name: string; make: { name: string } } }>;
  host?: { meet: ViewerMeet; attendees: Attendee[]; hostableClubs: Array<{ id: string; name: string; city: string; state: string }>; makeOptions: MakeOption[] } | null;
};

const requests = new Map<string, Promise<MeetViewerPayload>>();

export function MeetHostCancel({ slug, meetId, meetTitle }: { slug: string; meetId: string; meetTitle: string }) {
  const viewer = useMeetViewer(slug);
  return viewer?.isHost ? <HostCancelMeetForm meetId={meetId} meetTitle={meetTitle} /> : null;
}

export function MeetPrivateLocation({ slug, publicLocation }: { slug: string; publicLocation: string }) {
  const viewer = useMeetViewer(slug);
  return (
    <>
      <p>{viewer?.exactAddress || publicLocation}</p>
      {viewer?.hasPrivateAddress ? <p className="meet-private-note">{viewer.exactAddress ? "Exact address visible to host and active RSVPs." : "Exact address unlocks after RSVP approval."}</p> : null}
    </>
  );
}

export function MeetHostTools({ slug }: { slug: string }) {
  const viewer = useMeetViewer(slug);
  const host = viewer?.host;
  if (!viewer?.isHost || !host) return null;
  const meet = host.meet;
  const csv = buildRosterCsv(host.attendees);
  return (
    <article id="host-tools" className="meet-host-tools-panel">
      <div className="meets-panel-title"><span>Host Console</span><strong>Edit Meet</strong></div>
      <form action={updateHostedMeetAction} className="meet-host-form is-compact">
        <input type="hidden" name="meetId" value={meet.id} />
        <div className="meet-host-grid">
          <label><span>Event Name</span><input name="title" defaultValue={meet.title} required /></label>
          <label><span>Format</span><select name="type" defaultValue={normalizeMeetType(meet.type)}>{MEET_TYPE_OPTIONS.map((type) => <option key={type} value={type}>{type}</option>)}</select></label>
          <label><span>Date & Time</span><input name="startsAt" type="datetime-local" defaultValue={formatDateTimeLocal(meet.startsAt)} required /></label>
          <label><span>Capacity</span><input name="capacity" type="number" min="1" defaultValue={meet.capacity || ""} /></label>
          <label><span>City</span><input name="city" defaultValue={meet.city} required /></label>
          <label><span>State</span><input name="state" defaultValue={meet.state} maxLength={2} required /></label>
          <label><span>Location Name</span><input name="locationName" defaultValue={meet.locationName} required /></label>
          <label><span>Location Privacy</span><select name="visibility" defaultValue={meet.visibility}><option value="PUBLIC">Public</option><option value="INVITE_ONLY">Invite Only</option></select></label>
          <label><span>Club</span><select name="clubId" defaultValue={meet.clubId || ""}><option value="">No club attached</option>{host.hostableClubs.map((club) => <option key={club.id} value={club.id}>{club.name} · {club.city}, {club.state}</option>)}</select></label>
        </div>
        <label><span>Public Location Note</span><input name="locationDetail" defaultValue={meet.locationDetail || ""} /></label>
        <label><span>Exact Address</span><input name="exactAddress" defaultValue={meet.exactAddress || ""} /></label>
        <label><span>Description</span><textarea name="description" rows={4} defaultValue={meet.description || ""} /></label>
        <AllowedMakesDropdown makes={host.makeOptions} defaultSelectedNames={parseAllowedMakes(meet.allowedMakes)} />
        <div className="meet-host-actions"><button type="submit">Save Changes</button></div>
      </form>
      <div id="attendees" className="meet-attendee-panel">
        <div className="meets-panel-title"><span>Roster</span><strong>Attendee Management</strong></div>
        {host.attendees.length > 0 ? <>
          <a className="meets-secondary-button" href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`} download={`${slug}-roster.csv`}>Export Roster</a>
          <div className="meet-attendee-list">{host.attendees.map((rsvp) => <div key={rsvp.id} className="meet-attendee-row">
            <div><strong>{rsvp.user.name || rsvp.user.username || rsvp.user.email || "Member"}</strong><span>{rsvp.vehicle ? `${rsvp.vehicle.year || ""} ${rsvp.vehicle.model.make.name} ${rsvp.vehicle.model.name}`.trim() : "No vehicle selected"}</span></div>
            <span className="meet-attendee-status">{formatStatus(rsvp.status)}</span>
            <form action={manageMeetRsvpAction}><input type="hidden" name="rsvpId" value={rsvp.id} /><button type="submit" name="action" value="GOING">Approve</button><button type="submit" name="action" value="WAITLISTED">Waitlist</button><button type="submit" name="action" value="REMOVE">Remove</button></form>
          </div>)}</div>
        </> : <p className="meet-empty-note">No attendees yet.</p>}
      </div>
    </article>
  );
}

export function MeetPhotoUpload({ slug, meetId, completed }: { slug: string; meetId: string; completed: boolean }) {
  const viewer = useMeetViewer(slug);
  if (!completed || !viewer?.signedIn) return null;
  return <form action={addMeetPhotoAction} className="meet-photo-form">
    <input type="hidden" name="meetId" value={meetId} />
    <label><span>Upload Photo</span><input type="file" name="photoFile" accept="image/jpeg,image/png,image/webp" /></label>
    <label><span>Vehicle</span><select name="vehicleId" defaultValue=""><option value="">No vehicle tag</option>{(viewer.garageVehicles || []).map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.year} {vehicle.model.make.name} {vehicle.model.name}</option>)}</select></label>
    <label className="meet-photo-caption-field"><span>Caption</span><input name="caption" maxLength={180} placeholder="Optional event note" /></label>
    <label className="meet-photo-url-field"><span>Photo URL</span><input type="url" name="photoUrl" placeholder="Optional fallback URL" /></label>
    <button type="submit">Add Photo</button>
  </form>;
}

function useMeetViewer(slug: string) {
  const [viewer, setViewer] = useState<MeetViewerPayload | null>(null);
  useEffect(() => {
    function load() {
      let request = requests.get(slug);
      if (!request) {
        request = fetch(`/api/account/meet-viewer?${new URLSearchParams({ slug })}`, { credentials: "same-origin", cache: "no-store" })
          .then(async (response) => response.ok ? response.json() as Promise<MeetViewerPayload> : { signedIn: true });
        requests.set(slug, request);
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

function formatDateTimeLocal(value: string) { const date = new Date(value); const pad = (part: number) => String(part).padStart(2, "0"); return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`; }
function parseAllowedMakes(value: string) { try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : []; } catch { return []; } }
function formatStatus(value: string) { return value.split("_").map((part) => part.charAt(0) + part.slice(1).toLowerCase()).join(" "); }
function buildRosterCsv(rows: Attendee[]) { const lines = rows.map((row) => [row.user.name || "", row.user.username || "", row.user.email || "", formatStatus(row.status), row.vehicle ? `${row.vehicle.year || ""} ${row.vehicle.model.make.name} ${row.vehicle.model.name}`.trim() : ""]); return [["Name", "Username", "Email", "Status", "Vehicle"], ...lines].map((line) => line.map((value) => `"${value.replace(/"/g, '""')}"`).join(",")).join("\n"); }
