"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type Beat = { text: string; event: string; customer?: boolean };

const scenes = {
  hero: {
    question: "Help me take care of my Ferrari.",
    beats: [
      { event: "vehicle", text: "I found your 458 Italia and its recorded factory brake setup." },
      { event: "records", text: "The air filter was last serviced at 30,400 mi." },
      { event: "recommendation", text: "Plan the filter at 35,000 mi. The technician confirmed a front brake job." },
      { event: "confirmation", text: "Use the sample brake basket.", customer: true },
      { event: "cart", text: "The pads, rotors and cleaner are in the sample cart." },
      { event: "draft", text: "A shop review draft is ready. Signed-off work becomes part of the vehicle record." },
    ],
  },
  vehicle: {
    question: "What do you know about my car?",
    beats: [
      { event: "vehicle", text: "The VIN gives me the factory build." },
      { event: "records", text: "The inspection confirms factory carbon-ceramic brakes. A conversion would need a documented installation." },
    ],
  },
  maintenance: {
    question: "What service does my car need next?",
    beats: [
      { event: "records", text: "The last filter service was at 30,400 mi. The technician confirmed replacement of the front pads and rotors." },
      { event: "recommendation", text: "Plan the filter service at the 35,000 mi sample milestone. Review the confirmed brake job with a shop." },
    ],
  },
  repair: {
    question: "What do I need for the confirmed brake repair?",
    beats: [
      { event: "records", text: "The technician’s inspection calls for front pads and rotors on the recorded factory package." },
      { event: "components", text: "The job needs four pads, two rotors and cleaner. Confirm the hardware and shop capability before ordering." },
    ],
  },
  parts: {
    question: "Find the right parts for this repair and prepare my cart.",
    beats: [
      { event: "pads", text: "The inspection confirms factory carbon-ceramic brakes. The sample catalog supports the front pads." },
      { event: "components", text: "I added the rotors and cleaner to the proposed basket. Check companion hardware." },
      { event: "confirmation", text: "Add the prepared basket to my sample cart.", customer: true },
      { event: "cart", text: "The sample cart is ready with quantities and a parts subtotal." },
      { event: "draft", text: "The quote draft is ready for review. Final pricing needs confirmation." },
    ],
  },
  fitmentHold: {
    question: "Can you prepare parts for this brake setup?",
    beats: [{ event: "hold", text: "I need the installed brake package and applicable catalog evidence. The basket stays on hold." }],
  },
  bookingHold: {
    question: "Is this brake job ready for the shop?",
    beats: [{ event: "hold", text: "The brake application is unresolved. No compatible basket or quote is ready for handoff." }],
  },
  booking: {
    question: "Find a nearby shop that can complete this job.",
    beats: [
      { event: "confirmation", text: "Use the confirmed sample basket for the review.", customer: true },
      { event: "cart", text: "I carried the vehicle, front brake job and parts into shop review." },
      { event: "shop", text: "I’ve selected the sample shop that matches the required brake-kit capability." },
      { event: "draft", text: "The review draft is ready. Labor, availability and booking still need shop confirmation." },
    ],
  },
  history: {
    question: "Show me the work completed on my vehicle.",
    beats: [
      { event: "records", text: "I found the completed records and a separate sample technician sign-off." },
      { event: "signed", text: "The replacement pads and rotors are on record. Future checks can use that reviewed configuration." },
    ],
  },
  retailer: {
    question: "Can you find front brakes for my 2014 Ferrari 458 Italia?",
    beats: [
      { event: "vehicle", text: "I found the 458. Which brake package is installed?" },
      { event: "confirmation", text: "Use the installer record and add the matching sample parts.", customer: true },
      { event: "components", text: "The approved sample catalog supports pads and rotors for the recorded factory package." },
      { event: "cart", text: "The sample cart and subtotal are ready for your review." },
    ],
  },
  embeddedService: {
    question: "What service should I plan at 34,900 miles?",
    beats: [
      { event: "records", text: "The authorized sample record lists a filter service at 30,400 mi." },
      { event: "recommendation", text: "The next sample mileage milestone is 35,000 mi." },
      { event: "draft", text: "The air filter appointment is ready for shop review. It hasn’t been booked." },
    ],
  },
} as const satisfies Record<string, { question: string; beats: readonly Beat[] }>;

type DemoEvent = (typeof scenes)[keyof typeof scenes]["beats"][number]["event"];

type Scene = keyof typeof scenes;
type Positions = Partial<Record<Scene, number>>;
type Playback = {
  positions: Positions;
  active?: Scene;
  paused: Partial<Record<Scene, boolean>>;
  reduced: boolean;
  toggle: (scene: Scene) => void;
  reset: (scene: Scene) => void;
};

const PlaybackContext = createContext<Playback>({
  positions: {}, paused: {}, reduced: false, toggle() {}, reset() {},
});
const SceneContext = createContext<Scene | undefined>(undefined);
const sceneKeys = Object.keys(scenes) as Scene[];

