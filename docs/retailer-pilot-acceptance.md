# Retailer Parts Inquiries acceptance

Start with one retailer, one approved catalog revision, and documented Ferrari 458 and 488 brake pad and rotor applications. Record the approved organization slug, revision ID and checksum, catalog rights, reviewer, retention and deletion terms, and approved live request limits in the private pilot record. Keep provider fallback disabled until the retailer signs off on the approved data flow and the provider account’s processing and retention settings have been verified.

## Prepare the review

Use [the onboarding checklist](retailer-pilot-onboarding.md) to review and activate the authorized company revision. Give the retailer a scoped live execution key and a separate live reporting key for `parts:usage:read`. Keep both in approved server-side secret storage. Enable shadow collection only for the approved organization and UTC pilot period. Confirm billing activation remains off.

Have a specialist independently author expected outcomes from source evidence before running the evaluation. Keep the held-out manifest outside the repository. Use [the synthetic manifest](../examples/parts-pilot/ferrari-synthetic.json) as a format example. For real data, set `mode` to `retailer`, add the approved `revisionChecksum` and `approvalReference`, and replace every case and evidence reference. Each turn’s `supported` list must account for all products the API may identify as supported and their reviewed evidence. An empty list means the expected response makes no positive fitment claims.

Cover a supported application, an explicit exclusion, a missing or conflicting configuration, stale and missing stock, multiple package quantities, and decisions with unknown pricing or mixed currencies. Have the retailer review human-readable output as well as machine assertions. Document any disagreement before changing a label or the catalog.

## Run and reconcile

On the retailer server or an approved rehearsal environment, set `SUPERCARDASH_API_KEY` and `SUPERCARDASH_DATASET_REVISION` in the environment, then run:

```sh
npx tsx scripts/parts-pilot-acceptance.ts /secure/held-out-cases.json retailer-run-001
```

The runner accepts up to 25 scenarios, executes sequentially, and stops when it encounters authentication, quota, or service availability errors. Reuse the same execution ID to retrieve results with the same idempotency keys. Start a new ID only for an approved new execution. The report contains case and run IDs, mismatch codes, observed response latency, and reported token totals. A successful report validates the supplied assertions. It still requires reviewer sign-off.

Use the reporting key with the [Parts Inquiries usage API](https://developers.supercardash.com/api#parts-usage) for the run's UTC month. Download the run-level CSV from the developer console and match the report’s distinct run IDs to ledger rows. Verify that replay adds no row and that any unavailable token counts and waivers are accounted for. Reconcile the selected pilot rows separately if the organization has other activity in the same statement. Calculate observed provider cost per useful resolution from measured provider usage and the applicable contract. Record the customer’s draft cost separately, using the shared shadow statement.

For agreed traffic validation, schedule bounded batches within the retailer’s and provider’s confirmed limits. Record completed requests, explicit throttles, availability failures, and fresh-response p95 latency. Use [the pilot readiness gates](commercial-pilot-readiness.md) for isolation, retry, and provider failure checks. Stop and investigate any unsupported positive fitment claim, data isolation failure, or statement mismatch.

## Exit evidence

The retailer approves the workflow and reconciles the same shadow statement with SupercarDash. The independently reviewed held-out set contains zero unsupported positive fitment claims. Record authorization, service and data-processing decisions, observed useful resolution rate, latency, costs, and signed reviewer approval before preparing the [first paid cycle](parts-first-paid-cycle.md).

The repository's synthetic rehearsal exercises the live credential path on isolated data. It covers exact fitment, an explicit exclusion, clarification through a reviewed basket, stale stock, replay, tenant denial, quota enforcement, the company-provider gate, and shadow settlement. It supplies engineering evidence for the integration. Real-catalog accuracy and agreed-volume performance remain pending.
