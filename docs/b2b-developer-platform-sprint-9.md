# SupercarDash B2B Developer Platform — Sprint 9

Sprint 9 adds a bounded integration center without introducing a queue, worker, polling loop, or second deployment. Asynchronous infrastructure remains deferred until measured workloads exceed bounded request execution.

## Batch contract

- Vehicle-resolution batches accept 1–10 inputs and execute sequentially for at most eight seconds.
- Each item succeeds or fails independently. Failures use bounded codes and do not erase successful results.
- One durable run row stores aggregate counts and a resumable checkpoint. It does not duplicate input or result payloads.
- An idempotency key is bound to a hash of the input. Reusing it with different input fails closed.
- One batch consumes one separately entitled quota unit. Test credentials remain restricted to permitted fixtures.

## Adapter and webhook gates

- An organization/environment/workflow adapter must be explicitly `VALIDATED`; draft, paused, cross-tenant, and cross-environment adapters cannot run.
- Webhooks require the validated adapter, a non-local HTTPS URL, a signing-key reference, and a deployment allowlist entry for the exact hostname.
- Signing secrets remain in server configuration and are never stored or displayed. Delivery uses an HMAC-SHA256 signature, a three-second timeout, and no automatic retry loop.
- Adapter checkpoints record run position and bounded delivery failure counts. Detailed per-request or per-item event rows are not created.

## Persistence boundary

The additive `EnterpriseIntegrationAdapter` and `EnterpriseBatchRun` tables belong only to the enterprise organization control plane. The migration does not alter consumer accounts, vehicles, payments, fulfillment, parts commerce, or community data. It is committed for isolated Neon branch validation and is not applied live by this sprint.
