# Developer showcase

The current redesign and five-viewport QA evidence are documented in the [developer experience sprint report](redesign/README.md). The notes below describe the earlier production release.

The public developer homepage now leads with a working engineering calculation and the retailer playground. The design reference was reviewed at 1440 and 390 pixels. Its progression from input and evidence to validation, applications and availability informed the section order. The copy, instrument layout, datasets and recorded results come from SupercarDash. [Reference](https://www.partly.com/us/interpreter-3)

| Surface | Decision and runtime |
|---|---|
| Public product showcase, /developers | Replaced the introductory marketing grid with a measurement bench, capability examples, application routes, measured benchmarks, integration, licensing and a technical card. The calculation, fitment, diagnostic and history examples are available without a credential or model call. The embedded VIN resolver accepts a scoped test key. The bench executes the existing allowlisted server engineering tool. The slow-crank examples use the existing investigation planner. Lifetime history uses the synthetic demand-recovery evaluator. |
| Retailer playground, /developers/assistant | Retained existing session admission, organization selection, conversation/history, saved turns, optional vehicle context, quotas, request idempotency and evidence controls. Recorded fitment examples open editable drafts in the synthetic catalog. Sending still requires a user action. The public examples do not query a private catalog. |
| Consumer, shop and manufacturer pathways | The consumer profile opens the mechanic assistant. Service and parts-maker links open existing sandbox cases. Manufacturer evaluation leads to the pilot workflow. Customer-specific manufacturer data and white-label rollout require agreement, source rights and enrollment. |
| Workspace, /developers/console | Kept credentials, memberships, entitlements, usage and billing behind the existing access checks. Added navigation to authorized catalog intake, integrations and pilot results. |
| API documentation and credentialed VIN playground | Preserved /developers/docs, /developers/api and /developers/playground. VIN requests still use the authenticated vehicle resolver. A response discloses candidates, unknowns, usage and evidence returned by that request. |
| Economics | The estimator calls partsShadowStatement, with the repository's draft rate card. The license, setup, deterministic turns and model-backed input/output meters are shown separately. A projection never writes a billing event. |
| Benchmarks | Renders the committed dated inquiry receipts from the prior consolidation. Four development inquiries contain three distinct prompts. Timing is local generation time. Sealed ASE results and external commercial validation are separate. |

No new chat endpoint, private history import, streaming transport or training pipeline was introduced. The existing API applies organization, manufacturer and dataset restrictions. The showroom calculation accepts only bounded numeric inputs and three allowlisted operations. Math.js stays on the server.

The four PNG files in this directory are local Chromium captures using synthetic records. The authenticated desktop view shows the application records used for a fitment result. The mobile captures show the public entry point and retailer conversation.
