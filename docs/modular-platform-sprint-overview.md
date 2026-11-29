# SupercarDash Modular Platform Sprint Overview

The current implementation and redundancy findings are tracked in [`modularity-redundancy-audit.md`](modularity-redundancy-audit.md).

## Objective

Evolve SupercarDash into a modular monolith with reusable backend domains and frontend feature modules. Preserve the existing model pages, VIN passports, authentication, manufacturer subdomains, admin tools, Stripe, eBay, caching, and privacy controls while reducing large route and component files.

The first product focus is the car page system. A model page and a VIN page should use the same vehicle workspace and intelligence modules. The difference is context:

- A model page presents public, model-level intelligence.
- A VIN page adds vehicle-specific, ownership, mileage, service, document, build, listing, and private management context.
- Manufacturer subdomains apply branding and navigation configuration without creating separate page implementations.

## Current State

### Shared site frame

The root layout already provides a global header, main content slot, and footer. The header currently contains brand selection, navigation, session state, garage menus, account menus, and mobile behavior in one client component.

### Model page

`app/make/[slug]/[modelSlug]/page.tsx` currently owns:

- Catalog loading and not-found decisions
- Model hero and gallery shaping
- Model specifications and model passport
- Model family and variant history
- Market summary and pricing history
- Model-level maintenance guidance
- Recommended parts
- Listing preparation, although inventory display is currently disabled
- SEO and structured data
- Most presentation markup

### VIN page

`app/vehicle/[vin]/page.tsx` currently owns:

- Vehicle and ownership data selection
- Public/private visibility decisions
- Hero and gallery shaping
- Vehicle passport
- Market intelligence
- Service-record presentation
- Maintenance health calculations
- Installed parts and manual modifications
- Recommended parts
- Listing and transaction context
- SEO and structured data
- Most presentation markup

`MaintenanceIntelligence.tsx` separately combines maintenance recommendations, service completion, location access, service-shop discovery, booking forms, booking submission, and multiple modal views.

## Target Architecture

### Request flow

```text
Next.js route/page
  -> controller or page loader
  -> application query/command
  -> domain service and authorization policy
  -> repository interface
  -> Prisma/provider adapter
  -> view-model projection
  -> vehicle workspace modules
```

Pages and route handlers act as controllers. They validate route input, establish viewer context, invoke one application query, and render a view model. They do not contain pricing calculations, maintenance policy, ownership decisions, or raw Prisma selects.

### Backend module convention

```text
modules/
  vehicle-catalog/
    domain/
    application/
    infrastructure/
    presentation/
  vehicle-passport/
  ownership/
  service-history/
  maintenance/
  market-intelligence/
  parts-and-modifications/
  inventory/
  community/
  fulfillment/
  manufacturers/
```

Each module may contain:

- `domain/`: policies, value objects, domain types, and pure calculations
- `application/`: queries, commands, use cases, and orchestration
- `infrastructure/`: Prisma repositories and external provider adapters
- `presentation/`: public/private projections and route-facing view models

Prisma remains shared infrastructure, but direct Prisma access is gradually restricted to repository and query-adapter files. No new database service or microservice is required.

### Frontend module convention

```text
components/
  ui/
    Button.tsx
    Card.tsx
    Dialog.tsx
    EmptyState.tsx
    Field.tsx
    Pagination.tsx
    StatusBadge.tsx
    Tabs.tsx
  layout/
    SiteShell.tsx
    PrimaryNavigation.tsx
    MobileNavigation.tsx
    AccountNavigation.tsx
    SiteFooter.tsx
  vehicle-workspace/
    VehicleWorkspace.tsx
    VehicleHero.tsx
    VehicleStatStrip.tsx
    VehicleWorkspaceNav.tsx
    VehicleTabShell.tsx
    VehicleWidgetGrid.tsx
  vehicle-intelligence/
    identity/
    history/
    market/
    service/
    maintenance/
    parts/
    ownership/
    documents/
```

Shared UI components remain visually generic. Vehicle components understand vehicle concepts. Intelligence modules own one product responsibility and receive prepared view models rather than raw Prisma results.

## Reusable Vehicle Workspace

### Context model

```ts
type VehicleWorkspaceContext =
  | {
      kind: "MODEL";
      model: ModelIdentityView;
      viewer: PublicViewerContext;
    }
  | {
      kind: "VIN";
      model: ModelIdentityView;
      vehicle: VehiclePassportView;
      viewer: VehicleViewerContext;
    };
```

