# Four-client connector sandbox

Start with the [partner onboarding kit](ONBOARDING.md) for acceptance commands, independent agent examples, and feed exports.

Run from the repository root after installing its existing dependencies:

```sh
node --import tsx examples/client-sandbox/server.mjs
```

Open http://127.0.0.1:4180. Each branded site has a same-origin iframe and a separate **Run paired agent** action. The embed uses its own server-held credential. The paired mock agent makes a separate authenticated HTTP call with an independently generated credential. Both credentials are test-scoped, limited to one tenant and the scopes required by its sandbox workflows, and regenerated when the sandbox restarts. The credentials are never included in browser responses.

| Site | First read-only use case |
| --- | --- |
| Automaker | Resolve a synthetic VIN and display factory powertrain fields separately from unknown installed equipment. |
| Supplier | Check a reviewed fixture application against the exact configuration and installed companion. |
| Retailer | Find one item through the same fixture fitment evidence. No price, inventory, or checkout is implied. |
| Service shop | Preview a synthetic maintenance interval against dated service and mileage records. |

The server binds to loopback only. It reuses the repository's enterprise authentication and deterministic vehicle, fitment, and maintenance evaluators. The fixtures do not call live VIN, supplier, or hosted model services. Both surfaces use the same sandbox workflows. Simulated orders and bookings write only to their respective mock client databases. This is a local embed and paired-agent reference, with no external hosting or native MCP setup.

```sh
node --import tsx --test examples/client-sandbox/server.test.mjs examples/retailer-embed/inquiries.test.mjs
```

The test runs each use case from both surfaces, checks matching results and zero inference, and exercises missing credentials, cross-client pairing, request origin, and unavailable transaction routes.

## Sprint 2 follow-up workflows

Each mock site offers a second read-only action in its embed and paired-agent panel.

| Client | Follow-up | Sandbox evidence |
| --- | --- | --- |
| Automaker | Compare factory and installed configuration | Factory baseline and a separately reviewed installation in revision two |
| Supplier | Check fitment with disputed equipment | Conditional fit and an unresolved companion-component prerequisite |
| Retailer | Find a retailer with stock | Dated synthetic stock records filtered to the compatible kit and available sellers |
| Shop | Preview a confirmed job | Revision-bound professional confirmation and one required pad kit |

The follow-up agent endpoint is `POST /agents/:client/lookup/followup` with the paired sandbox credential and an empty request body. Retailer availability is fixture-based. The shop preview reads requirements without creating a quote or booking.

## Sprint 3 handoff previews

| Client | Third use case | Required safeguard |
| --- | --- | --- |
| Automaker | Factory maintenance schedule | Matches the synthetic model, year and factory engine. Due date and remaining mileage stay unresolved without service history. |
| Supplier | Catalog supersession | Returns a candidate with source provenance. A supersession alone does not verify fitment. |
| Retailer | Internal parts quote | Uses one directly verified part and a dated stock snapshot. The preview includes expiry, requires approval, and blocks execution. |
| Shop | Shop and appointment preview | Filters synthetic slots by confirmed job and availability. The preview requires approval and blocks execution. |

The paired agent uses `POST /agents/:client/lookup/handoff` with an empty body and its sandbox credential. All dates and prices are fixed fixtures. Quote and booking previews create no records and send no messages.

## Sprint 4 confirmation and evidence review

- Automaker previews restoring the earlier installed configuration while preserving the recorded factory baseline.
- Supplier rechecks fitment against a withdrawn source and receives an unknown fitment result with no usable evidence.
- Retailer and shop can confirm a simulated purchase or booking after previewing the fixed fixture on that surface. The mock clients expose confirmation on the preview result page. The paired agent uses `POST /agents/:client/lookup/confirm` after `/lookup/handoff`, with its own credential and an empty request body.

Each transaction fixture has one shared receipt. The retailer stores it in its demo database and decrements synthetic stock once. The shop stores its receipt in its database and marks the selected slot taken. Both surfaces must preview before confirming. The sandbox uses fixed fixture dates and only simulated transactions.

## Sprint 5 connector handoff

Each mock site links to its own guide at `/sites/:client/integration`. It provides the same-origin iframe snippet and server-to-server pairing instructions. The sandbox enforces same-origin framing and form submissions. Keep test credentials in the server and reserve separate agent and embed credentials.

A paired agent discovers its capabilities with `GET /agents/:client/capabilities` and its bearer credential. The versioned response includes only the paired client's scoped operations. Each entry specifies the HTTP method, path, input, effect and any preview prerequisite. The response is uncached. The local programmatic example is `sandbox.pairedAgent("retailer").discover()` on the object returned by `startSandbox()`. The HTTP endpoint and credential harness are a sandbox reference for pairing.

## Sprint 6 paired-agent credential lifecycle

The local server harness exposes `sandbox.pairings.rotateAgent(client)` and `sandbox.pairings.revokeAgent(client)` to the process that started it. There is no browser or HTTP administration endpoint. A new client handle from `sandbox.pairedAgent(client)` uses the current credential. Existing handles keep their original credentials so tests can verify that stale clients receive HTTP 401.

Rotation immediately invalidates the old credential and its preview authorization. The replacement must run its own preview before confirming a simulated purchase or booking. Existing simulated receipt records remain available through the normal preview and confirmation flow. The separately credentialed embed and other client pairings stay available.

