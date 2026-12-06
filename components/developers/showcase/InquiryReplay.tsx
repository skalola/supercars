"use client";
import { useEffect, useState } from "react";
import examples from "@/examples/parts-pilot/fitment-preview.json";

export function InquiryReplay() {
  const [sample, setSample] = useState(1),
    [step, setStep] = useState(3),
    [playing, setPlaying] = useState(false);
  const row = examples[sample];
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (step < 3) setStep(step + 1);
      if (step >= 2) setPlaying(false);
    }, 850);
    return () => clearTimeout(timer);
  }, [step, playing]);
  const stages = [
    ["Vehicle context", sample === 2 ? "2018 Ferrari 488 GTB" : "2014 Ferrari 458 Italia"],
    ["Application records", row.response.evidenceReferences.join(" · ")],
    ["Catalog decision", row.response.summary],
  ];
  return (
    <div className="lab-workspace">
      <div className="lab-caption">
        <span>Recorded API response</span>
        <span>Synthetic Ferrari catalog</span>
      </div>
      <div className="choice-row" aria-label="Recorded scenario">
        {examples.map((e, i) => (
          <button
            key={e.id}
            aria-pressed={i === sample}
            onClick={() => {
              setSample(i);
              setStep(3);
              setPlaying(false);
            }}
          >
            {e.label}
          </button>
        ))}
      </div>
      <div className="trace-grid">
        <div>
          <small>Incoming inquiry</small>
          <blockquote>{row.message}</blockquote>
          <a href={"/developers/assistant?example=" + row.id}>Open editable inquiry →</a>
        </div>
        <div className="trace-list" aria-live="polite">
          {stages.slice(0, step).map(([title, detail]) => (
            <div key={title}>
              <small>{title}</small>
              <p>{detail}</p>
            </div>
          ))}
          {step === 0 && <p>Ready to replay the recorded response.</p>}
        </div>
      </div>
      <div className="trace-controls">
        <button
          onClick={() => {
            setStep(0);
            setPlaying(true);
          }}
        >
          Replay
        </button>
        <button disabled={!playing && step === 3} onClick={() => setPlaying(!playing)}>
          {playing ? "Pause" : "Resume"}
        </button>
        <button
          onClick={() => {
            setStep(0);
            setPlaying(false);
          }}
        >
          Reset
        </button>
        <span>{step} / 3 fields shown</span>
      </div>
    </div>
  );
}