The model context supplies standard specifications, history, market data, maintenance rules, parts fitment, and public inventory. The VIN context inherits those capabilities and overlays mileage, ownership, service records, documents, modifications, listings, and management actions.

### Page composition

```text
SiteShell
  PrimaryNavigation
  VehicleWorkspace
    VehicleHero
    VehicleStatStrip
    VehicleWorkspaceNav
    VehicleTabShell
      OverviewTab
      ServiceTab
      MarketTab
      BuildTab
      HistoryTab
    VehicleWidgetGrid
  SiteFooter
```

Navigation and footer stay site-wide. The vehicle workspace navigation is local to the current model or VIN and may render as horizontal tabs on desktop and a compact selector on mobile.

Tabs should be URL-addressable so content can be linked and browser navigation works:

- Model: `/make/ferrari/f40?view=market`
- VIN: `/vehicle/{vin}?view=service`

Do not load every private or expensive tab eagerly. The overview may contain compact server-rendered summaries. Full tab content can load when selected, using the same domain query and projection rather than duplicating business logic.

## Intelligence Module Boundaries

### Identity and passport

Owns:

- Make, model, variant, production years, specifications, and engineering profile
- VIN-safe decoded attributes for a specific vehicle
- Hero media, attribution, status, and public identity

Does not own service records, pricing, or ownership management.

### Vehicle history

Owns:

- Model history and variant timeline on model pages
- Transferable VIN history, awards, notable events, and provenance on VIN pages
- Public/private event projection

Previous-owner documents, private notes, and contact information remain outside transferable history.

### Service intelligence

Owns factual service activity:

- Service records
- Service documents visible to the current viewer
- Service provider attribution
- Record creation and correction commands
- Service booking status

Service intelligence answers: **What work happened?**

### Maintenance intelligence

Owns calculated guidance:

- Applicable maintenance rules
- Due/overdue/upcoming calculations
- Maintenance health score
- Recommended next service
- Mileage and time-based projections

Maintenance intelligence answers: **What should happen next?** It consumes service-history summaries but does not render or mutate raw service records.

### Market intelligence

Owns:

- Market range
- Average asking price
- Recent sold comparables
- Supply and listing counts
- Price trend and history
- Freshness and source disclosure

Model pages show model-level market intelligence. VIN pages may add vehicle-specific valuation adjustments later, but must not invent a VIN valuation without evidence.

### Parts and build intelligence

Owns:

- Compatible parts and fitment evidence
- Installed parts
- Manual modifications
- Build sheet
- Performance deltas
- Recommended next parts
- Affiliate offer presentation

### Ownership and documents

Owns:

- Current viewer relationship to the vehicle
- Claim and transfer state
- Owner management actions
- Private document access
- Public versus owner projections

This module must remain isolated from shared public caches.

## Widget Contract

Dashboard cards should use a common contract rather than being hard-coded into one large page:

```ts
type VehicleWidget = {
  id: string;
  title: string;
  status?: string;
  priority: number;
  visibility: "PUBLIC" | "MEMBER" | "OWNER" | "ADMIN";
  size: "SMALL" | "MEDIUM" | "LARGE";
  content: React.ReactNode;
};
```

The initial widget registry is code-defined, not database-driven. This avoids a generic page-builder system while allowing model and VIN pages to select and order reusable modules.

```text
Model workspace widgets
  Identity, model history, market, maintenance guide, compatible parts

VIN workspace widgets
  Identity, vehicle history, market, service records, maintenance,
  build sheet, documents, ownership actions
```

## Sprint Plan

### Sprint 1 — Architecture foundation and contracts

Goal: establish conventions without changing visible behavior.

- Add module dependency rules and naming conventions.
- Define model and VIN workspace view-model contracts.
- Inventory every model/VIN data field and classify it as public, member, owner, or admin.
- Extract pure formatting and calculation logic from route pages.
- Add architecture tests preventing presentation modules from importing Prisma.
- Record current query counts and rendered sections as the regression baseline.

Exit criteria:

- Existing pages render unchanged.
- View models have explicit privacy classifications.
- No new database queries or client polling.

### Sprint 2 — Shared site and workspace layout

Goal: separate global navigation, main content framing, footer, and vehicle-local navigation.

- Split `SiteHeader` into primary, mobile, manufacturer, garage, and account navigation components.
- Introduce `SiteShell` and a consistent main-content container.
- Keep `SiteFooter` independent and reusable.
- Add `VehicleWorkspace`, hero, stat strip, local navigation, tab shell, and widget grid.
- Preserve current URLs, metadata, manufacturer branding, and session behavior.

