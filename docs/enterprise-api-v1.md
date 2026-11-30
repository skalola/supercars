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

The public catalog remains anonymous. The first authenticated commercial routes now authorize the resource-specific scope, entitlement, and quota before loading data:

- `POST /api/v1/vehicles/resolve` requires `vehicle:resolve` and operation entitlement `vehicle.resolve`.
- `POST /api/v1/fitment/evaluate` requires `fitment:evaluate` and operation entitlement `fitment.evaluate`.

Both use `Authorization: Bearer scd_{test|live}.{keyId}.{secret}` and return a common versioned envelope with a bounded request ID, evidence, warnings, unresolved attributes, and usage metadata. VIN provider records are never returned. Manufacturer restrictions are applied after resolution and before commercial data is returned.

| Scope | Permitted resource |
| --- | --- |
| `catalog:read` | Public manufacturer and model catalog |
| `market:read` | Public model-level market intelligence |
| `maintenance:read` | Public model-level maintenance intelligence |
| `parts:read` | Public compatible-parts catalog |
| `vehicle:resolve` | Resolve a model identity or VIN to the reviewed catalog |
| `fitment:evaluate` | Conservative evidence-backed part fitment evaluation |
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

No authenticated owner endpoint should be released until its separate vehicle grant and private projection have regression coverage.

## Authentication foundation status

The server now has a durable authentication and commercial-control boundary with:

- Strict `Bearer scd_{environment}.{keyId}.{secret}` parsing.
- SHA-256 secret hashes and constant-time verification; plaintext secrets are not stored in configuration.
- Active, expiration, and test/live environment checks that share one non-revealing `INVALID_API_KEY` response.
- Tenant, manufacturer, scope, entitlement, and quota restrictions on the resulting principal.
- A sanitized audit-event contract that removes query strings and never contains credentials.
- Atomic usage reservation in one aggregate row per organization, environment, operation, and quota window.

No production client or secret is created automatically. The additive enterprise-control migration must be validated on an isolated Neon branch before deployment, and credentials, entitlements, and quota policies must be provisioned explicitly. The APIs use narrow projections and hourly/windowed aggregate usage rows; they do not poll or create a usage event row for each request.

## Fitment interpretation

Fitment is one of four explicit states: `VERIFIED_COMPATIBLE`, `CONDITIONALLY_COMPATIBLE`, `INCOMPATIBLE`, or `INSUFFICIENT_INFORMATION`. A positive applicability record can support compatibility, but absence or mismatch in a non-exhaustive catalog never proves incompatibility. Only an explicit exclusion does. This prevents the API from converting incomplete supplier data into unsafe certainty.
## Parts enquiry pilot

Use `POST /api/v1/parts/enquiries` with an authorized dataset revision. The credential needs `parts:enquiry:execute`, an active `parts.enquiry.execute` entitlement, and a quota policy. Test keys can use sample revisions. Live keys can use private customer revisions that belong to their organization.

```sh
curl --fail-with-body https://supercardash.com/api/v1/parts/enquiries \
  -H "Authorization: Bearer $SCD_API_KEY" \
  -H "Idempotency-Key: $SCD_ENQUIRY_KEY" \
  -H 'Content-Type: application/json' \
  --data "{"datasetRevisionId":"$SCD_DATASET_REVISION","message":"I need one engine air filter.","vehicle":{"mode":"MODEL","make":"Honda","model":"Civic","year":2020}}"
```

```js
const response = await fetch("https://supercardash.com/api/v1/parts/enquiries", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${process.env.SCD_API_KEY}`,
    "Content-Type": "application/json",
    "Idempotency-Key": process.env.SCD_ENQUIRY_KEY,
  },
  body: JSON.stringify({
    datasetRevisionId: process.env.SCD_DATASET_REVISION,
    message: "I need one engine air filter.",
    vehicle: { mode: "MODEL", make: "Honda", model: "Civic", year: 2020 },
  }),
});
console.log(await response.json());
```

For a clarification, send `{ "conversationId": "...", "replyToRunId": "...", "message": "The factory airbox is installed." }` with a new key. Replay the same body with the same key to retrieve a run or result without another execution debit. A changed body with the same key returns HTTP 409.
