# Retailer-branded Parts Inquiries example

This small Node 20+ web app renders the SupercarDash Parts Inquiries API in a retailer-branded interface. Your customers use your pages. Calls to SupercarDash and the credential stay on the retailer's server.

## Start with the Ferrari sandbox

1. [Start the demo workspace](https://developers.supercardash.com/assistant) and create a [scoped Ferrari test key](https://developers.supercardash.com/console).
2. Put the key and the synthetic dataset revision shown at issuance in your server environment as `SUPERCARDASH_API_KEY` and `SUPERCARDASH_DATASET_REVISION`.
3. From a checkout of the repository, run `node examples/retailer-embed/server.mjs` and open `http://127.0.0.1:4176`.
4. Send “I need four front brake pads for a 2014 Ferrari 458 Italia. OEM only.” Choose “demonstration brake package A” when asked. The synthetic basket should show two packages and a recorded total of $390.00.
5. Request “Change the front brake pads quantity to two” to see a continuation produce one package and a recorded total of $195.00, while the sample stock snapshot is current.

## Reuse the workflow

- `inquiries.mjs` owns the server-side API contract and continuation state. It sends `solutionVersion: "1.0"`, keeps the latest conversation and run IDs, and maintains the exact payload and idempotency key across an ambiguous response, timeout, pending result, or rate limit.
- `view.mjs` owns presentation. It escapes catalog and result text and displays fitment conditions, package counts, and any supported total.
- `server.mjs` binds to loopback and creates short-lived, in-memory browser sessions for the rehearsal. Production integrations should connect the client to their existing authenticated server, persist per-user conversation and pending-turn state, and enforce their own request budgets. Obtain catalog rights and approve real-data acceptance before switching to a production key.

Run the contract tests with `node --test examples/retailer-embed/inquiries.test.mjs`.
