import receipt from "@/docs/intelligence-consolidation-measurements.json";
import { MetricSelector } from "./MetricSelector";

const arms = [
  ["Unaided model", "unaided"],
  ["Engineering tools", "tools"],
  ["Tools + retrieval", "hybrid"],
] as const;
const rows = receipt.cases;
const metrics = arms.map(([name, key]) => {
  const runs = rows.map((row) => row[key]);
  const times = runs.map((r) => r.generationMs).sort((a, b) => a - b);
  const middle = Math.floor(times.length / 2);
  const input = runs.reduce((a, r) => a + r.inputTextTokens, 0),
    output = runs.reduce((a, r) => a + r.outputTextTokens, 0);
  return {
    name,
    correct: runs.filter(
      (r, i) =>
        r.answer
          .replace(/^.* gives /, "")
          .replace(/\.$/, "")
          .replace("ΔK", "K difference") === rows[i].reference,
    ).length,
    median: times.length % 2 ? times[middle] : (times[middle - 1] + times[middle]) / 2,
    p95: times[Math.ceil(times.length * 0.95) - 1],
    tokens: input + output,
    input,
    output,
    answered: runs.filter((r) => r.answer).length,
    calls: runs.reduce((a, r) => a + r.calls, 0),
  };
});
export function BenchmarkResults() {
  return (
    <section id="benchmarks" className="show-section">
      <p className="show-tag">Benchmarks</p>
      <h2>What the tools changed.</h2>
      <p>
        Four owner and shop inquiries tested motor power, temperature change and flow. Compare accuracy,
        generation time and usage on the same local model.
      </p>
      <MetricSelector total={rows.length} metrics={metrics} />
      <details>
        <summary>Detailed run metrics</summary>
        <dl>
          {metrics.map((m) => (
            <div key={m.name}>
              <dt>{m.name}</dt>
              <dd>
                {m.answered}/{rows.length} answered · {m.calls} calls · {(m.p95 / 1000).toFixed(2)} s p95 ·{" "}
                {m.input} input and {m.output} output text tokens
              </dd>
            </div>
          ))}
        </dl>
      </details>
      <details>
        <summary>Benchmark methodology</summary>
        <p>
          Recorded {receipt.date}, snapshot 270c399. The development measurement artifact includes four
          audience–question pairs and three distinct previously seen prompts. The {receipt.model} ran unaided,
          with engineering tools, and with tools plus retrieval. Correctness uses the recorded numeric
          reference and equivalent units. Timing covers generation. Text tokens exclude schema overhead.
        </p>
        <p>
          Dollar cost, field outcomes and independent technician grades remain unmeasured. A separate blind
          A1–A8 deterministic replay scored 0/8 for each audience. Fitment coverage and comparisons with
          commercial systems need independent datasets.
        </p>
      </details>
    </section>
  );
}
