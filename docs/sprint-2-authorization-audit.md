# Sprint 2 authorization and ownership audit

## Access policy

- Club pages are public. A club's `visibility` value controls membership approval, not page visibility.
- Published, full, and completed meet pages are public, including invite-only meets.
- Invite-only meet participation is limited to the host, an administrator, an existing non-cancelled invite/RSVP, or an active member of the linked club.
- Exact meet addresses are returned only to the host, a current administrator, or a confirmed (`GOING`) attendee. Interested and anonymous viewers receive only the public location.
- Private account and organizer responses remain uncached (`private, no-store`) and are never placed in shared route caches.

## VIN ownership and private documents

- `VehicleOwnership` records preserve ownership periods without replacing permanent vehicle history.
- Each new private vehicle document is attributed to the uploading owner. Vehicle management and download queries filter on that owner, so a later VIN claimant cannot inherit a previous owner's documents.
- Existing documents are attributed to the owner at migration time. Documents without a resolvable owner remain inaccessible to ordinary users and retain the administrator recovery path.
- Releasing ownership removes the seller's active vehicle listing, cancels its pending purchases, and cancels unsettled fulfillment requests before another owner can transact against stale authority.
- Purchase creation and deposit checkout both revalidate listing state, validation state, price state, claimed vehicle state, and current seller ownership.
- Removing a saved model from the dream garage no longer releases a separately claimed VIN.

## Upload audit

Public upload callers are restricted to display images: vehicle photos, meet photos, club logos, profile images, and user-part listing images. They pass through image MIME validation and image optimization. Vehicle documents use private Vercel Blob storage (or mode `0600` local storage), are served only through an authenticated authorization route, and carry `private, no-store` response headers. Legacy public document paths remain readable only after the same owner/admin authorization check so existing records are not broken.

## Database and function cost

Representative logical Prisma-call counts were reviewed before and after the change:

| Flow | Before | After | Notes |
| --- | ---: | ---: | --- |
| Public cached meet detail | 1 on cache miss | 1 on cache miss | No session or membership read was added. |
| Public RSVP mutation | 3 reads | 3 reads | Existing RSVP is fetched in parallel with the meet; no polling was added. |
| Invite-only club RSVP mutation | 3 reads | 4 reads | One indexed membership authority read is added only to this mutation. |
| Signed-in meet viewer | 2 top-level reads | 2 top-level reads | Membership status is selected with the meet; current-admin verification is conditional on an admin session claim. |
| Owner passport edit | 1 vehicle read | 1 vehicle read | Document owner filtering is part of the existing read. |
| Document download | 1 metadata read | 1 metadata read | Authorization changed from current vehicle owner to document owner. |

Ownership-history and reconciliation writes occur only on explicit claim/release mutations. No session polling, public-request supplier work, new dependency, or infrastructure service was introduced.

## Verification

- Prisma schema format, client generation, and validation passed.
- All 50 migrations, including the additive ownership migration, applied successfully to a new local PostgreSQL database.
- 294 unit tests passed.
- 15 Chromium regression tests passed against synthetic fixtures in a local-only database.
- Critical lint passed.
- Production build and TypeScript checks passed.

## Remaining risks

- Legacy public document objects cannot be made physically private without a storage migration; access through SupercarDash is authorized, but any previously disclosed raw public object URL may still work at the storage provider.
- Membership approval and explicit invitation are represented by the existing club membership and RSVP records. A future standalone invitation model should be incorporated into the same policy if one is introduced.
- Ownership reconciliation intentionally cancels only pending purchases and unsettled fulfillment. Completed financial records remain permanent and must continue through the existing administrative workflows.
