# SupercarDash partner sandbox kit

Run these examples from the repository root with its existing Node dependencies installed. The kit uses synthetic data and loopback servers.

## Install and verify a connection from scratch

```sh
node --import tsx examples/client-sandbox/server.mjs --integrations
```

Open **Integrations** in the developer portal and select **Open sandbox integrations**. For each client, approve the exact dummy site origin, copy the widget snippet, and paste it into the installer on that dummy site. Open the widget and choose **Verify widget connection**. Return to Integrations and select **Pair and verify mock agent**. The independent agent discovers and calls one read-only capability.

The default settings file is `~/.supercardash-sandbox-connections.json`. To start fresh without changing a previous run, set `SCD_SANDBOX_CONNECTIONS_FILE` to a new file path in a private directory. Reuse the same sandbox and partner ports to keep settings valid between restarts. The file contains connection settings and last verified results. Test secrets are generated in memory.

## Start and qualify the four mock clients

```sh
node --import tsx examples/client-sandbox/server.mjs
```

Open [the sandbox directory](http://127.0.0.1:4180/) and choose a **Separate-origin mock site**. Each client’s integration guide has the iframe snippet and capability discovery URL. Open **Chat with SupercarDash** in the bottom-right corner and try the [conversation walkthrough](#chat-widget-walkthrough).

In a separate command, run acceptance from a blank instance, including four first workflows through both surfaces and the safeguard regression suite:

```sh
node --import tsx examples/client-sandbox/qualify-partners.mjs --blank
node --import tsx --test examples/client-sandbox/server.test.mjs
```

## Rehearse one runtime on all surfaces

The first-party pages can mount the exact same loopback conversation runtime as the client widgets. Start the sandbox with `SCD_SANDBOX_FIRST_PARTY_ORIGIN` set to the exact HTTP loopback origin of the app. Start the app with `SCD_LOCAL_AGENT_RUNTIME_ORIGIN` set to the exact HTTP loopback origin of the sandbox. Open `/mechanic?scenario=retailer` and `/developers?scenario=retailer#pilot-demo`. Choose the retailer mock site from the sandbox directory for the embed. The same scenario is available via its paired agent's advertised conversation endpoint. Other available scenario values are `automaker`, `supplier`, and `shop`.

The shared-runtime browser test starts its own blank runtime. With the app running and the runtime port free, set the same `SCD_LOCAL_AGENT_RUNTIME_ORIGIN` and set `E2E_BASE_URL` to the app's origin, then run `node --import tsx --test examples/client-sandbox/unified-runtime.test.mjs`. The test compares turns, cards, action values, tools and evidence before checking the other client workflows on that instance.

## Render rich agent replies

Widget conversations and authorized paired-agent conversations use the same reply shape. Render `reply.text`, then `reply.cards` with their labeled facts, and `reply.actions` as buttons. Keep the optional message composer available.

For a sandbox pairing that advertises `conversation` in discovery, GET the advertised path for the opening reply. POST a URL-encoded `action` from the reply or a typed `message`. For the next turn include the returned `conversation` and `turn`. Use the pairing credential on the client server. The single-capability Integrations rehearsal key returns a rich reply with its read result and does not advertise conversational execution.

The automaker mock site's fleet actions pass the selected unit to the widget as initial context. The connector still resolves the unit from the mock database. The widget asks for explicit approval before adding to the cart or requesting an appointment.

## Pair an independently running agent

Run the onboarding example once for each type. Each invocation starts a blank sandbox, registers the matching mock origin, provisions separate embed and agent credentials, and passes the agent authorization through stdin to a separate Node process. That process discovers the capability, invokes its first read workflow, and prints the result. The temporary sandbox then closes.

```sh
for client in automaker supplier retailer shop; do
  node --import tsx examples/client-sandbox/onboard-partner.mjs "$client" || break
done
```

For your own local harness, call `startSandbox(0, { blank: true })`, then `sandbox.onboarding.register(client, sandbox.partnerOrigins[client])`. Use its `embedUrl` in the client page and use `discoveryUrl` plus the server-only authorization header from a separate agent. The sample agent supports discovery and read-only calls. Use the browser walkthrough or acceptance runner for simulated confirmation.

## Export partner sample feeds

```sh
node --import tsx examples/client-sandbox/export-feeds.mjs automaker
node --import tsx examples/client-sandbox/export-feeds.mjs supplier
node --import tsx examples/client-sandbox/export-feeds.mjs retailer
node --import tsx examples/client-sandbox/export-feeds.mjs shop
```

The exports contain the seed records for the mock feeds. The automaker’s authenticated VIN response also carries a database revision. Append `incomplete`, `incompatible`, `soldOut`, or `taken` to the matching command to export its negative fixture.

## Troubleshoot setup

- **Site says it is waiting** — Register the exact origin returned for that client. The iframe and discovery routes become available after registration.
- **Iframe stays blank** — Use the registered host page. For keyboard testing, Tab into the iframe and press Enter on the intended control.
- **Agent receives HTTP 401** — Reconnect using the current test credential after rotation. Keep authorization on the client server.
- **Agent receives HTTP 403** — Check the pairing and requested capability. An embed form must submit from inside the iframe.
- **Confirmation receives HTTP 409** — Preview again on the same surface. Changes in inventory or availability invalidate the previous preview.

## Rehearse over private HTTPS

Use a certificate that includes the IP SAN `127.0.0.1` and a matching private key. Configure trust through the rehearsal CA using the normal trust mechanism for each client. For Node.js, set `NODE_EXTRA_CA_CERTS` to the trusted certificate or CA bundle before launching the process. Keep the private key outside the repository.

```sh
SCD_SANDBOX_TLS_CERT=/path/to/certificate.pem \
SCD_SANDBOX_TLS_KEY=/path/to/private-key.pem \
NODE_EXTRA_CA_CERTS=/path/to/ca.pem \
node --import tsx examples/client-sandbox/qualify-partners.mjs --private-host --keep-open
```

The command starts five loopback HTTPS listeners, onboards all four clients, and prints a credential-free result report. The default directory port is `4180` and the partner ports are `4191,4192,4193,4194` in automaker, supplier, retailer, and shop order. Override these with `PORT` and `SCD_SANDBOX_PARTNER_PORTS`. Omit `--keep-open` for an acceptance-only run. With `--keep-open`, listeners remain available after acceptance succeeds. Browser confirmations replay the synthetic receipts already created during acceptance.

From a second machine, forward the same five local and remote loopback ports over an authorized SSH connection:

```sh
ssh -N -o ExitOnForwardFailure=yes \
  -L 127.0.0.1:4180:127.0.0.1:4180 \
  -L 127.0.0.1:4191:127.0.0.1:4191 \
  -L 127.0.0.1:4192:127.0.0.1:4192 \
  -L 127.0.0.1:4193:127.0.0.1:4193 \
  -L 127.0.0.1:4194:127.0.0.1:4194 operator@private-host
```

Open `https://127.0.0.1:4180/` after the rehearsal CA is trusted by your browser. Stop the host rehearsal with Ctrl+C after the walkthrough.

The HTTPS qualification exercises hostname and certificate validation, four framing policies, the matching paired-agent calls, and the synthetic transaction confirmations. An actual remote rehearsal also needs a private Node host with repository access and an authorized operator connection.

## Automaker-owned demo database

The automaker mock host owns a SQLite `factory_build` table keyed by synthetic VIN. The connector sends a single VIN lookup to the mock host's authenticated feed. The result identifies the client build revision and leaves current installed equipment unknown. SupercarDash does not ingest the table or use a vPIC network call.

Use SQLite 3.37 or newer with the `sqlite3` CLI. For a persistent database, create a private directory and set `SCD_AUTOMAKER_DEMO_DB` to an absolute SQLite file path inside it. Start the sandbox with that environment variable. Startup creates the table and seeds the sample VIN only if it is missing. A sandbox started without a path uses a temporary database cleaned up on normal shutdown.

The operator harness can apply the `incomplete` scenario or restore `nominal` with `await sandbox.feeds.select("automaker", scenario)`. Both update the client row and advance its revision. The connector suite verifies a client-side database correction is visible on both surfaces, persists across restart, and can be reset to the original synthetic build.

## Parts supplier-owned demo database

The supplier mock owns a separate SQLite database with catalog part identities, revisioned fitment sources, and applications linked to those sources. The authenticated connector asks for one part and position. It checks the returned conditions against the synthetic vehicle configuration through the existing fitment evaluator. A supersession nominates a candidate and cannot verify installation compatibility by itself.

Set `SCD_SUPPLIER_DEMO_DB` to an absolute file path in a private directory to keep the database across restarts. Use a different file from the automaker database. The seed operation preserves existing records. A run with no path uses a temporary database. The harness supports `await sandbox.feeds.select("supplier", "incompatible")` and `await sandbox.feeds.select("supplier", "nominal")` to switch and restore the fixture.

The connector tests exercise direct fit, an unresolved condition, an explicit exclusion, and supersession through both surfaces. A source withdrawal on the supplier side makes fitment and supersession unavailable and remains in force after restart.

## Retailer-owned demo database

The retailer mock owns a separate SQLite database for products, inventory, price snapshots, and simulated orders. The authenticated connector queries one part. SupercarDash still checks fitment before preparing a quote. After explicit sandbox confirmation, a retailer-side SQLite transaction rechecks stock and quote fields, creates a single receipt for the fixed sample order, and decrements stock once. Retries of the same sample order return that receipt. A fresh per-surface preview is required after restarting the sandbox.

Set `SCD_RETAILER_DEMO_DB` to an absolute file path in a private directory for persistence. Use a separate file from the automaker and supplier databases. A run with no path uses a temporary database. Use the `soldOut` and `nominal` scenarios to change availability; restoring nominal stock accounts for any simulated order already recorded. For a fresh order rehearsal with no history, choose a new demo database file.

Tests verify that a client-side price change blocks a stale confirmation, a stock loss blocks the order, and concurrent requests through the embed and paired agent yield one persisted order and one inventory decrement.

## Repair shop-owned demo database

The repair shop mock owns a separate SQLite database for service capabilities, maintenance rules, job definitions, professional confirmation, appointment slots, and simulated bookings. Its authenticated connector returns the requested service. SupercarDash resolves the job requirements against the vehicle configuration and offers a booking preview when exactly one eligible slot is available.

The shop-side transaction verifies the slot and job confirmation again when the user confirms. It records one simulated booking and marks the slot taken. Retrying the same fixed job replays its receipt, including after restart with a fresh preview. The slot shown in a repeat preview represents the existing simulated booking for that job.

Set `SCD_SHOP_DEMO_DB` to an absolute file path in a private directory for persistence. Use a separate file from the other three client databases. With no configured path, the sandbox uses a temporary file. The harness accepts the `taken` and `nominal` scenarios. Restoring nominal availability does not reopen a booked slot. Use a new demo database file to rehearse a fresh booking with no history.

Tests cover a shop-side maintenance rule edit, withdrawal of professional confirmation after preview, a slot taken after preview, concurrent confirmation across both surfaces, and receipt persistence after restart.

## Rehearse all four persistent databases together

To keep local demo state between operator sessions, use a private directory you control and give each client its own file:

```sh
mkdir -p "$HOME/supercardash-demo-data"
SCD_AUTOMAKER_DEMO_DB="$HOME/supercardash-demo-data/automaker.sqlite" \
SCD_SUPPLIER_DEMO_DB="$HOME/supercardash-demo-data/supplier.sqlite" \
SCD_RETAILER_DEMO_DB="$HOME/supercardash-demo-data/retailer.sqlite" \
SCD_SHOP_DEMO_DB="$HOME/supercardash-demo-data/shop.sqlite" \
node --import tsx examples/client-sandbox/server.mjs
```

For a clean automated restart rehearsal, run the connector suite. It creates four disposable SQLite files, qualifies an initial run, and restarts with the same files. The embed and agent both observe an incomplete automaker build and a withdrawn supplier source. The retailer order and shop booking replay their original receipts without changing inventory or taking a second slot. The suite checks the table ownership in each file and cleans up its disposable files.

```sh
node --import tsx --test --test-name-pattern='four isolated client databases' examples/client-sandbox/server.test.mjs
```

## Outbound client-agent delegation

Use **Ask the client agent** in any embed, or call `POST /agents/:client/lookup/delegate` with the matching paired-agent credential and an empty body. SupercarDash starts an independent Node mock agent process for that client and sends one typed, versioned task over local IPC. The worker queries the client-owned HTTP feed with a feed-read-only credential, proposes a result, and exits. It has no transaction credential.

| Client | Delegated task |
| --- | --- |
| Automaker | Propose a factory build from an exact synthetic VIN. |
| Supplier | Nominate the source-backed application for the requested part. |
| Retailer | Propose an in-stock offer with its price and snapshot time. |
| Shop | Propose a currently eligible appointment slot. |

SupercarDash performs a separate read through its existing deterministic workflow and publishes the proposal only when the independently checked result matches. A missing, conflicting, or unsupported proposal provides no authorization to act. Delegation does not satisfy the explicit preview prerequisite for a purchase or booking confirmation. The explicit preview and confirmation paths remain separate.

This is deterministic mock-agent delegation inside the sandbox. A persistent or externally hosted client reasoning agent would need an authenticated outbound transport and separately qualified tool permissions.

## Role-specific demo workspaces

Open each **Separate-origin mock site** from the directory.

- **Dealer and manufacturer** shows three synthetic vehicles with red, orange, and green service tiers, a mileage-based demo score, service alerts, and a lifetime archive. Importing the sample batch updates only the dealer's demo database and can be repeated without duplicates. The score illustrates scheduled-service urgency.
- **Parts supplier** shows application evidence and supersession candidates. Existing source and applicability checks determine the status displayed.
- **Retailer manager** shows catalog price, stock, and a one-item sandbox cart. Use **Add verified part to cart** in the embed, then refresh the workspace to see the saved line. Checkout still uses the explicit quote preview and confirmation with retailer-side stock and price revalidation.
- **Repair shop** shows the confirmed repair report, required parts and quantities, and appointment requests. After simulated confirmation, refresh the workspace to see the persisted appointment.

All records are synthetic. Embedded actions still use the scoped sandbox connector, and the paired-agent links open each client's own integration controls.

## Chat widget walkthrough

| Client | Try saying | Follow-up and result |
| --- | --- | --- |
| Dealer or manufacturer | Which service is due? | Provide DM-101. The assistant explains the demo fleet score and overdue service. |
| Parts supplier | Do these brake pads fit? | Provide sample-pad-kit and Touring Sport. The assistant checks the reviewed application. |
| Retailer | I need front brake pads | Choose **Use sample VIN**, then **One set**. Review installed equipment, verified fitment, stock and price, then choose **Add to cart**. The mock cart retains the VIN and reviewed configuration revision. |
| Repair shop | Book an appointment for brake work | Provide sample-pad-service. Review the parts and appointment, then reply “confirm booking” to create a simulated booking. |

Conversations use existing deterministic checks against the client-owned demo databases. The chat accepts the documented sample references and retains state only for the sandbox run. Cart and booking actions are explicit. Select **Connector test controls** to open the original structured-button interface.

### Specialist conversations

In local Integrations, select Vehicle manufacturer or Dealer for the same vehicle site.
Only one profile is active on that mock host. Approving a different profile retires
the prior pairing and requires a fresh installation. The other sites provide supplier
application checks, retailer fitment and cart, and shop job and appointment workflows.

Select **Enable specialist conversation and simulated client workflows** when pairing
to enable the conversation endpoint advertised by discovery. Without that grant
the managed pairing stays lookup-only. Direct follow-up operations remain restricted.
The mock site and paired client use synthetic records. Fleet priorities reflect recorded
service timing, not a warranty finding, mechanical inspection or resale certification.
