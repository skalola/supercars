import benchmarks from "@/app/developers/homepage-benchmarks.json";

type Point = { label: string; accuracyPercent: number | null; secondsPerCase: number | null };
const points: Point[] = benchmarks.points;
const plotted = points.filter((point): point is { label: string; accuracyPercent: number; secondsPerCase: number } =>
  point.accuracyPercent !== null && point.secondsPerCase !== null);
const maxTime = Math.max(1, ...plotted.map((point) => point.secondsPerCase));
const placeholder = benchmarks.status === "placeholder";

export function Benchmarks() {
  return (
    <div className="home-benchmark-grid">
      <figure className="home-panel home-chart">
        <div className="home-chart-head">
          <h3>Accuracy vs. time per case</h3>
          {placeholder && <span className="home-badge">Awaiting measured results</span>}
        </div>
        <div className="home-chart-plot" aria-hidden="true">
          <i>Accuracy (%)</i>
          <div className="home-chart-field">
            {plotted.map((point, index) => (
              <span key={point.label} style={{ left: `${100 * point.secondsPerCase / maxTime}%`, bottom: `${point.accuracyPercent}%` }}>{index + 1}</span>
            ))}
            {plotted.length === 0 && <b>Results pending</b>}
          </div>
          <small>Time per case (seconds) →</small>
        </div>
        <table>
          <thead><tr><th scope="col">Workflow</th><th scope="col">Accuracy</th><th scope="col">Time / case</th></tr></thead>
          <tbody>{points.map((point) => <tr key={point.label}>
            <th scope="row">{point.label}</th>
            <td>{point.accuracyPercent === null ? <span className="home-placeholder">{"{{METRIC: fitment accuracy %}}"}</span> : `${point.accuracyPercent}%`}</td>
            <td>{point.secondsPerCase === null ? <span className="home-placeholder">{"{{METRIC: seconds per case}}"}</span> : `${point.secondsPerCase} sec`}</td>
          </tr>)}</tbody>
        </table>
      </figure>
      <div className="home-benchmark-notes">
        <p>Evaluate the same VIN and part cases against your review workflow. Score whether the application was correct and how long it took to reach a disposition.</p>
        <details className="home-disclosure">
          <summary data-cta="benchmark_methodology">Methodology</summary>
          <p>Reviewers establish the expected result from catalog and service evidence. Run both workflows on the same cases with the same inputs. Count incorrect matches and clarification requests separately, and include review time in both workflows.</p>
          <p><span className="home-placeholder">{"{{DATASET: evaluated case count and mix}}"}</span></p>
        </details>
      </div>
    </div>
  );
}
