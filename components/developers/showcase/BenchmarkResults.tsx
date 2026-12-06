import receipt from "@/docs/intelligence-consolidation-measurements.json";

export function BenchmarkResults() {
  const rows = receipt.cases;
  const arms = [
    { name: "Unaided model", key: "unaided" },
    { name: "Engineering tools", key: "tools" },
    { name: "Tools + retrieval", key: "hybrid" },
  ] as const;
  // The reference rubric includes equivalent wording for 0 K difference. Grade the recorded engineering answer against it.
  const correct = (answer: string, reference: string) => {
    const normalized = answer
      .replace(/^.* gives /, "")
      .replace(/\.$/, "")
      .replace("ΔK", "K difference");
    return normalized === reference;
  };
  return (
    <section id="benchmarks" className="show-section">
      <p className="show-tag">Evaluation lab</p>
      <h2>What the tools changed</h2>
      <p>
        Four owner and shop inquiries tested motor power, temperature change and flow. Each run used the same
        on-device model.
      </p>
      <div className="show-benchmarks">
        {arms.map((arm) => {
          const values = rows.map((r) => r[arm.key]);
          const hits = values.filter((v, i) => correct(v.answer, rows[i].reference)).length;
          const times = values.map((v) => v.generationMs).sort((a, b) => a - b);
          const midpoint = Math.floor(times.length / 2);
          const median = times.length % 2 ? times[midpoint] : (times[midpoint - 1] + times[midpoint]) / 2;
          return (
            <div className="show-benchmark" key={arm.key}>
              <h3>{arm.name}</h3>
              <div className="show-bar">
                <span style={{ width: `${(hits / rows.length) * 100}%` }} />
              </div>
              <b>
                {hits}/{rows.length} correct
              </b>
              <span>{(median / 1000).toFixed(2)} s median</span>
              <details>
                <summary>Run metrics</summary>
                <p>
                  {values.filter((v) => v.answer).length}/{rows.length} answered ·{" "}
                  {values.reduce((s, v) => s + v.calls, 0)} calls ·{" "}
                  {(times[Math.ceil(times.length * 0.95) - 1] / 1000).toFixed(2)} s p95
                </p>
                <p>
                  {values.reduce((s, v) => s + v.inputTextTokens, 0)} input /{" "}
                  {values.reduce((s, v) => s + v.outputTextTokens, 0)} output text tokens.
                </p>
              </details>
            </div>
          );
        })}
      </div>
      <details>
        <summary>Benchmark methodology</summary>
        <p>
          Development measurements from {receipt.date}, revision 270c399. Four audience–question pairs cover
          three distinct, previously seen questions. Correctness uses the numeric reference and equivalent
          units. Timing covers generation. Text tokens exclude schema overhead. These runs have no measured
          dollar cost, independent technician grade or field outcome.
        </p>
        <p>
          The separate prior blind A1–A8 deterministic replay scored 0/8 for each audience. Fresh
          authenticated testing, safety grading and comparable commercial parts benchmarks remain open.
        </p>
      </details>
    </section>
  );
}
