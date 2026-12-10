"use client";

import { useEffect, useState, type KeyboardEvent, type MouseEvent } from "react";
import { AgentPlayback, AgentProductScene, businessContexts, type BusinessContext } from "./AgentConversation";
import {
  BookingAgentScene, EmbeddedAgentReplay, HistoryReplay, MaintenanceReplay, PartsAgentScene,
  ProductReplay, RepairReplay, VehiclePassportReplay, VehicleConfigurationReplay, MaintenanceServiceActions, PartsReplay, HistoryRecordUpdate, type ClientScene,
} from "./ProductReplay";

const experiences = [
  { label: "Vehicle", id: "product", title: "Know the car beyond the VIN." },
  { label: "Maintenance", id: "capabilities", title: "Turn vehicle history into service opportunities." },
  { label: "Repair", id: "repair", title: "Understand the complete repair." },
  { label: "Parts", id: "verification", title: "Find the right parts. Build the complete cart." },
  { label: "Booking", id: "ecosystem", title: "From conversation to service bay." },
  { label: "History", id: "brain", title: "Every service becomes part of the car." },
] as const;

const aliases: Record<string, string> = { integration: "product", configuration: "product", adaptive: "verification", "job-basket": "verification" };

function readExperience(hash: string) {
  const id = hash.slice(1);
  const index = experiences.findIndex(item => item.id === (aliases[id] ?? id));
  return index < 0 ? 0 : index;
}

const panels = [
  <AgentProductScene key="vehicle" scene="vehicle" visuals={{ passport: <VehiclePassportReplay />, configuration: <VehicleConfigurationReplay /> }} />,
  <AgentProductScene key="maintenance" scene="maintenance" visuals={{ maintenance: <MaintenanceReplay />, serviceActions: <MaintenanceServiceActions /> }} />,
  <AgentProductScene key="repair" scene="repair" visuals={{ repair: <RepairReplay />, parts: <PartsReplay continueToCart /> }} />,
  <PartsAgentScene key="parts" />,
  <BookingAgentScene key="booking" />,
  <AgentProductScene key="history" scene="history" visuals={{ history: <HistoryReplay />, recordUpdate: <HistoryRecordUpdate /> }} />,
];

export function UnifiedAgentWorkspace() {
  const [selected, setSelected] = useState(0);
  const [audience, setAudience] = useState<BusinessContext>("Vehicle owner");
  const panel = experiences[selected];

  useEffect(() => {
    function synchronize() {
      const hash = window.location.hash;
      setSelected(readExperience(hash));
    }
    synchronize();
    window.addEventListener("hashchange", synchronize);
    window.addEventListener("popstate", synchronize);
    return () => {
      window.removeEventListener("hashchange", synchronize);
      window.removeEventListener("popstate", synchronize);
    };
  }, []);

  useEffect(() => {
    const button = document.getElementById(`agent-tab-${selected}`);
    const rail = button?.parentElement;
    if (!button || !rail || rail.scrollWidth <= rail.clientWidth) return;
    const tabBounds = button.getBoundingClientRect();
    const railBounds = rail.getBoundingClientRect();
    if (tabBounds.right > railBounds.right) rail.scrollLeft += tabBounds.right - railBounds.right + 8;
    else if (tabBounds.left < railBounds.left) rail.scrollLeft -= railBounds.left - tabBounds.left + 8;
  }, [selected]);

  function select(index: number, hash = `#${experiences[index].id}`) {
    if (index === selected) return;
    window.history.pushState(null, "", hash);
    setSelected(index);
  }

  function handleKeys(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? experiences.length - 1
      : (index + (event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1) + experiences.length) % experiences.length;
    select(next);
    document.getElementById(`agent-tab-${next}`)?.focus({ preventScroll: true });
  }

  function followResult(event: MouseEvent<HTMLElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const href = (event.target as HTMLElement).closest("a")?.getAttribute("href");
    if (!href?.startsWith("#") || (!experiences.some(item => `#${item.id}` === href) && !Object.hasOwn(aliases, href.slice(1)))) return;
    event.preventDefault();
    select(readExperience(href), href);
    document.getElementById("agent-tabpanel")?.focus({ preventScroll: true });
  }

  return <div className="home-container unified-agent-section" role="region" aria-label="SupercarDash Agent workspace">
    {experiences.map(({ id }) => <span key={id} id={id} className="home-anchor unified-agent-anchor" />)}
    {Object.keys(aliases).map(id => <span key={id} id={id} className="home-anchor unified-agent-anchor" />)}
    <div className="unified-agent-shell" onClick={followResult}>
      <div className="unified-agent-nav" role="tablist" aria-label="Agent experiences">
        {experiences.map(({ label }, index) => <button type="button" key={label} id={`agent-tab-${index}`}
          role="tab" aria-controls="agent-tabpanel" aria-selected={selected === index} tabIndex={selected === index ? 0 : -1}
          onClick={() => select(index)} onKeyDown={event => handleKeys(event, index)}>{label}</button>)}
      </div>
      <div className="unified-agent-main" id="agent-tabpanel" role="tabpanel" aria-labelledby={`agent-tab-${selected}`} tabIndex={0}>
        <div className="unified-agent-header full-agent-header">
          <h2 title={panel.title}>{panel.title}</h2>
          <label>Business context
            <select value={audience} onChange={event => setAudience(event.target.value as BusinessContext)}>
              {businessContexts.map(context => <option key={context}>{context}</option>)}
            </select>
          </label>
        </div>
        <AgentPlayback audience={audience}><ProductReplay>{panels[selected]}</ProductReplay></AgentPlayback>
        <div className="demo-agent-composer" role="group" aria-label="Demo input composer">
          <div className="demo-agent-input">
            <input readOnly tabIndex={-1} placeholder="Ask about your vehicle…" aria-label="Preview input" aria-describedby="demo-composer-note" />
            <a href="/developers/assistant" className="demo-agent-send" aria-label="Open the live assistant" data-cta="workspace_live_assistant"><span aria-hidden="true">↑</span></a>
          </div>
          <p id="demo-composer-note">Guided demo. <a href="/developers/assistant" data-cta="workspace_live_assistant_note">Ask your own question in the assistant.</a></p>
        </div>
      </div>
    </div>
  </div>;
}


export function EnterpriseAgentWorkspace() {
  const [scenario, setScenario] = useState<ClientScene>("retailer");

  useEffect(() => {
    function synchronize() {
      if (window.location.hash === "#service-integration") setScenario("embeddedService");
    }
    synchronize();
    window.addEventListener("hashchange", synchronize);
    return () => window.removeEventListener("hashchange", synchronize);
  }, []);

  return <div className="enterprise-agent-workspace" role="region" aria-label="Embedded enterprise agent demonstration">
    <AgentPlayback audience="Vehicle owner">
      <ProductReplay><EmbeddedAgentReplay scenario={scenario} setScenario={setScenario} /></ProductReplay>
    </AgentPlayback>
  </div>;
}
