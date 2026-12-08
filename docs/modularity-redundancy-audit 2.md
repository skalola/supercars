# Modularity and Redundancy Audit

Status: implementation audit captured on 2026-11-29 against `main`. This audit distinguishes intentional projections and lifecycle records from competing sources of truth. It does not authorize destructive schema consolidation.

## Executive decision

SupercarDash is a partially modularized monolith with a strong reusable vehicle-page foundation. The model page and VIN page are no longer duplicate page implementations: their route controllers are 30 and 45 lines and compose shared vehicle-workspace components, application queries, infrastructure repositories, and presentation projections. Part-detail and storefront presentation are also split into focused reusable components.

The application is not fully modular yet. Legacy fulfillment, payments, admin, garage, crawler, and action code still contains large mixed-responsibility files and repeated flow scaffolding. The database contains intentional parallel concepts, but several transitional pairs need an explicit canonical owner and retirement plan to prevent future dual writes.

No database table should be merged or removed solely because its columns resemble another table. History versus current projection, staged versus approved content, canonical product versus transient offer, and generic versus VIN-specific records are valid separations.

## Measured source baseline

| Measure | Result | Interpretation |
| --- | ---: | --- |
| Tracked TypeScript/TSX analyzed | 491 files | Excludes numbered loose copies and generated assets |
| Tracked source lines analyzed | 71,579 | Application source only |
| Detected clone groups | 39 | Minimum 12 lines / 80 tokens, after this batch's consolidation |
| Duplicated lines | 1,024 (1.43%) | Low globally, concentrated in a few legacy flows |
| Prisma models | 91 | Broad product surface, not automatically over-modeled |
| Direct Prisma import baseline | 128 files | Existing debt is guarded from increasing |
| React component Prisma exceptions | 1 | New component persistence access is blocked by tests |
| Model route controller | 30 lines | Thin controller achieved |
| VIN route controller | 45 lines | Thin controller achieved |
| Part-detail route controller | 54 lines | Thin controller achieved |

The clone percentage is low enough that broad abstraction would add more indirection than value. Refactors should target repeated business boundaries or state transitions, not small coincidental syntax matches.

## Frontend modularity assessment

### Strong and reusable

- `components/vehicle-workspace` owns shared model/VIN composition, URL-addressable workspace navigation, identity, service, maintenance, market, build, and recommended-parts panels.
- `modules/vehicle-workspace` separates application orchestration, infrastructure reads, domain visibility, and presentation mapping.
- Model and VIN routes select context-specific data but render the same workspace language.
- Manufacturer subdomains resolve shared catalog/workspace behavior rather than maintaining manufacturer-specific page copies.
- `components/parts/detail` separates hero, dashboard, offers, recommendations, shared primitives, and formatting.
- `components/parts/storefront` separates controls, results, presentation mapping, and types.
- Architecture tests prevent new Prisma imports in React components, new module persistence outside `infrastructure`, larger vehicle controllers, and new oversized production files.

### Remaining frontend debt

| Area | Evidence | Decision |
| --- | --- | --- |
| Vehicle editor | `VehicleEditorForm.tsx` is 1,134 lines | Split by profile, media, service, build, awards, and document forms while keeping one VIN authorization boundary |
| Admin clients | Three admin clients are 881–1,091 lines | Extract shared admin tables, filters, mutation feedback, pagination, and status controls; keep domain-specific columns/configuration |
| Purchase flow | `PurchaseWizard.tsx` is 870 lines | Split state machine/controller from step views; do not create separate business rules in UI |
| Garage | `GarageTabs.tsx` and `GaragePartListings.tsx` contain repeated card/section patterns | Extract view models and focused tab panels; keep data reads out of components |
| Fulfillment pages | buyer/partner/token pages share large presentation blocks | Build a shared fulfillment shell and role-specific projections before consolidating markup |
| Legacy part tuning | `PartsTuningShop.tsx` remains 685 lines | Continue moving selection, fitment, offer, and build panels into existing parts modules |

