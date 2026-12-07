# SupercarDash product direction

The developer landing page serves automakers, parts manufacturers and parts retailers. Lead with the adaptive automotive agent and its value in their existing systems. Keep consumer community features on the consumer site. The consumer entry points are VIN records, car profiles, meets and clubs, with an agent intended to solve vehicle problems using vehicle context and automotive evidence. Dealer, service shop, courier and insurance lead routing remains behind the scenes.

The adaptive intelligence combines vehicle identity, authorized evidence from the vehicle’s history and automotive tools or catalog rules. Show what the evidence supports, what the agent needs to ask and how a new record changes a decision. The public page is for executives deciding whether to try a pilot. Give what the product is, why vehicle history matters, and how the brain works their own sections. Carry one brake inquiry through a vehicle timeline and a visual walkthrough of identity, evidence and the resulting recommendation. Show the business benefits for all three audiences and end with the hands-on demo and inline enterprise plans. Keep benchmark details and implementation guides in their own resources. Treat comparative performance claims as evaluation claims and describe what was actually measured.

Automakers can build on lifetime VIN records to support owner relationships after the sale and, over time, help anticipate maintenance and repair. Parts manufacturers can improve catalog fitment. Retailers can use vehicle-specific recommendations for quotes and, in future, carts in their own systems and sales from the consumer agent.

The commercial path starts with a free pilot and scales through Good, Better and Best monthly model fees with metered enterprise usage. The website illustrates symptom investigation, evidence-backed fitment and the planned retail cart handoff with a sample cart. Sequence the work with the public developer website first, then the API integration workflow, token system and enterprise account management. Label sample experiences and future capabilities according to what is available.

## Enterprise signup and pricing sprints

1. **Pilot funnel.** Compare Good, Better and Best at the end of the developer landing page. Carry the choice into shared registration or sign-in. Use the existing idempotent pilot provisioner to open an isolated sample workspace. The public document sample reads CSV or plain text in the browser and runs bounded checks for certified used vehicle maintenance, catalog applications or retailer fitment and draft carts. Workspace users can also drop a short text note into a live parts inquiry. The pilot has its existing usage limits and collects no payment.
2. **Paid checkout and enforcement.** Record provider-reported input and output across all passes, reserve quota before dispatch, and reconcile on completion. Apply an agreed workspace spend cap and pause at the cap. Start with no automatic cap increases. Before enabling paid checkout, validate model quality, landed unit cost, data rights and buyer demand. Provision entitlements from verified subscription events and reuse existing organization and recovery-run accounting. Test upgrades, failed payments, cancellation, retry and concurrent reservations.
3. **Document analysis.** Extend the note-first composer to private PDF and image intake with extraction, page references, tenant-scoped access and deletion. Distinguish observations extracted from a document from established fitment or repair findings. Meter analysis with the same workspace allowance and use reviewable retention settings.

### Proposed monthly model fees and token rates

Charge the workspace a monthly model fee plus actual input and output tokens, including all verification passes. Quote the token rate in USD per million and prorate usage to the token. The annual targets below are internal planning benchmarks at steady monthly usage, and the public comparison shows the monthly fee and token rate.

| Tier | Monthly model fee | Token rate per 1M | Modeled tokens per month | Modeled monthly bill | Modeled annual revenue |
| --- | ---: | ---: | ---: | ---: | ---: |
| Good | $149 | $77.37 | 25M | $2,083.25 | $24,999 |
| Better | $279 | $38.88 | 100M | $4,167.00 | $50,004 |
| Best | $449 | $26.28 | 300M | $8,333.00 | $99,996 |

The monthly model fees use automotive workflow products as reference points. Tekmetric starts at $199/month, Shopmonkey lists $239, $399 and $499 monthly plans, and PartsLogic Connect starts at $500/month. Our base fees sit below those comparison points to leave room for usage charges. Compare total costs for the same workflow rather than treating a fixed platform fee as directly comparable to a metered bill. [Tekmetric pricing](https://tours.tekmetric.com/answers/tekmetric-pricing-no-contracts-or-hidden-fees) · [Shopmonkey pricing](https://www.shopmonkey.io/pricing/) · [PartsLogic pricing](https://partslogic.com/pricing/)

The rate is (annual target ÷ 12 − monthly model fee) ÷ modeled monthly millions of tokens, rounded to cents. At 5,000 tokens per inquiry, the three modeled volumes correspond to roughly 5,000, 20,000 and 60,000 inquiries per month. Actual bills vary with usage. Use spend alerts and a buyer-approved workspace cap when metering launches. The modeled volumes are sizing assumptions and should be recalibrated from pilot traffic.

The monthly fee sets the entry price. The combined fees must cover workspace operations, catalog access, integrations, support, and inference. Validate unit costs against retrieval-heavy and multi-pass requests before activating billing. Compare any discounted quote against the same scope, data rights, throughput, and support. [Groq production model pricing](https://console.groq.com/docs/models)
