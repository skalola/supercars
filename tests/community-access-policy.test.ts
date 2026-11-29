import assert from "node:assert/strict";
import test from "node:test";
import {
  canRsvpToMeet,
  canViewClub,
  canViewMeet,
  canViewMeetAddress,
} from "../lib/community/access-policy";

test("active club pages are public even when membership requires approval", () => {
  assert.equal(canViewClub({
    status: "ACTIVE",
    visibility: "PRIVATE",
    creatorId: "owner-1",
    membership: null,
    viewer: { userId: null },
  }), true);
});

test("invite-only meet pages remain public", () => {
  assert.equal(canViewMeet({
    status: "PUBLISHED",
    visibility: "INVITE_ONLY",
    hostId: "host-1",
    viewer: { userId: null },
  }), true);
});

test("invite-only RSVP requires an existing invitation authority", () => {
  const base = {
    visibility: "INVITE_ONLY",
    hostId: "host-1",
    viewerId: "viewer-1",
  };
  assert.equal(canRsvpToMeet(base), false);
  assert.equal(canRsvpToMeet({ ...base, clubMembershipStatus: "ACTIVE" }), true);
  assert.equal(canRsvpToMeet({ ...base, rsvpStatus: "INTERESTED" }), true);
  assert.equal(canRsvpToMeet({ ...base, isAdmin: true }), true);
});

test("exact meet address is limited to hosts, administrators, and confirmed attendees", () => {
  const base = { hostId: "host-1", viewerId: "viewer-1" };
  assert.equal(canViewMeetAddress(base), false);
  assert.equal(canViewMeetAddress({ ...base, rsvpStatus: "INTERESTED" }), false);
  assert.equal(canViewMeetAddress({ ...base, rsvpStatus: "GOING" }), true);
  assert.equal(canViewMeetAddress({ ...base, viewerId: "host-1" }), true);
  assert.equal(canViewMeetAddress({ ...base, isAdmin: true }), true);
});
