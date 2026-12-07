"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { useCases } from "@/app/developers/homepage-config";

export function UseCases() {
  const [selected, select] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  function navigate(event: KeyboardEvent, index: number) {
    const last = useCases.length - 1;
    const next = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(next);
    tabs.current[next]?.focus();
  }

  return (
    <div className="home-usecases">
      <div className="home-tabs" role="tablist" aria-label="Use cases by industry">
        {useCases.map((item, index) => (
          <button key={item.id} ref={(node) => { tabs.current[index] = node; }} id={`tab-${item.id}`}
            role="tab" type="button" aria-selected={selected === index} tabIndex={selected === index ? 0 : -1}
            aria-controls={`case-${item.id}`} data-cta={`use_case_${item.id}`}
            onClick={() => select(index)} onKeyDown={(event) => navigate(event, index)}>
            {item.buyer}
          </button>
        ))}
      </div>
      {useCases.map((item, index) => (
        <div key={item.id} className="home-panel home-case" role="tabpanel" id={`case-${item.id}`} aria-labelledby={`tab-${item.id}`} hidden={selected !== index}>
          <h3>{item.title}</h3>
          <p>{item.problem}</p>
          <ol className="home-process" aria-label="Workflow">
            {item.workflow.map((stage, stageIndex) => (
              <li key={stage}><span className="home-overline">{["Input", "Decision", "Output"][stageIndex]}</span><strong>{stage}</strong></li>
            ))}
          </ol>
          <p><span className="home-placeholder">{item.metric}</span></p>
          <div className="home-actions">
            <a className="home-button home-primary" href="#pilot" data-pilot={item.id} data-cta={`${item.id}_pilot`}>{item.cta}</a>
            <a href={`?sample=${item.id}#pilot-demo`} data-cta={`${item.id}_sample`}>Try a sample document <span aria-hidden="true">↗</span></a>
          </div>
        </div>
      ))}
    </div>
  );
}
