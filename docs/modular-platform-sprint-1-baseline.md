# Modular Platform Sprint 1 Baseline

## Scope

This baseline covers the public model page and VIN-backed vehicle page before component extraction. It records the current responsibilities and request groups so later sprints can demonstrate that modularity did not add database or client-side overhead.

## Source Size Baseline

| File | Baseline lines | Primary responsibilities |
| --- | ---: | --- |
| `app/make/[slug]/[modelSlug]/page.tsx` | 696 | Route, metadata, catalog projection, market, maintenance, parts, and presentation |
| `app/vehicle/[vin]/page.tsx` | 1,058 | Route, metadata, vehicle query, visibility, market, service, maintenance, parts, and presentation |
| `app/vehicle/[vin]/MaintenanceIntelligence.tsx` | 954 | Recommendations, completion, location, shops, booking, modals, and presentation |
| `app/vehicle/[vin]/edit/VehicleEditorForm.tsx` | 1,134 | Vehicle passport editing and multiple feature forms |

These line counts are diagnostic baselines, not targets by themselves. A smaller file is useful only when responsibility and dependency direction improve.

## Model Page Read Groups

On a cold application-cache path, the model page orchestrates:

1. Model catalog and model media query
2. Applicable maintenance-rule query
3. Cached market-summary read
4. Cached recommended-offer-context query

The route also contains disabled listing projection code. Later extraction must not reactivate inventory queries accidentally.

## VIN Page Read Groups

The VIN page orchestrates:

1. Vehicle passport query with bounded nested media, service records, modifications, and installed parts
2. Applicable maintenance-rule query
3. Cached market-summary read
4. Compatible performance-parts query
5. Listing query
6. Available offer-context query when recommendations exist

Metadata may additionally read the active listing. React request memoization currently deduplicates the primary vehicle lookup within one render.

## Client Boundary Baseline

- The model page is primarily a server component with focused user-action islands.
- The VIN page is primarily a server component with vehicle user-state and owner-action islands.
- `MaintenanceIntelligence.tsx`, `VehicleEditorForm.tsx`, and navigation are major client-side concentration points.
- No new polling should be introduced during modularization.

## Privacy Baseline

- Model catalog and market summaries are public and shared-cache eligible.
- VIN-specific views may be public but must not be placed in a cross-user shared cache without a deliberate projection.
- `ownerId` is internal authorization data, never a presentation field.
- Owner management actions, document metadata/files, and non-transferable service costs are private.
- Transferable vehicle history must remain distinct from previous-owner documents and account data.

## Measurement Rules for Later Sprints

- Compare cold and warm query groups for the same model and VIN fixtures.
- Record server response size for overview and each new tab.
- Record client JavaScript size for the route before and after client-component splits.
- Confirm that inactive tabs do not trigger private queries, supplier refreshes, or polling.
- Treat any added database call or browser request as a regression unless it supports an explicitly approved capability.
