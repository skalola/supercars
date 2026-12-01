# Parts Inquiries first paid cycle

The preflight tool is an offline rehearsal. It reads three JSON files and calculates what the signed schedule would have produced for reconciled shadow usage. It creates no invoice, payment, entitlement, or billing event. A passing result is evidence for finance review.

## Approval and evidence

- Complete [retailer acceptance](retailer-pilot-acceptance.md) with authorized catalog data, independent specialist review, and zero unsupported positive fitment claims. Use the retailer-mode report for the approved revision and checksum.
- Reconcile a closed UTC month with the retailer using the [shadow ledger](parts-shadow-ledger.md). Store the organization-scoped CLI JSON from `scripts/parts-shadow-statement.ts`, alongside the run-level reconciliation. Keep both approved report files byte-for-byte. Compute a SHA-256 fingerprint for each with `shasum -a 256 FILE`.
- Record the signed agreement, acceptance, reconciliation, spend-control test, provider-processing review and finance approval references. A person must verify the underlying approvals. Keep the approval file outside the repository.
- Confirm setup-fee history, named billing and support owners, and the commercial hold status. Agree on supported catalog coverage, start of the first paid period, and handling of discrepancies.

The approval JSON uses these fields.

| Field | Required value |
| --- | --- |
| `organizationId`, `shadowMonth`, `firstPaidMonth` | Organization ID and calendar months in UTC using `YYYY-MM`. |
| `approvedDatasetRevisionId`, `approvedRevisionChecksum` | The approved revision ID and its lowercase SHA-256. |
| `shadowStatementSha256`, `acceptanceReportSha256` | Lowercase hashes of the two artifacts approved by the retailer and SupercarDash. |
| `expectedShadowUsage` | Object with `input`, `output` and `deterministic` set to the independently reconciled totals as decimal strings. |
| `expectedUnknownUsage` | Independently reconciled count of unknown-usage exceptions. |
| `approvalReferences` | Object with `signedAgreement`, `retailerAcceptance`, `reconciledShadowStatement`, `spendControlTest`, `providerProcessingReview` and `financeApproval`. |
| `supportOwner`, `billingOwner`, `billingHold` | Named operator identifiers and a boolean hold status. |
| `setupFee` | `include-in-first-cycle`, `already-settled` or `waived`. |
| `rate` | Signed `version`, `currency` of `USD`, integer `licenseCents`, `setupCents`, `overageCeilingCents`, and `meters` for `input`, `output`, and `deterministic`. Each meter contains integer `included`, `rateCents`, and positive `rateUnits`. |

```sh
npx tsx scripts/parts-cycle-preflight.ts /secure/approval.json /secure/shadow.json /secure/acceptance.json
```

A changed artifact, reconciliation error, projected overage above the signed cap, billing hold, incomplete acceptance, or draft rate blocks review. The calculation leaves over-cap amounts visible so finance can investigate. The projected subtotal excludes tax and prices the historical shadow usage solely for comparison.

## Activation and hold

Before enabling paid usage, test atomic per-organization spend reservation and settlement under concurrent requests, idempotent posting of the setup fee and first invoice, adjustment after statement close, and the ability to stop posting without losing the audit trail. Existing enterprise Stripe plans do not license Parts Inquiries. The paid Parts Inquiries entitlement, runtime spend enforcement, invoice posting, and persistent billing hold are still pending.

When differences appear, the billing owner keeps posting on hold and preserves the original artifacts and any later corrections. Reconcile the ledger against the approved rate and obtain fresh retailer and finance sign-off before releasing the hold. Where the retailer also needs API execution suspended, operations can use the existing organization-specific Parts Inquiries entitlement and wait for in-flight work to settle.
