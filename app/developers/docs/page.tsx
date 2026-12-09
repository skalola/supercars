import Link from "next/link";
import { SANDBOX_PART_ID, SANDBOX_VEHICLE_FIXTURES } from "@/modules/enterprise/domain/sandbox-policy";

export default function DeveloperDocsPage() {
  const example = `curl https://api.supercardash.com/api/v1/vehicles/resolve \\
  -H "Authorization: Bearer $SUPERCARDASH_API_KEY" \\
  -H "Content-Type: application/json" \\
  -H "X-Request-Id: your-request-id" \\
  -d '{"mode":"VIN","vin":"${SANDBOX_VEHICLE_FIXTURES[0].vin}"}'`;
  return (
    <main className="developer-main developer-docs">
      <aside className="developer-panel"><p className="developer-kicker">API v1</p><a href="#authentication">Authentication</a><a href="#resolution">Vehicle resolution</a><a href="#fitment">Fitment evaluation</a><a href="#orchestration">Intelligence evaluation</a><a href="#batch">Bounded batches</a><a href="#sandbox">Sandbox limits</a><a href="#errors">Errors and quotas</a></aside>
      <article className="developer-panel developer-prose">
        <h1>Enterprise API documentation</h1>
        <p>All authenticated responses use the same versioned envelope: request ID, data or structured error, evidence, warnings, unresolved attributes, and usage.</p>
        <h2 id="authentication">Authentication</h2>
        <p>Send a reveal-once key as <code>Bearer scd_test.keyId.secret</code> or <code>Bearer scd_live.keyId.secret</code>. Keys are scoped by organization, environment, operation, and manufacturer.</p>
        <h2 id="resolution">Vehicle resolution</h2>
        <p><code>POST /api/v1/vehicles/resolve</code> accepts a VIN or make/model identity and requires <code>vehicle:resolve</code>.</p>
        <pre>{example}</pre>
        <h2 id="fitment">Fitment evaluation</h2>
        <p><code>POST /api/v1/fitment/evaluate</code> accepts a part UUID and vehicle identity. Results are verified, conditional, incompatible, or insufficient information. Missing positive records never become invented incompatibility.</p>
        <h2 id="orchestration">Intelligence evaluation</h2>
        <p><code>POST /api/v1/intelligence/evaluate</code> resolves the vehicle once and evaluates <code>SERVICE</code>, <code>MECHANIC</code>, or <code>PARTS</code>. Products without both action and abstention benchmark coverage return <code>BENCHMARK_GATE_NOT_MET</code> instead of an unvalidated recommendation.</p>
        <h2 id="batch">Bounded batches and webhooks</h2>
        <p><code>POST /api/v1/batches/vehicle-resolution</code> requires <code>batch:execute</code>, a validated organization adapter, an <code>Idempotency-Key</code>, and 1–10 vehicle inputs. Execution stops before eight seconds and returns a resumable checkpoint. Completed validated workflows may deliver a signed webhook only to an administrator-allowlisted HTTPS host.</p>
        <h2 id="sandbox">Sandbox limits</h2>
        <p>Test keys are deliberately low-volume and accept only these licensed demonstration identities:</p>
        <ul>{SANDBOX_VEHICLE_FIXTURES.map((fixture) => <li key={fixture.vin}><strong>{fixture.label}</strong> — <code>{fixture.vin}</code></li>)}</ul>
        <p>The synthetic parts-evaluation fixture uses <code>{SANDBOX_PART_ID}</code>. Test evaluation never reads private owner history or unrestricted production parts data.</p>
        <h2 id="errors">Errors and quotas</h2>
        <p>Use the response <code>requestId</code> for support. A 429 response means the organization’s configured window is exhausted. The API does not poll, and usage is aggregated into bounded window rows.</p>
        <p><Link href="/developers/playground?mode=api">Run this request in the API console →</Link></p>
      </article>
    </main>
  );
}