export function AgentPlayback({ children }: { children: ReactNode }) {
  const [positions, setPositions] = useState<Positions>({});
  const [visible, setVisible] = useState<Scene[]>([]);
  const [paused, setPaused] = useState<Playback["paused"]>({});
  const [reduced, setReduced] = useState(false);
  const active = !reduced ? visible.find(key => !paused[key] && (positions[key] ?? 0) < scenes[key].beats.length) : undefined;

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const applyPreference = () => setReduced(media.matches);
    applyPreference();
    media.addEventListener("change", applyPreference);
    return () => media.removeEventListener("change", applyPreference);
  }, []);

  const workspace = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = workspace.current;
    if (!node) return;
    let inView = false;
    function refresh() {
      const scene = node?.querySelector<HTMLElement>("[data-agent-scene]")?.dataset.agentScene as Scene;
      setVisible(inView && !document.hidden && sceneKeys.includes(scene) ? [scene] : []);
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      refresh();
    }, { rootMargin: "0px 0px -12% 0px" });
    observer.observe(node);
    const changes = new MutationObserver(refresh);
    changes.observe(node, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-agent-scene"] });
    document.addEventListener("visibilitychange", refresh);
    return () => { observer.disconnect(); changes.disconnect(); document.removeEventListener("visibilitychange", refresh); };
  }, []);

  const step = active ? positions[active] ?? 0 : 0;
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => {
      setPositions(current => ({ ...current, [active]: step + 1 }));
    }, active === "hero" ? 1450 : 1200);
    return () => window.clearTimeout(timer);
  }, [active, step]);

  function reset(scene: Scene) {
    setPositions(current => ({ ...current, [scene]: 0 }));
    setPaused(current => ({ ...current, [scene]: false }));
  }

  function toggle(scene: Scene) {
    if ((positions[scene] ?? 0) >= scenes[scene].beats.length) reset(scene);
    else setPaused(current => ({ ...current, [scene]: !current[scene] }));
  }

  return <PlaybackContext.Provider value={{ active, positions, paused, reduced, toggle, reset }}><div ref={workspace} className="unified-agent-playback">{children}</div></PlaybackContext.Provider>;
}

function position(playback: Playback, scene: Scene) {
  return playback.reduced ? scenes[scene].beats.length : playback.positions[scene] ?? 0;
}

export function useAgentScene(scene?: Scene) {
  const playback = useContext(PlaybackContext);
  const section = useContext(SceneContext);
  const key = scene ?? section ?? "hero";
  const step = position(playback, key);
  return {
    step,
    hasEvent: (event: DemoEvent) => scenes[key].beats.slice(0, step).some(beat => beat.event === event),
    reset: () => playback.reset(key),
  };
}

export function AgentConversation({ scene, embedded = false, children }: { scene: Scene; embedded?: boolean; children?: ReactNode }) {
  const playback = useContext(PlaybackContext);
  const { question, beats } = scenes[scene];
  const step = position(playback, scene);
  const playing = playback.active === scene;
  const done = step >= beats.length;
  const transcript = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (transcript.current && !playback.reduced) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [step, playback.reduced]);
  return <div className="agent-replay-conversation" data-agent-playing={playing}>
    <div className="agent-replay-heading"><strong>{embedded ? "Powered by SupercarDash" : "SupercarDash Agent"}</strong><span>Sample replay</span></div>
    <ol ref={transcript} aria-label="Agent conversation" tabIndex={0} aria-live="polite">
      <li data-speaker="customer">{question}</li>
      {(beats as readonly Beat[]).map((beat, index) => step > index && <li key={beat.event} data-speaker={beat.customer ? "customer" : undefined}>{beat.text}</li>)}
    </ol>
    {!playback.reduced && <button className="home-button home-secondary" type="button" onClick={() => playback.toggle(scene)}>
      {done ? "Replay conversation" : playback.paused[scene] ? "Resume conversation" : "Pause conversation"}
    </button>}
    {children && <div className="agent-inline-result" aria-label="Agent product result">{children}</div>}
  </div>;
}

export function AgentProductScene({ scene, children }: { scene: Scene; children: ReactNode }) {
  const { step } = useAgentScene(scene);
  return <SceneContext.Provider value={scene}>
    <div className="agent-product-scene" data-agent-scene={scene} data-agent-ready={step >= scenes[scene].beats.length}>
      <AgentConversation scene={scene}>{children}</AgentConversation>
    </div>
  </SceneContext.Provider>;
}

export function OverviewReplay({ subtotal }: { subtotal: string }) {
  const { hasEvent } = useAgentScene("hero");
  return <div className="agent-overview-result">
    <ol className="hero-agent-results" aria-label="Sample service outcomes">
      <li data-ready={hasEvent("vehicle")}><strong>Vehicle record</strong><span>458 Italia · factory brakes</span></li>
      <li data-ready={hasEvent("recommendation")}><strong>Next service</strong><span>Air filter · 35,000 mi</span></li>
      <li data-ready={hasEvent("cart")}><strong>Brake basket</strong><span>{hasEvent("cart") ? subtotal + " sample subtotal" : "Parts and quantities"}</span></li>
      <li data-ready={hasEvent("draft")}><strong>Shop handoff</strong><span>{hasEvent("draft") ? "Draft ready for review" : "Review and scheduling"}</span></li>
    </ol>
    {hasEvent("draft") && <a className="home-button home-secondary" href="#product" data-cta="overview_next_vehicle">Explore the vehicle record</a>}
  </div>;
}