Exit criteria:

- Header/session browser regressions remain green.
- Model and VIN pages share the workspace shell.
- No feature data is moved into client-global state.

### Sprint 3 — Identity, history, and passport modules

Goal: move common model/VIN identity presentation out of route files.

- Create model and VIN identity projections.
- Extract hero, gallery, passport, specification, model family, and vehicle history modules.
- Keep model-level history separate from VIN-transferable history.
- Centralize media attribution and safe fallback behavior.

Exit criteria:

- Route pages no longer construct specification arrays or gallery projections.
- The same identity components work with model and VIN context where appropriate.

### Sprint 4 — Service and maintenance separation

Goal: establish the factual-record versus recommendation boundary.

- Extract service-record queries, commands, policies, and projections.
- Build a focused `ServiceRecordsPanel`.
- Extract maintenance rule evaluation and health calculations into the maintenance domain.
- Split maintenance recommendations, service completion, shop selection, and booking dialogs.
- Eliminate custom browser events between vehicle service components.

Exit criteria:

- Service records and maintenance recommendations are separate modules.
- Booking behavior remains unchanged.
- Owner-only mutations remain server-authorized.

### Sprint 5 — Market intelligence module

Goal: provide one reusable market module for model and VIN pages.

- Define model market summary and optional vehicle adjustment contracts.
- Extract range, supply, sales, trend, freshness, and source components.
- Reuse the existing cached market summary service.
- Add compact widget and full-tab variants without duplicate queries.

Exit criteria:

- Model and VIN pages render market data through the same module.
- Empty and stale states remain explicit.
- No live aggregation is introduced on public requests.

### Sprint 6 — Parts, modifications, and build module

Goal: separate build state from recommendations and commerce offers.

- Extract installed-part and modification projections.
- Build reusable build-sheet, performance-summary, and recommended-parts components.
- Keep fitment evidence and affiliate attribution intact.
- Support compact overview widgets and a full build tab.

Exit criteria:

- VIN route page no longer maps installed parts or offers.
- Model pages can reuse fitment and recommendation components without VIN ownership state.

### Sprint 7 — Thin routes and backend repositories

Goal: complete the controller/application/repository separation.

- Replace direct Prisma access in model and VIN pages with application queries.
- Split public model, public VIN, and private owner projections.
- Move mutations behind command services.
- Add repository interfaces where provider replacement or isolated testing provides value.
- Keep optimized read-model queries where they are more efficient than entity-by-entity repositories.

Exit criteria:

- Model and VIN page files primarily perform route validation, metadata, and composition.
- Domain services do not import React or Next.js.
- Presentation components do not import Prisma.

### Sprint 8 — Admin and enterprise reuse

Goal: reuse the same domain services outside consumer pages.

- Use catalog, service, maintenance, market, and parts projections in admin tools.
- Extend the versioned manufacturer API using the same public contracts.
- Define authenticated enterprise scopes before exposing VIN or owner data.
- Document API schemas and deprecation policy.

Exit criteria:

- Consumer, admin, and enterprise surfaces share domain logic.
- No private projection is exposed through a public API or shared cache.

## Implementation Rules

- Refactor one intelligence module at a time.
- Preserve current markup and CSS during the first extraction pass.
- Do not combine refactoring with redesign.
- Prefer server components for read-only content.
- Use client components only for interaction, browser APIs, or local transient state.
- Keep authorization in server policies and application services.
- Keep private queries and projections out of shared caches.
- Avoid abstract base classes and generic repositories that only wrap Prisma mechanically.
- Use interfaces and classes for replaceable providers such as NHTSA, Stripe, eBay, email, and supplier APIs.
- Use pure functions for policies, calculations, projections, and React components.
- Add regression coverage before deleting old code.
- Track query count, response size, and client JavaScript before and after each sprint.

## Definition of Done for the Modular Car Page Program

- Model and VIN pages use one vehicle workspace composition system.
- Each intelligence area has an explicit backend and frontend owner.
- Model-level and VIN-level data are combined through view models, not duplicated JSX.
- Public, member, owner, and admin projections are distinct.
- Navigation, footer, tabs, widgets, and main content are independent components.
- Pages do not directly contain Prisma queries or domain calculations.
- No major feature component combines data access, policy, mutation orchestration, modal state, and presentation.
- Existing authentication, ownership privacy, manufacturer subdomains, parts attribution, payments, and admin tools remain covered by regression tests.