The correct target is not one universal dashboard component. Reuse stable layout and interaction primitives while each intelligence component owns one prepared view model.

## Backend modularity assessment

### Strong boundaries

- `modules/*/{domain,application,infrastructure,presentation}` establishes dependency direction for newly modularized domains.
- Vehicle workspace, ownership, service intelligence, maintenance, media, documents, parts/build, and mechanic intelligence expose focused application/domain contracts.
- Existing tests ensure module domain/presentation code does not import framework or database infrastructure.
- Cache and query planning distinguish public model data, public VIN projections, and private owner state.

### Remaining backend debt

| Area | Evidence | Risk | Refactor boundary |
| --- | --- | --- | --- |
| Fulfillment | `lib/fulfillment/service.ts` is 2,164 lines; accept/decline routes repeat substantial parsing and response flow | State transition drift, inconsistent authorization and notifications | Extract one decision command and route adapter; preserve explicit accept/decline domain events |
| Payments | `lib/payments/payment-service.ts` is 1,127 lines with repeated checkout/event handling | Financial regression | Separate checkout intents, settlement, refunds, provider adapter, and webhook idempotency |
| Admin parts | action/page/client files repeat filter and mutation scaffolding | Divergent admin behavior | Reuse existing part-filter contract and add application commands/read models |
| Market ingestion | crawler and connector implementations repeat normalization/error wrappers | Source behavior drift | Shared connector result and bounded ingestion runner; source adapters retain source-specific parsing |
| Garage reads | queries live in `app/garage` and `lib/garage` with direct Prisma access | Route/data coupling | Move read models into a garage module infrastructure layer incrementally |
| Direct persistence | baseline permits 128 direct Prisma imports | Persistence spreads across routes/actions/lib | Reduce by domain; never “fix” this with a generic repository that merely mirrors Prisma |

## Database overlap assessment

### Intentional separation to retain

| Models | Why both exist | Canonical rule |
| --- | --- | --- |
| `ModelImageCandidate` / `ModelImage` | Staging and review versus approved model media | Candidates are discovery evidence; only approved `ModelImage` is public catalog media |
| `PartCatalogReference` / `PartOffer` / `PerformancePart` | Source evidence, transient commerce, and canonical product identity | Offers cannot create canonical identity without reviewed reference/identifier evidence |
| `MarketSale` / `MarketSnapshot` / `MarketModelSummary` | Event facts, historical aggregates, and current cached projection | Sales are immutable facts; snapshots are time series; summary is rebuildable current state |
| `ModelEngineeringEvidence` / `ModelEngineeringProfile` | Field evidence versus resolved configuration projection | Evidence supports profile values; profile is not a second independent source |
| `ServiceRecord` / `MaintenanceRule` | Work performed versus work recommended | Missing service record is not proof that rule work was missed |
| `VehicleOwnership` / `Vehicle.ownerId` | Transfer history versus current authorization projection | Ownership rows are history; `ownerId` is the synchronized current pointer |
| `PartOfferProvider` / `CatalogReferenceSource` | Commerce provider versus technical/reference source | Commercial availability never establishes technical fitment by itself |

### Transitional overlap requiring containment

| Models | Current distinction | Required action |
| --- | --- | --- |
| `VehicleImage` / `VehiclePhoto` | Legacy/imported vehicle images versus owner-managed ordered photos | Declare `VehiclePhoto` canonical for owner media; adapt legacy images into public projection; prohibit new feature writes to `VehicleImage` before migration |
| `VehicleModification` / `VehicleInstalledPart` | Legacy free-form modification versus normalized installed build item | Keep legacy row only as migration/audit link through `legacyModificationId`; new commands write normalized installed parts |
| `ModelSpec` / `ModelEngineeringProfile` | Display strings versus typed/evidenced engineering values | Treat `ModelSpec` as legacy display fallback; new engineering facts enter the evidenced profile |
| `PartCompatibility` / `ModelPartApplicability` / `PartApplicabilityOverride` | Product fitment, model-component applicability, and explicit exclusion/override | Keep all three levels, but resolve through one applicability service and prohibit UI-specific fitment logic |
| `UserPartListingFitment` / canonical part fitment | Seller-declared listing applicability versus reviewed catalog applicability | Never promote seller declarations into canonical fitment without independent evidence |
| Vehicle fields / `VehicleProfile` | Decoded/static identity plus owner-maintained profile | Vehicle owns decoded/configuration facts; profile owns mutable owner presentation such as colors, mileage, and notes until a deliberate field migration |

