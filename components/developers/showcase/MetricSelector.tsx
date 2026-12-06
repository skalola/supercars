"use client";
import { useState } from "react";
import { Choices } from "./Choices";
type Metric = { name: string; correct: number; median: number; tokens: number; calls: number };
export function MetricSelector({ metrics, total }: { metrics: Metric[]; total: number }) {
  const [i, set] = useState(0);
  const labels = ["Correct answers", "Median generation time", "Text tokens"];
  const values = metrics.map((m) => [m.correct, m.median, m.tokens][i]);
  const max = i === 0 ? total : Math.max(...values, 1);
  return (
    <>
      <Choices name="Benchmark measure" value={i} change={set} labels={labels} />
      <div className="metric-plot">
        {metrics.map((m, n) => (
          <div key={m.name}>
            <span>{m.name}</span>
            <div className="metric-track">
              <i style={{ width: (values[n] / max) * 100 + "%" }} />
            </div>
            <strong>
              {i === 0
                ? values[n] + "/" + total
                : i === 1
                  ? (values[n] / 1000).toFixed(2) + " s"
                  : values[n].toLocaleString("en-US")}
            </strong>
          </div>
        ))}
      </div>
      <p className="source-note">
        {
          [
            "Numeric agreement with the recorded reference.",
            "Median model generation duration across four runs.",
            "Reported input and output text tokens across all four runs.",
          ][i]
        }
      </p>
    </>
  );
}
