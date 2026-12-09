"use client";

import { createContext, useContext, useEffect, useId, useState, type ReactNode } from "react";

export type AgentExchange = {
  question: string;
  evidence: string;
  result: string;
};

export const exchanges = {
  hero: {
    question: "What service should I plan for my 458?",
    evidence: "I checked the vehicle passport and the last filter service at 30,400 mi.",
    result: "The next sample milestone is 35,000 mi. I’ve prepared the service details for shop review.",
  },
  vehicle: {
    question: "What modifications and service records does my car have?",
    evidence: "The VIN gives me the factory build. The inspection record confirms the installed brake package.",
    result: "The sample record shows factory carbon-ceramic brakes. I’d need a documented installation to confirm a conversion.",
  },
  maintenance: {
    question: "What service does my car need next?",
    evidence: "The air filter was serviced at 30,400 mi. The front brake job comes from a technician’s inspection.",
    result: "Plan the filter service at the 35,000 mi sample milestone and review the confirmed front brake job.",
  },
  parts: {
    question: "Find everything I need for the brake job and add it to my cart.",
    evidence: "The catalog needs the installed brake package. The inspection confirms the factory carbon-ceramic setup.",
    result: "I prepared the pads, rotors and cleaner. Review required hardware and confirm before adding the sample basket.",
  },
  booking: {
    question: "Find a nearby shop that can perform this service.",
    evidence: "I can carry the vehicle, front brake job and parts basket into a review draft.",
    result: "The sample shop needs brake-kit capability. Labor, availability and booking still need shop confirmation.",
  },
  history: {
    question: "Show me the work completed on my vehicle.",
    evidence: "I checked service records for a technician sign-off.",
    result: "Replay the signed service record to see how the replacement parts change what the next fitment check can use.",
  },
} satisfies Record<string, AgentExchange>;

const PlaybackContext = createContext<{ active: string | null; activate: (id: string | null) => void }>({ active: null, activate: () => {} });

export function AgentPlayback({ children }: { children: ReactNode }) {
  const [active, activate] = useState<string | null>(null);
  return <PlaybackContext.Provider value={{ active, activate }}>{children}</PlaybackContext.Provider>;
}

export function AgentConversation({ exchange, onProgress }: {
  exchange: AgentExchange;
  onProgress: (step: number) => void;
}) {
  const [step, setStep] = useState(0);
  const id = useId();
  const { active, activate } = useContext(PlaybackContext);
  const playing = active === id;

  useEffect(() => {
    if (!playing || step >= 2) return;
    const timer = window.setTimeout(() => {
      setStep(step + 1);
      if (step === 1) activate(null);
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [activate, playing, step]);

  useEffect(() => { onProgress(step); }, [step, onProgress]);

  function advance() {
    if (playing) { activate(null); return; }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStep((step + 1) % 3);
      return;
    }
    if (step === 2) setStep(0);
    activate(id);
  }

  return <div className="agent-replay-conversation">
    <div className="agent-replay-heading"><strong>SupercarDash Agent</strong><span>Sample replay</span></div>
    <ol aria-label="Agent conversation" aria-live="polite">
      <li data-speaker="customer">{exchange.question}</li>
      {step >= 1 && <li>{exchange.evidence}</li>}
      {step >= 2 && <li>{exchange.result}</li>}
    </ol>
    <button className="home-button home-secondary" type="button" onClick={advance}>
      {playing ? "Pause conversation" : step === 2 ? "Replay conversation" : step === 1 ? "Continue conversation" : "Play conversation"}
    </button>
  </div>;
}

export function AgentProductScene({ scene, children }: { scene: keyof typeof exchanges; children: ReactNode }) {
  const [progress, setProgress] = useState(0);
  return <div className="agent-product-scene" data-agent-ready={progress === 2}>
    <AgentConversation exchange={exchanges[scene]} onProgress={setProgress} />
    <div className="agent-product-result">{children}</div>
  </div>;
}

export function HeroAgentReplay() {
  const [progress, setProgress] = useState(0);
  return <div className="hero-agent-replay">
    <AgentConversation exchange={exchanges.hero} onProgress={setProgress} />
    <a className="hero-agent-outcome" href="#capabilities" data-cta="hero_agent_service" data-agent-ready={progress === 2}>
      <small>{progress === 2 ? "Prepared for review" : "Sample agent outcome"}</small>
      <strong>Engine air filter · 35,000 mi</strong>
      <span>Last recorded at 30,400 mi · See service recommendation →</span>
    </a>
  </div>;
}
