# Retailer Parts Inquiries onboarding

## Rehearse the integration

1. Sign in to SupercarDash and start the demo workspace if you do not already have one.
2. In [Account & keys](https://developers.supercardash.com/console), issue a Ferrari sandbox key for the personal demo workspace. Store it on your server with the synthetic dataset revision shown at issuance.
3. Follow the [API quickstart](https://developers.supercardash.com/api#parts-enquiries) to submit an inquiry, answer a clarification, and render the basket. Sandbox credentials are for the built-in synthetic revision. Company revisions are isolated from that credential.

## Prepare a company revision

Before sending a catalog, agree on the permitted use, named owner and specialist reviewer, authorized scope, and the version or source record for each application. Exclude customer records, credentials, and technical documents whose rights are unresolved.

- Download the example application and inventory CSVs from [Data](https://developers.supercardash.com/data). They are synthetic mapping fixtures with an explicit exclusion, stale inventory, and a missing stock record.
- Provide a stable source row ID and exact SKU. Preserve leading zeros. Supply make, model, applicable year bounds, configuration restrictions, the evidence reference, and explicit exclusions where documented.
- Check mappings for trim, engine, transmission and fitment status. When two recognized columns could supply the same restriction, choose the authoritative column before preview. The “supersedes SKU” field preserves the previous part number for review. A replacement still needs its own applicable fitment evidence.
- Provide stock in packages, units per package, a time-zone-qualified observation timestamp, and optional package price in currency minor units. Replace sample timestamps with genuine observation times for real imports.
- Preview both files together. Confirm the vehicle coverage and excluded rows. Review missing stock, incomplete pricing, and missing year bounds. Preview validation confirms structure. A specialist must independently review fitment evidence.
- Save the revision with a source reference tied to the authorization record. Have a workspace administrator activate the company catalog after reviewing rights and coverage.
- Begin real-data acceptance with an authorized production credential and the approved revision. Use the [acceptance runbook](retailer-pilot-acceptance.md) to prepare the reviewer’s held-out cases and reconcile shadow usage. Follow the [commercial readiness gates](commercial-pilot-readiness.md) before enabling provider fallback for confidential inputs or billing.
