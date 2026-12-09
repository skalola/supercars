"use client";

import { useState } from "react";
import styles from "./BillingDashboard.module.css";

const metrics = [
  { id: "total", label: "Total" },
  { id: "input", label: "Input" },
  { id: "output", label: "Output" },
] as const;
type Metric = (typeof metrics)[number]["id"];
type UsageDay = { day: string } & Record<Metric, number>;

const dayLabel = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const compactTokens = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const fullTokens = new Intl.NumberFormat("en-US");
const dayMs = 86_400_000;

export function DailyUsageChart({ days, firstDay, lastDay }: { days: UsageDay[]; firstDay: string; lastDay: string }) {
  const [metric, setMetric] = useState<Metric>("total");
  const start = Date.parse(firstDay);
  const dayCount = Math.round((Date.parse(lastDay) - start) / dayMs) + 1;
  const byDay = new Map(days.map((day) => [day.day, day]));
  const points = Array.from({ length: dayCount }, (_, index) => {
    const time = new Date(start + index * dayMs);
    const day = time.toISOString().slice(0, 10);
    return { day, label: dayLabel.format(time), value: byDay.get(day)?.[metric] ?? 0 };
  });
  const max = Math.max(1, ...points.map(({ value }) => value));
  const label = metrics.find(({ id }) => id === metric)!.label;

  return <section className={styles.chart} aria-labelledby="daily-trend-heading">
    <div className={styles.sectionHeading}>
      <h3 id="daily-trend-heading">Daily usage</h3>
      <div className={styles.metricPicker} role="group" aria-label="Chart metric">
        {metrics.map(({ id, label }) => <button key={id} type="button" aria-pressed={metric === id} onClick={() => setMetric(id)}>
          {label}
        </button>)}
      </div>
    </div>
    <p role="status" className={styles.visuallyHidden}>{label} tokens chart. See the daily breakdown for exact values.</p>
    <div className={styles.plot} aria-hidden="true">
      <ol className={styles.yAxis}>
        <li>{compactTokens.format(max)}</li>
        <li>{compactTokens.format(max / 2)}</li>
        <li>0</li>
      </ol>
      <div className={styles.plotArea}>
        {points.map(({ day, label, value }) => <div className={styles.barSlot} key={day} title={`${label} · ${fullTokens.format(value)} tokens`}>
          <span className={styles.bar} style={{ height: `${100 * value / max}%` }} />
        </div>)}
      </div>
      <div className={styles.xAxis}>
        <span>{dayLabel.format(start)}</span>
        <span>{dayLabel.format(Date.parse(lastDay))}</span>
      </div>
    </div>
  </section>;
}
