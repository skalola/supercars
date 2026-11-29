# SupercarDash Enterprise API v1

## Public manufacturer catalog

`GET /api/v1/manufacturers/{makeSlug}/catalog` returns the public model catalog used by manufacturer subdomains and white-label pilots. The response is cached publicly for one day with seven days of stale-while-revalidate coverage. It does not query or return vehicles, VINs, users, owners, service records, documents, or private notes.

The response contains:

- `apiVersion`: the contract version (`v1`).
- `contract`: public visibility and the `catalog:read` capability.
- `manufacturer`: public name, slug, region, logo, configured hostname, and accent.
- `models`: public identity, production years and label, body/category, and approved hero image.

The manufacturer page and API use the same `projectPublicModelCatalogItem` presentation contract. This prevents separate white-label response mapping from drifting from the consumer experience.

## Enterprise authorization scopes

Only the public catalog is currently exposed. Future authenticated routes must authorize the resource-specific scope before loading data:

| Scope | Permitted resource |
| --- | --- |
| `catalog:read` | Public manufacturer and model catalog |
| `market:read` | Public model-level market intelligence |
| `maintenance:read` | Public model-level maintenance intelligence |
| `parts:read` | Public compatible-parts catalog |
| `vehicle:read` | Explicitly authorized vehicle passport projection |
| `vehicle-owner:read` | Owner data; requires a separate private projection and is never implied by `vehicle:read` |

API authentication does not replace vehicle authorization. A future VIN route must require both its API scope and the existing server-side viewer/ownership policy. Owner data, private service costs, documents, and management actions must never enter public responses or shared caches.

## Compatibility and deprecation policy

- Additive fields may be introduced within `v1`; consumers must ignore unknown fields.
- Existing fields are not renamed, removed, or given a different meaning within `v1`.
- Breaking changes receive a new URL version and migration guide.
- A version remains supported for at least 12 months after its successor is generally available.
- Deprecation is announced through documentation and `Deprecation` and `Sunset` response headers before removal.
- Error responses retain the `{ error: { code, message } }` envelope within a version.

No authenticated vehicle or owner endpoint should be released until credential storage, key rotation, tenant isolation, audit logging, rate limiting, and scope enforcement have regression coverage.

## Authentication foundation status

The server now has a pre-endpoint authentication boundary with:

- Strict `Bearer scd_{environment}.{keyId}.{secret}` parsing.
- SHA-256 secret hashes and constant-time verification; plaintext secrets are not stored in configuration.
- Active, expiration, and test/live environment checks that share one non-revealing `INVALID_API_KEY` response.
- Tenant, manufacturer, and scope restrictions on the resulting principal.
- A sanitized audit-event contract that removes query strings and never contains credentials.

Pilot clients can be represented in `ENTERPRISE_API_CLIENTS_JSON` using hashes only. No production client or secret is created by the application, and no endpoint consumes this configuration yet. Before enabling an authenticated endpoint, add a durable credential repository and rotation workflow, persistent audit sink, and bounded rate-limit enforcement. This staged approach adds no request-time database use while the enterprise API remains public-catalog-only.
