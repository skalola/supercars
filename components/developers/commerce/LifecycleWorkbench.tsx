"use client";

import { useEffect, useState, type KeyboardEvent, type MouseEvent } from "react";
import { AgentPlayback, AgentProductScene } from "./AgentConversation";
import {
  BookingAgentScene, EmbeddedAgentReplay, HistoryReplay, MaintenanceReplay, PartsAgentScene,
  ProductReplay, RepairReplay, VehicleReplay, WorkspaceOverview,
} from "./ProductReplay";

const experiences = [
  { label: "Overview", id: "integration", title: "The complete journey", copy: "Follow one vehicle from service history to a shop review draft." },
  { label: "Vehicle", id: "product", title: "Know the car beyond the VIN.", copy: "Use the factory record and documented work to establish what’s installed." },
  { label: "Maintenance", id: "capabilities", title: "Turn vehicle history into service opportunities.", copy: "Review completed work and the next applicable service." },
  { label: "Repair", id: "repair", title: "Understand the complete repair.", copy: "Turn a technician-confirmed finding into a complete job." },
  { label: "Parts & Cart", id: "verification", title: "Find the right parts. Build the complete cart.", copy: "Check the installed configuration before preparing a basket." },
  { label: "Booking", id: "ecosystem", title: "From conversation to service bay.", copy: "Carry the vehicle, parts and job into a shop review draft." },
  { label: "History", id: "brain", title: "Every service becomes part of the car.", copy: "Use signed-off work to inform the next decision." },
  { label: "Integration", id: "agent-integration", title: "Your business. Our intelligence.", copy: "See the same agent inside a retailer or service-shop experience." },
] as const;

const aliases: Record<string, string> = { configuration: "product", adaptive: "verification", "job-basket": "verification" };

function readExperience(hash: string) {
  const id = hash.slice(1);
  const index = experiences.findIndex(item => item.id === (aliases[id] ?? id));
  return index < 0 ? 0 : index;
}

const panels = [
  <AgentProductScene key="overview" scene="hero"><WorkspaceOverview /></AgentProductScene>,
  <AgentProductScene key="vehicle" scene="vehicle"><VehicleReplay /></AgentProductScene>,
  <AgentProductScene key="maintenance" scene="maintenance"><MaintenanceReplay /></AgentProductScene>,
  <AgentProductScene key="repair" scene="repair"><RepairReplay /></AgentProductScene>,
  <PartsAgentScene key="parts" />,
  <BookingAgentScene key="booking" />,
  <AgentProductScene key="history" scene="history"><HistoryReplay /></AgentProductScene>,
  <EmbeddedAgentReplay key="integration" />,
];

export function UnifiedAgentWorkspace() {
  const [selected, setSelected] = useState(0);
  const panel = experiences[selected];

  useEffect(() => {
    function synchronize() { setSelected(readExperience(window.location.hash)); }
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

  function select(index: number) {
    if (index === selected) return;
    window.history.pushState(null, "", `#${experiences[index].id}`);
    setSelected(index);
  }

  function handleKeys(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? experiences.length - 1
      : (index + (event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1) + experiences.length) % experiences.length;
    select(next);
    document.getElementById(`agent-tab-${next}`)?.focus();
  }

  function followResult(event: MouseEvent<HTMLElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const href = (event.target as HTMLElement).closest("a")?.getAttribute("href");
    if (!href?.startsWith("#") || !experiences.some(item => `#${item.id}` === href)) return;
    event.preventDefault();
    select(readExperience(href));
    document.getElementById("agent-tabpanel")?.focus();
  }

  return <section className="home-container home-section commerce-section unified-agent-section" aria-labelledby="unified-agent-title">
    {experiences.map(({ id }) => <span key={id} id={id} className="home-anchor unified-agent-anchor" />)}
    {Object.keys(aliases).map(id => <span key={id} id={id} className="home-anchor unified-agent-anchor" />)}
    <header className="home-section-heading">
      <h2 id="unified-agent-title">One agent. The entire automotive journey.</h2>
      <p>Explore one Ferrari 458 with a shared vehicle record and sample service workflow.</p>
    </header>
    <div className="unified-agent-shell" onClick={followResult}>
      <div className="unified-agent-nav" role="tablist" aria-label="Agent experiences">
        {experiences.map(({ label }, index) => <button type="button" key={label} id={`agent-tab-${index}`}
          role="tab" aria-controls="agent-tabpanel" aria-selected={selected === index} tabIndex={selected === index ? 0 : -1}
          onClick={() => select(index)} onKeyDown={event => handleKeys(event, index)}>{label}</button>)}
      </div>
      <div className="unified-agent-main" id="agent-tabpanel" role="tabpanel" aria-labelledby={`agent-tab-${selected}`} tabIndex={0}>
        <div className="unified-agent-header"><h3>{panel.title}</h3><p>{panel.copy}</p></div>
        <AgentPlayback><ProductReplay>{panels[selected]}</ProductReplay></AgentPlayback>
      </div>
    </div>
  </section>;
}
