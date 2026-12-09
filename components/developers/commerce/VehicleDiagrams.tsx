"use client";

import { useState } from "react";
import { configurationNames, configurationRecord, revisions, systems } from "./configurations";

function SystemControls({ selected, select }: { selected: number; select: (index: number) => void }) {
  return <div className="commerce-controls" role="group" aria-label="Vehicle systems">
    {systems.map(({ name }, index) => <button key={name} type="button" aria-pressed={selected === index} onClick={() => select(index)} data-cta={`system_${name.toLowerCase()}`}>{name}</button>)}
  </div>;
}

export function VehicleDrawing({ selected, affected = [], select }: { selected: number; affected?: readonly string[]; select?: (index: number) => void }) {
  const [x, y] = systems[selected].position;
  return (
    <svg className="commerce-vehicle-svg" viewBox="0 0 570 294" role="img" aria-label={`Vehicle engineering schematic with ${systems[selected].name.toLowerCase()} highlighted`}>
      <title>Vehicle engineering schematic</title>
      <g className="commerce-datum">
        <path d="M22 147H545M96 29V269M496 29V269M96 273H496M106 269l-10 4 10 4m380-8 10 4-10 4" />
        <text x="227" y="286">COMPONENT RELATIONSHIPS</text>
      </g>
      <g className="commerce-car">
        <path d="M63 117Q65 72 128 55L213 51 266 41 360 41 406 54 478 63Q509 72 516 108V186Q509 222 478 231L406 240 360 253 266 253 213 243 128 239Q65 222 63 177Z" />
        <path d="M77 101l38-28 109-6m-147 126 38 28 109 6M394 72l82 10 27 24m-109 116 82-10 27-24M82 126v42m415-42v42" />
        <path d="M220 77l45-14h97l37 20-24 30H257zm0 140 45 14h97l37-20-24-30H257zM254 117h128v60H254zM278 120v54m74-54v54" />
        <path d="M117 108h93v78h-93zM132 120h65v54h-65zM136 132h57m-57 14h57m-57 14h57M213 135h45m-45 25h45M383 132h87v31h-87" />
        <rect x="145" y="56" width="52" height="32" rx="8" /><rect x="145" y="206" width="52" height="32" rx="8" />
        <rect x="421" y="62" width="53" height="32" rx="8" /><rect x="421" y="200" width="53" height="32" rx="8" />
        <path d="M171 89v28m0 60v28m276-111v37m0 31v37M204 72h215m-215 150h215" />
        <path d="M66 118l-13 9v40l13 9m449-60 12 12v38l-12 12" />
      </g>
      <g className="commerce-active-path" key={selected}>
        <path d={`M${x} ${y}H${x < 280 ? 245 : 387}V146H285`} />
        <circle cx="285" cy="146" r="5" />
      </g>
      {systems.map(({ name, position }, index) => <g key={name} className="commerce-hotspot" data-active={index === selected} data-affected={affected.includes(name)} data-interactive={Boolean(select)} onClick={select ? () => select(index) : undefined} aria-hidden="true">
        <circle cx={position[0]} cy={position[1]} r="19" className="commerce-hit-target" />
        <circle cx={position[0]} cy={position[1]} r="11" /><text x={position[0]} y={position[1] + 3} textAnchor="middle">{index + 1}</text>
      </g>)}
    </svg>
  );
}

export function HeroVehicle() {
  const [selected, select] = useState(1);
  const system = systems[selected];
  return (
    <figure className="commerce-board commerce-hero-board">
      <div className="commerce-board-label"><span><i /> Vehicle configuration</span><span>SCHEMATIC / 01</span></div>
      <VehicleDrawing selected={selected} select={select} />
      <SystemControls selected={selected} select={select} />
      <ol className="commerce-mini-flow" aria-label="Vehicle context">
        {["VIN", "Factory build", "Installed parts", "Modifications", "Compatible parts"].map((label) => <li key={label}>{label}</li>)}
      </ol>
      <figcaption aria-live="polite"><strong>{system.name}</strong><span>{system.interfaces}</span></figcaption>
    </figure>
  );
}

export function ConfigurationExplorer() {
  const [revision, change] = useState(0);
  const [selected, select] = useState(1);
  const current = revisions[revision];
  const record = configurationRecord(revision, selected);
  return (
    <div className="commerce-board">
      <div className="commerce-board-label"><span><i /> Same original VIN</span><span>ILLUSTRATIVE · {current.id}</span></div>
      <div className="commerce-controls commerce-choice-bar" role="group" aria-label="Configuration revision">
        {configurationNames.map((label, index) => <button key={label} type="button" aria-pressed={revision === index} data-cta={`configuration_${index}`} onClick={() => { change(index); select(index === 2 ? 0 : 1); }}>{label}</button>)}
      </div>
      <div className="commerce-diagram-split">
        <div><VehicleDrawing selected={selected} select={select} affected={current.affected} /><SystemControls selected={selected} select={select} /></div>
        <div className="commerce-inspector" aria-live="polite">
          <span className="home-overline">{current.title}</span>
          <h3>{record.component}</h3>
          <dl><div><dt>Revision</dt><dd>{current.changes}</dd></div><div><dt>Maintenance</dt><dd>{current.service}</dd></div><div><dt>Fitment</dt><dd>{record.compatible}</dd></div><div><dt>Retained rules</dt><dd>{current.unaffected}</dd></div></dl>
        </div>
      </div>
    </div>
  );
}

const layers = ["Vehicle instance", "Assembly", "Installed component", "Physical interfaces", "Compatible parts"];

export function ComponentGraph() {
  const [selected, select] = useState(1);
  const [layer, setLayer] = useState(2);
  const [revision, setRevision] = useState(0);
  const system = systems[selected];
  const record = configurationRecord(revision, selected);
  const path = ["Same original VIN", system.assembly, record.component, record.interfaces, record.compatible];
  return (
    <div className="commerce-board">
      <div className="commerce-board-label"><span><i /> Configuration graph</span><span>ILLUSTRATIVE RECORDS</span></div>
      <SystemControls selected={selected} select={select} />
      <ol className="commerce-graph" aria-label="Component relationships">
        {layers.map((label, index) => <li key={label}>
          <button type="button" aria-pressed={layer === index} onClick={() => setLayer(index)}>
            <span>{label}</span><strong>{path[index]}</strong>
          </button>
        </li>)}
      </ol>
      <div className="commerce-diagram-split commerce-graph-details">
        <div className="commerce-inspector" aria-live="polite">
          <span className="home-overline">{layers[layer]}</span><h3>{path[layer]}</h3>
          <dl><div><dt>Identity</dt><dd>{record.component} · {record.designation}</dd></div><div><dt>Status</dt><dd>{record.status}</dd></div><div><dt>Interfaces</dt><dd>{record.interfaces}</dd></div><div><dt>Evidence</dt><dd>{record.evidence}</dd></div><div><dt>Compatibility</dt><dd>{record.compatible}</dd></div></dl>
        </div>
        <div className="commerce-revision">
          <h3>Configuration genealogy</h3>
          <ol>
            {revisions.map((item, index) => <li key={item.id}><button type="button" aria-pressed={revision === index} onClick={() => setRevision(index)}>
              <span>{index ? "BRANCH FROM R01" : "BASELINE"}</span><strong>{item.id} · {item.title}</strong>
            </button></li>)}
          </ol>
        </div>
      </div>
    </div>
  );
}
