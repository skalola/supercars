# SupercarDash product direction

The developer landing page serves automakers, parts manufacturers and parts retailers. Lead with the adaptive automotive agent and its value in their existing systems. Keep consumer community features on the consumer site. The consumer entry points are VIN records, car profiles, meets and clubs, with an agent intended to solve vehicle problems using vehicle context and automotive evidence. Dealer, service shop, courier and insurance lead routing remains behind the scenes.

The adaptive intelligence combines vehicle identity, authorized evidence from the vehicle’s history and automotive tools or catalog rules. Show what the evidence supports, what the agent needs to ask and how a new record changes a decision. The public page is for executives deciding whether to try a pilot. Give what the product is, why vehicle history matters, and how the brain works their own sections. Carry one brake inquiry through a vehicle timeline and a visual walkthrough of identity, evidence and the resulting recommendation. Show the business benefits for all three audiences and end with the hands-on demo and inline enterprise plans. Keep benchmark details and implementation guides in their own resources. Treat comparative performance claims as evaluation claims and describe what was actually measured.

Automakers can build on lifetime VIN records to support owner relationships after the sale and, over time, help anticipate maintenance and repair. Parts manufacturers can improve catalog fitment. Retailers can use vehicle-specific recommendations for quotes and, in future, carts in their own systems and sales from the consumer agent.

The commercial path starts with a free pilot and scales through Good, Better and Best annual enterprise contracts. The website illustrates symptom investigation, evidence-backed fitment and the planned retail cart handoff with a sample cart. Sequence the work with the public developer website first, then the API integration workflow, token system and enterprise account management. Label sample experiences and future capabilities according to what is available.

## Enterprise signup and pricing sprints

1. **Pilot funnel.** Compare Good, Better and Best at the end of the developer landing page. Carry the choice into shared registration or sign-in. Use the existing idempotent pilot provisioner to open an isolated sample workspace. Users can drop a short plain-text note into the inquiry, review the extracted text and send it through the existing catalog-backed assistant. The pilot has its existing usage limits and collects no payment.
2. **Paid checkout and enforcement.** Record provider-reported input and output across all passes, reserve quota before dispatch, and reconcile on completion. Reset on subscription periods and stop at the cap. Start with no automatic overage. Before enabling paid checkout, validate model quality, landed unit cost, data rights and buyer demand. Provision entitlements from verified subscription events and reuse existing organization and recovery-run accounting. Test upgrades, failed payments, cancellation, retry and concurrent reservations.
3. **Document analysis.** Extend the note-first composer to private PDF and image intake with extraction, page references, tenant-scoped access and deletion. Distinguish observations extracted from a document from established fitment or repair findings. Meter analysis with the same workspace allowance and use reviewable retention settings.

### Proposed annual pricing

The targets are USD per enterprise workspace per year, with token limits pooled across users and eligible API calls within each workspace.

| Tier | Annual contract | Monthly tokens | Illustrative inquiries per month at 5,000 tokens each | Annual inference ceiling at listed output rates |
| --- | ---: | ---: | ---: | ---: |
| Good | $25,000 | 25M | 5,000 | $90 at GPT-OSS 20B rates |
| Better | $50,000 | 100M | 20,000 | $720 at GPT-OSS 120B rates |
| Best | $100,000 | 300M | 60,000 | $2,160 using the higher GPT-OSS 120B rate for the full allowance |

The inquiry counts are sizing assumptions. Measure actual token use by workflow, especially retrieval-heavy and multi-pass requests. Charge every model pass against the shared allowance. Keep alert thresholds at 70%, 90%, and 100% for launch planning, then use opt-in capacity upgrades with no automatic overage. Validate peak throughput separately from monthly volume. The inference ceilings assume all tokens are output, full use every month, and Groq's listed rates. They exclude enterprise provider commitments, retrieval, catalog licensing, document processing, onboarding, integrations, support, and reliability costs. [Groq production model pricing](https://console.groq.com/docs/models)

Use the $25,000 tier to compete for a single defined workflow with scoped onboarding. Allowances increase fourfold at $50,000 and twelvefold at $100,000, while the annual price increases twofold and fourfold. At full utilization the annual contract price per million included tokens falls from about $83 to $42 to $28. That is an effective capacity price for the whole product. Before discounting against a buyer's competing quote, compare the same workflow, data rights, onboarding, throughput and support. Partly lists an API request path and Tekion offers a demo. Their public pages reviewed here do not establish comparable prices. [Partly availability](https://www.partly.com/us/interpreter-3) · [Tekion Enterprise Cloud](https://tekion.com/products/aec)