## Sprint 7 separate-origin embeds

The directory lists four additional mock host pages. Each binds to loopback on its own ephemeral port and frames the matching sandbox embed. The per-client integration guide shows the full iframe URL. Each embed permits the sandbox origin and its exact partner origin in `frame-ancestors`. Form actions still run inside the iframe on the sandbox origin, and direct cross-origin POSTs are rejected.

The sandbox keeps its same-origin examples for comparison. The separate-origin pages link to the corresponding paired-agent UI and do not proxy agent API requests or receive its credentials.

## Sprint 8 evidence reuse

All four clients can run the same controlled evidence-reuse exercise through the embed or the paired agent. It starts with a synthetic, directly verified revision-two brake fitment finding. The existing configuration dependency graph and evidence revalidation functions decide whether the finding can carry into a new revision.

| Fixture change | Expected outcome |
| --- | --- |
| Unrelated cabin filter installation | Reuse the prior brake pad finding with its original source revision. |
| Disputed installed caliper | Withhold the finding and require revalidation. |
| Withdrawn fitment source | Withhold the finding even when the vehicle evidence is unaffected. |

This is a fixed commercial evidence-reuse exercise. It uses no model inference, learns no strategy, and does not publish or withdraw registry records.

## External pilot qualification

Run the shared workflow check against four temporary local mock origins:

```sh
node --import tsx examples/client-sandbox/qualify-partners.mjs
```

The check fetches the partner page and embed policy, rejects a direct partner-origin POST, and compares the embedded response with the authenticated agent result. It checks fixture VIN configuration, supplier fitment provenance, the simulated retailer purchase and the simulated shop booking. A separate browser run is needed to qualify iframe interaction in target browsers.

Run the same synthetic fixture contract against an authorized private HTTPS sandbox with `--external`. Provide `SCD_PILOT_SANDBOX_ORIGIN` and `SCD_PILOT_{AUTOMAKER,SUPPLIER,RETAILER,SHOP}_{ORIGIN,KEY}` through the sandbox secret mechanism. Each origin is distinct and each key must be a test credential for its own pairing. The command issues sandbox previews and simulated confirmations. The loopback demo stays local. External mode expects an existing private deployment implementing the fixture contract and four registered partner origins.

| Partner | Access needed for data-backed qualification |
| --- | --- |
| Automaker | Authorized VIN/build lookup with a sample VIN and expected configuration. |
| Supplier | Application and supersession export or test API with reviewed fitment cases. |
| Retailer | Catalog and stock sandbox with a known item, plus test checkout access. |
| Repair shop | Confirmed sample job, partner service and slot data, and a booking sandbox with test cancellation access. |

External fixture qualification and partner data-backed qualification are separate checkpoints. Use synthetic IDs and test-only transaction adapters for external fixture qualification.

## Blank-tenant onboarding rehearsal

Run from the repository root:

```sh
node --import tsx examples/client-sandbox/qualify-partners.mjs --blank
```

The rehearsal starts four loopback mock host pages in a waiting state. It verifies each embed is unavailable, registers each exact mock origin, provisions independent test credentials, and runs the workflow through the embed and a separate authenticated HTTP client. The report omits credentials.

To onboard from an operator script, call `startSandbox(0, { blank: true })`, then `sandbox.onboarding.register(client, sandbox.partnerOrigins[client])` for each client you want to activate. The return value provides the embed URL, discovery URL, and a server-only agent authorization header. Keep the header out of the page and console. Re-registering an active pairing is rejected. Use `sandbox.pairings` for rotation and revocation. Registration is in process and lasts for that sandbox run.

## Mock partner feeds

Each onboarded mock host serves a versioned synthetic JSON feed at `/feed`. All four clients use separate SQLite databases and require server-held connector credentials for their scoped lookups. The sandbox fetches it from the registered loopback origin using a bounded server-side call. The automaker supplies VIN/build data, the supplier supplies fitment applications and their source, the retailer supplies inventory and price, and the shop supplies job-compatible availability. Other fixture workflows retain their existing inputs.

The operator harness exposes `await sandbox.feeds.select(client, scenario)` for the controlled alternatives `incomplete` (automaker), `incompatible` (supplier), `soldOut` (retailer), and `taken` (shop). Select `nominal` to restore the default fixture. A changed quote or appointment option after preview blocks confirmation and requires a fresh preview. These routes and scenario controls process synthetic data in the local sandbox.

## Browser walkthrough

Start the sandbox and use the directory's **Separate-origin mock site** link for each client. Select **Chat with SupercarDash** in the bottom-right corner. For the structured-button checks below, select **Connector test controls** in the chat panel, then use Tab and Enter. The result stays inside the iframe.

| Mock client | Browser flow | Expected result |
| --- | --- | --- |
| Automaker | Resolve sample VIN | Sport trim, 6-speed manual, installed equipment unknown |
| Supplier | Look up sample application | Verified direct fit with application source revision |
| Retailer | Preview an internal parts quote, then confirm simulated purchase | Simulation-only purchase receipt |
| Shop | Preview a shop and appointment slot, then confirm simulated booking | Simulation-only booking receipt |

All four flows were verified in the Codex in-app browser using the separate loopback host pages. The blank-tenant qualification command separately verifies the matching paired-agent results over HTTP.