### Database changes not justified now

- No separate graph database.
- No generic `Entity`, `Metadata`, or polymorphic JSON table replacing typed domain tables.
- No merge of offers into canonical parts.
- No merge of maintenance rules into service history.
- No deletion of legacy transitional tables until reads, writes, row counts, and migration behavior are measured.
- No new source registry tables until the Mechanic Intelligence fixture and licensing gates approve them.

## Confirmed redundancy removed in this batch

`app/actions/passport.ts` and `app/actions/media.ts` previously copied the same session lookup, claimed-owner authorization, and vehicle/garage revalidation sequence. They now share `app/actions/claimed-vehicle-action-context.ts`.

This is an appropriate abstraction because the duplicated code represents one security and cache-consistency boundary. It does not merge the distinct passport and media commands.

## Numbered loose-copy finding

The working directory contains 72 untracked files with names such as `page 2.tsx`:

- 54 are byte-for-byte copies of their canonical file.
- 18 differ from the canonical file and appear to be older or alternate snapshots.
- They are not tracked, are skipped by current architecture scans, and normal Next route filenames do not select them.

They still create accidental-edit, search-noise, and review risk. They were preserved because untracked files are user-owned. After explicit approval, archive the 18 divergent copies outside the repository and remove all numbered copies from the working tree. Do not commit them or silently add a broad ignore rule that could hide future accidental duplicates.

## Ordered cleanup plan

1. **Loose copies:** review/archive divergent numbered files, then remove exact numbered copies.
2. **Vehicle media and build containment:** add architecture tests preventing new writes to legacy `VehicleImage` and `VehicleModification` entry points.
3. **Fulfillment route duplication:** consolidate accept/decline transport scaffolding around one tested decision command.
4. **Fulfillment presentation:** create a shared shell with buyer/partner projections.
5. **Vehicle editor:** split the 1,134-line client by domain without adding network requests.
6. **Garage module:** move direct page queries into application/read-model boundaries.
7. **Payments:** separate provider transport from checkout, settlement, refund, and webhook policies with regression fixtures.
8. **Admin clients:** extract common table/form primitives only after view-model contracts are stable.
9. **Market connectors:** unify ingestion result/error/checkpoint contracts while retaining source parsers.
10. **Schema retirement audit:** measure live reads/writes and row counts before planning additive migrations or table retirement.

Each batch must keep query count, browser requests, Neon writes, Vercel work, authentication, admin tools, and current consumer behavior at or below baseline unless an approved capability requires otherwise.

## Acceptance criteria for “fully modular”

- Route/page files validate input, obtain viewer context, call application use cases, and render prepared view models.
- React components contain no persistence or provider access.
- Business rules have one domain owner and are reused across consumer, admin, and enterprise delivery.
- Prisma access lives in infrastructure/read adapters except a shrinking documented migration baseline.
- Each transitional database pair has one canonical writer and a tested projection/migration path.
- No significant clone group represents duplicated authorization, state transition, financial, fitment, or cache policy.
- Large files are state-machine orchestrators or generated/static data only; mixed presentation/business/persistence files are eliminated.
- Shared components reduce duplication without becoming option-heavy universal components.
- Inactive tabs and panels do not trigger private reads, supplier calls, polling, or duplicated queries.
- Architecture and regression tests prevent dependency-direction and duplication regressions.
