"use client";
export function Choices({
  labels,
  value,
  change,
  name,
}: {
  labels: readonly string[];
  value: number;
  change: (i: number) => void;
  name: string;
}) {
  return (
    <div className="choice-row" role="group" aria-label={name}>
      {labels.map((label, i) => (
        <button type="button" key={label} aria-pressed={value === i} onClick={() => change(i)}>
          {label}
        </button>
      ))}
    </div>
  );
}
