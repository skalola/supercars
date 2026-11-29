# SupercarDash Modularity Baseline and Backlog

## Purpose

This baseline turns the modular-platform goal into a ratchet: legacy coupling may decrease, but new delivery-layer persistence imports and new oversized files fail tests. The baseline is architectural debt, not an approved final state.

Captured on November 29, 2026:

- 499 TypeScript and TSX production files under `app`, `components`, `lib`, and `modules`.
- 128 files import Prisma directly.
- 59 of those imports are in the delivery layer: 19 actions, 16 route handlers, 18 pages, one component, and five other app files.
- 27 files exceed 500 lines. The passport action controller, part-detail route, and parts-store explorer were removed from the large-file allowlist after their application and presentation boundaries were extracted.
- The original model and VIN route-page baseline was 426 lines each. Sprint 1 reduced them to 30 and 45 lines respectively by introducing application loaders and workspace renderers.

The machine-readable values and existing large-file allowlist live in `docs/modularity-baseline.json`. `tests/modular-architecture.test.ts` rejects regressions automatically.

## Dependency policy

```text
Next page / route / action controller
  -> application query or command
  -> domain policy / calculation
  -> repository or provider interface
  <- infrastructure adapter
  -> presentation projection
  -> React feature component
```

- Domain code cannot import React, Next.js, Prisma, app routes, or components.
- Presentation code cannot import Prisma.
- React components cannot introduce direct Prisma access.
- Direct Prisma access added to a module belongs under `infrastructure`.
- Existing delivery-layer Prisma imports are a burn-down list; their count cannot increase.
- A new production file cannot exceed 500 lines. Existing large files must shrink or disappear.
- The model and VIN pages cannot grow beyond their baseline while their loaders are extracted.

## Hotspot ownership and destination

| Current hotspot | Target modules | Planned sprint |
| --- | --- | --- |
| Model and VIN pages | `vehicle-workspace` application loaders and presentation page models | 1 |
| Vehicle workspace navigation and eager panels | URL tabs, widget registry, and supporting-data query plans delivered | 2 |
| Vehicle editor and passport actions | Ownership, service-history, passport profile, awards, parts-build, media, private-document, and service-booking commands delivered | 3 |
| Parts storefront and tuning UI | Part-detail query, repository, and reusable section components delivered; continue with storefront, tuning, fitment, supplier-offers, and affiliate-commerce boundaries | 4 |
| Garage tabs and owner summaries | `garage`, `ownership`, `trackers`, `owner-marketplace` | 5 |
| Clubs, meets, RSVP, and moderation | `clubs`, `meets`, `invitations`, `rsvp`, `location-privacy` | 6 |
| Admin pages and clients | domain-specific admin queries plus shared admin UI | 7 |
| Fulfillment service and pages | `fulfillment-request`, `partner-routing`, `delivery`, `fulfillment-audit` | 8 |
| Payment service and purchase actions | `checkout`, `deposits`, `payouts`, `refunds`, `webhooks` | 9 |
| Crawlers, market sources, and supplier refresh | `market-ingestion`, `inventory`, `supplier-discovery`, cache policy | 10 |
| Enterprise pilots | durable credentials, audit, rate limiting, then scoped domain APIs | 11 |

## Baseline interpretation

Line count is a warning signal, not a design by itself. A file is split around product responsibilities and stable contracts, not into arbitrary fragments. Likewise, an infrastructure repository may legitimately import Prisma; a component, domain policy, or public projection may not.

Each extraction sprint must update the baseline downward when it removes delivery-layer Prisma imports or large files. Raising a limit requires an explicit architectural explanation in the same change.
