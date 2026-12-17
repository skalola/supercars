# SupercarDash Parts Inquiries integration pilot

**Proposal template for discussion.** Commercial terms, catalog scope, and production activation require joint approval.

## What the retailer licenses

Embed SupercarDash in your parts desk or storefront to check fitment and stock and prepare a reviewable parts basket. Your server calls SupercarDash. Your team controls presentation, customer access, quoting, and checkout.

Begin with documented Ferrari 458 and 488 brake pad and rotor applications from one approved retailer catalog. The pilot supports a named list of model years, brake configurations, and SKUs agreed during setup. Unknown configurations trigger clarification or referral to a specialist. Brake conversions, undocumented modifications, and automated checkout are outside the pilot scope.

## Setup and delivery

| Item | Included |
| --- | --- |
| One-time setup | One catalog mapping, data validation and coverage review, one server integration, one sandbox walkthrough, and help rehearsing the agreed cases. Any additional catalog or workflow is scoped separately. |
| Recurring API license | Access to the agreed operations and catalog coverage, scoped credentials, an included usage allowance, monthly usage statements, and a named support contact. Support hours and volume limits are agreed before production activation. |
| Usage above allowance | Separate rates for measured AI input tokens, measured AI output tokens, and completed deterministic turns. The retailer sets a monthly overage ceiling and can choose to disable overages. |

The retailer supplies permission to process and return the agreed catalog facts, dated application and exclusion evidence, package and inventory data, an integration owner, and a specialist reviewer. SupercarDash supplies the import mapping, scoped sandbox access, a quickstart, and a shadow usage statement.

## Evaluation and activation

1. Rehearse the [server integration](https://developers.supercardash.com/api#parts-enquiries) with synthetic data.
2. Run the authorized customer catalog against retailer-reviewed cases. Agree expected fitment, exclusions, clarifications, latency and volume thresholds, and inventory freshness before the trial.
3. Reconcile a shadow statement using the agreed rate card. Review provider data-processing and retention terms before any confidential input is routed to an external model.
4. Enable production usage charges once both parties approve the catalog, evaluation results, and reconciled statement.

A passing review requires zero unsupported positive fitment claims in the independently reviewed acceptance cases. Report useful resolution, clarification rate, latency, and cost per useful result separately. Synthetic results establish the integration behavior only.
