# SupercarDash B2B Developer Platform — Sprint 5

Sprint 5 adds the developer-facing delivery surface without creating another application or database. `developers.supercardash.com` rewrites to the shared Next.js modular monolith and consumes the authenticated commercial APIs introduced in Sprint 4.

## Delivered surface

- Developer landing page and four configurable partner experience definitions.
- API documentation for authentication, vehicle resolution, fitment states, errors and quotas.
- An intelligence playground that calls the actual authenticated vehicle-resolution endpoint and displays the unmodified JSON envelope.
- A session-authenticated organization console for credentials, entitlements, quotas and recent aggregate usage.
- Production and local developer-subdomain routing.

## Sandbox controls

Test credentials are limited server-side to documented demonstration vehicles. UI controls are not the security boundary. Live credentials retain their explicitly provisioned manufacturer, scope, entitlement and quota policies. Playground credentials remain only in component memory and are never persisted by the browser UI.

The console reads organizations only through active membership rows, uses bounded relation projections, and never selects credential hashes, owner identity, vehicle grants, documents or private vehicle history. It performs no polling.

## Deferred intentionally

Self-service organization creation and API-key issuance remain administrator-controlled until abuse controls and commercial onboarding rules are approved. Benchmark uploads, service/mechanic orchestration, ROI calculators and downloadable evaluation reports belong to Sprints 6 and 7. Billing remains deferred to Sprint 8.
