# Parts Inquiries billing rules

**Draft policy `parts-pilot-v1-draft`.** These rules are proposed for approval. The rate card below tests the math and is neither approved pricing nor a configuration change.

## Commercial scope

Use the existing authenticated Parts Inquiries endpoint, `POST /api/v1/parts/enquiries`, and versioned continuation. Keep its request quota and the provider's reservations separate from invoicing. A signed rate version and live billing entitlement are required for collectible usage. Sandbox, internal testing, and shadow statements are excluded from collectible invoices.

## Billable events

| Event | Billable result |
| --- | --- |
| New live turn completes and uses AI with fully reported usage | Record actual input and output tokens separately. Charge no separate deterministic turn fee on the same turn. |
| New live turn completes without a provider call | Record one deterministic turn. This includes useful results, evidence-based abstentions, and valid clarification questions. |
| User answers a clarification or submits an edit | Evaluate it as a new turn under the same rules. |
| Idempotent replay or duplicate delivery | Record no new billable usage. Existing statements continue to show the original turn. |
| Invalid request, denied access, throttling, or execution blocked before completion | Record no billable usage. |
| Failed, interrupted, or cancelled execution, including partial provider usage | Record provider consumption in the cost ledger when known. Waive customer usage charges. |
| Completed AI-backed turn with missing or inconsistent reported token counts | Record an exception and waive usage charges. Do not substitute reserved tokens or estimates. |
| Read-only history, evidence views, or diagnostics | Record no billable usage. |

## Ledger and statement requirements

- Key settlement to the tenant, environment, operation, and immutable run ID. Retain credential ID for attribution. Enforce uniqueness in storage and settle only once after a terminal result.
- Record measured units, provider usage reference where available, rate version, currency, billing period, and settlement status. Store no API secrets or inquiry text in the billing ledger.
- Pin the rate version when an eligible turn is admitted. Assign the turn to the UTC billing period of its terminal completion. A price change applies prospectively.
- Apply separate monthly allowances for input tokens, output tokens, and deterministic turns. Unused allowances expire at the end of the month. Calculate overage from the net units by meter and round each monetary line to cents once, using decimal or integer arithmetic.
- Keep corrections append-only and tie them to the original settlement. A correction after statement close becomes a traceable adjustment referencing that statement and its rate.
- The monthly overage ceiling excludes the fixed license and setup fee. Admission must reserve enough of the customer ceiling for the maximum billable usage of an in-flight turn. Reconcile to actual settled usage and release unused budget. A provider budget or request quota can still block execution.
- Customer reports expose the operation, date, run reference, measured units, applied rate, remaining allowance, and settled subtotal. Keep provider diagnostics and customer billing reports separate.

## Illustrative rate card and shadow statement

USD. Example rates are placeholders for review, not a quote.

| Item | Example |
| --- | ---: |
| One-time setup | $2,500.00 |
| Monthly API license | $750.00 |
| Included input tokens and overage | 1,000,000 included, then $4.00 per 1,000,000 |
| Included output tokens and overage | 250,000 included, then $12.00 per 1,000,000 |
| Included deterministic turns and overage | 5,000 included, then $0.03 per turn |
| Monthly overage ceiling | $100.00 |

| Statement line | Usage | Billable overage | Amount |
| --- | ---: | ---: | ---: |
| API license | One month | — | $750.00 |
| AI input | 1,250,000 tokens | 250,000 tokens | $1.00 |
| AI output | 350,000 tokens | 100,000 tokens | $1.20 |
| Deterministic turns | 5,600 turns | 600 turns | $18.00 |
| **Recurring subtotal before tax** | | | **$770.20** |
| One-time setup if invoiced in this period | | | $2,500.00 |
| **First-period subtotal with setup, before tax** | | | **$3,270.20** |

Overage is $20.20, leaving $79.80 of the example ceiling. Requests charged against an operational quota may differ from billable events. No real pricing, payment, tax treatment, or production billing activation is approved by this example.

## Approval needed before implementation

- Commercial owner approves the pilot scope, setup and license terms, included volumes, and rate card.
- Engineering confirms metering can reliably read terminal results and the provider's measured input and output fields, and that concurrent admission respects the customer ceiling.
- Pilot partner approves data rights, production capacity, support, and the acceptance cases before real-data onboarding and activation.
