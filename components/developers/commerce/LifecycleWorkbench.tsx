"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { agentDemoReplayEvent, agentDemoReplayHash } from "@/components/developers/demo-navigation";
import { AgentPlayback, AgentProductScene } from "./AgentConversation";
import {
  BookingAgentScene, HistoryReplay, MaintenanceReplay, PartsAgentScene,
  ProductReplay, RepairReplay, VehiclePassportReplay, VehicleConfigurationReplay, HistoryRecordUpdate,
} from "./ProductReplay";

const experiences = [
  { id: "product", label: "Vehicle", next: "What maintenance is due?" },
  { id: "capabilities", label: "Maintenance", next: "Build the brake repair report" },
  { id: "repair", label: "Repair", next: "Find compatible parts" },
  { id: "verification", label: "Parts", next: "Find a service appointment" },
  { id: "ecosystem", label: "Service", next: "Show the vehicle history" },
  { id: "brain", label: "History", next: "Start over" },
] as const;

const aliases: Record<string, string> = { integration: "product", configuration: "product", "service-integration": "capabilities", adaptive: "verification", "job-basket": "verification" };

function readExperience(hash: string) {
  const id = hash.slice(1);
  return experiences.findIndex(item => item.id === (aliases[id] ?? id));
}

const movedPages: Record<string, string> = {
  pricing: "pricing", "enterprise-plans": "pricing", "enterprise-signup": "pricing",
  "use-cases": "intelligence", "adaptive-intelligence": "intelligence", "api-integration": "intelligence",
  "agent-integration": "intelligence", pilot: "intelligence", benchmarks: "intelligence",
  "enterprise-trust": "intelligence", "model-card": "intelligence",
};

const panels = [
  <AgentProductScene key="vehicle" scene="vehicle" visuals={{ passport: <VehiclePassportReplay />, configuration: <VehicleConfigurationReplay /> }} />,
  <AgentProductScene key="maintenance" scene="maintenance" visuals={{ maintenance: <MaintenanceReplay /> }} />,
  <AgentProductScene key="repair" scene="repair" visuals={{ repair: <RepairReplay /> }} />,
  <PartsAgentScene key="parts" />,
  <BookingAgentScene key="booking" />,
  <AgentProductScene key="history" scene="history" visuals={{ history: <HistoryReplay />, recordUpdate: <HistoryRecordUpdate /> }} />,
];

export function UnifiedAgentWorkspace() {
  const [journey, setJourney] = useState([0]);
  const [run, setRun] = useState(0);
  const [fullDemo, setFullDemo] = useState(false);
  const [autoplay, setAutoplay] = useState(false);
  const selected = journey.at(-1) ?? 0;
  const transcript = useRef<HTMLDivElement>(null);
  const latest = useRef<HTMLElement>(null);
  const shouldFocus = useRef(false);

  useEffect(() => {
    function replay() {
      if (transcript.current) transcript.current.scrollTop = 0;
      shouldFocus.current = true;
      setFullDemo(true);
      setAutoplay(true);
      setJourney([0]);
      setRun(current => current + 1);
    }

    function synchronize(event?: HashChangeEvent) {
      const hash = window.location.hash;
      if (hash === agentDemoReplayHash) {
        replay();
        return;
      }
      setAutoplay(false);
      if (event?.oldURL && new URL(event.oldURL).hash === agentDemoReplayHash) {
        setFullDemo(false);
        setRun(current => current + 1);
      }
      const movedPage = movedPages[hash.slice(1)];
      if (movedPage) {
        const base = window.location.pathname.startsWith("/developers") ? "/developers" : "";
        window.location.replace(`${base}/${movedPage}${hash}`);
        return;
      }
      const index = Math.max(0, readExperience(hash));
      setJourney(current => current.at(-1) === index ? current : [index]);
    }
    synchronize();
    window.addEventListener("hashchange", synchronize);
    window.addEventListener(agentDemoReplayEvent, replay);
    return () => {
      window.removeEventListener("hashchange", synchronize);
      window.removeEventListener(agentDemoReplayEvent, replay);
    };
  }, []);

  useEffect(() => {
    const view = transcript.current;
    const entry = latest.current;
    if (!view || !entry) return;
    view.scrollTop += entry.getBoundingClientRect().top - view.getBoundingClientRect().top;
    if (shouldFocus.current) {
      entry.focus({ preventScroll: true });
      shouldFocus.current = false;
    }
  }, [journey, run]);

  function advance(index: number) {
    if (index === selected) return;
    shouldFocus.current = true;
    setJourney(current => {
      const existing = current.indexOf(index);
      return existing >= 0 ? current.slice(0, existing + 1) : [...current, index];
    });
  }

  const advanceDemo = useCallback(() => {
    if (selected === experiences.length - 1) {
      setAutoplay(false);
    } else {
      setJourney(current => current.at(-1) === selected ? [...current, selected + 1] : current);
    }
  }, [selected]);

  function continueJourney() {
    setAutoplay(false);
    if (selected < experiences.length - 1) {
      advance(selected + 1);
      return;
    }
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    shouldFocus.current = true;
    setFullDemo(false);
    setJourney([0]);
    setRun(current => current + 1);
  }

  function followResult(event: MouseEvent<HTMLDivElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const control = (event.target as HTMLElement).closest("a,button,summary,input,select");
    if (control && !control.closest(".agent-pause,.agent-jump-latest")) setAutoplay(false);
    const href = control?.getAttribute("href");
    if (!href?.startsWith("#")) return;
    const index = readExperience(href);
    if (index < 0) return;
    event.preventDefault();
    advance(index);
  }

  return <div className="chat-workspace" role="region" aria-label="SupercarDash Agent workspace">
    <div className="chat-workspace-heading">
      <div>
        <h1 id="agent-home-title">Every car. Every part. Every service.</h1>
        <p>Automotive intelligence for your customers, vehicles and business.</p>
      </div>
      <div className="chat-workspace-links">
        <Link href="/developers/intelligence" data-cta="agent_home_integration">Embed or connect the agent</Link>
        <span>{autoplay ? "Playing full demo" : "Interactive demo"}</span>
      </div>
    </div>
    <div className="chat-workspace-transcript" role="region" aria-label="Scrollable conversation" tabIndex={0} ref={transcript} onClick={followResult}>
      <AgentPlayback key={run} onSceneEnd={autoplay ? advanceDemo : undefined}><ProductReplay sampleFactoryBrakes={fullDemo}>
        {journey.map((index, position) => {
          const active = position === journey.length - 1;
          return <section key={index} className="chat-workspace-turn" data-current-turn={active}
            ref={active ? latest : undefined} tabIndex={-1} aria-label={experiences[index].label}>
            {panels[index]}
          </section>;
        })}
      </ProductReplay></AgentPlayback>
    </div>
    <div className="chat-workspace-actions">
      {selected === 0 && <button type="button" className="agent-action" onClick={() => { setAutoplay(false); advance(3); }} data-cta="chat_fitment_sample">See a parts fitment example</button>}
      <button type="button" className="chat-continue" onClick={continueJourney} data-cta={`chat_next_${experiences[selected].label.toLowerCase()}`}>
        {experiences[selected].next}<span aria-hidden="true">{selected === experiences.length - 1 ? "↺" : "↑"}</span>
      </button>
    </div>
  </div>;
}
