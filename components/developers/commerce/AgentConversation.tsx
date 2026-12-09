"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type Beat = { text?: string; event: string; customer?: boolean };

const scenes = {
  vehicle: {
    question: "What do you know about my Ferrari?",
    beats: [
      { event: "vehicle", text: "Your VIN identifies the factory vehicle. Service and installation records help establish its current configuration." },
      { event: "records" },
    ],
  },
  maintenance: {
    question: "What service does my car need next?",
    beats: [
      { event: "records" },
      { event: "recommendation", text: "The sample schedule puts the next filter service at 35,000 mi. The front brake job comes from a separate technician’s inspection." },
    ],
  },
  repair: {
    question: "My technician says I need front pads and rotors. What else do I need?",
    beats: [
      { event: "records" },
      { event: "components", text: "The confirmed brake job also calls for cleaner. Confirm companion hardware and shop capability before ordering." },
    ],
  },
  parts: {
    question: "Find the right front brake parts for my Ferrari.",
    beats: [
      { event: "pads" },
      { event: "components", text: "The sample catalog supports pads and rotors for the recorded carbon-ceramic brakes. The basket includes cleaner and flags hardware for review." },
      { event: "confirmation", text: "Add everything I need for the job to my sample cart.", customer: true },
      { event: "cart", text: "The sample cart is ready with quantities and a parts subtotal." },
      { event: "draft" },
    ],
  },
  fitmentHold: {
    question: "Can you prepare parts for this brake setup?",
    beats: [{ event: "hold", text: "Does this car still have the factory carbon-ceramic brakes, or has it been converted? The basket stays on hold until the installed setup is supported." }],
  },
  bookingHold: {
    question: "Is this brake job ready for the shop?",
    beats: [{ event: "hold", text: "The brake application is unresolved. No compatible basket or quote is ready for handoff." }],
  },
  booking: {
    question: "Find a nearby shop that can complete this job.",
    beats: [
      { event: "confirmation", text: "Use the confirmed sample basket for the review.", customer: true },
      { event: "cart" },
      { event: "shop" },
      { event: "draft", text: "The review draft is ready. Labor, availability and booking still need shop confirmation." },
    ],
  },
  history: {
    question: "Show me the work completed on my vehicle.",
    beats: [
      { event: "records" },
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
      { event: "records" },
      { event: "recommendation", text: "The authorized sample record puts the next air filter service at 35,000 mi." },
      { event: "draft", text: "The air filter appointment is ready for shop review. It hasn’t been booked." },
    ],
  },
} as const satisfies Record<string, { question: string; beats: readonly Beat[] }>;

type DemoEvent = (typeof scenes)[keyof typeof scenes]["beats"][number]["event"];

type Scene = keyof typeof scenes;
export const businessContexts = ["Vehicle owner", "Parts retailer", "Repair shop", "Dealership", "Automotive platform"] as const;
export type BusinessContext = (typeof businessContexts)[number];

const profiles: Record<Exclude<BusinessContext, "Vehicle owner">, { outcome: string; questions: Partial<Record<Scene, string>> }> = {
  "Parts retailer": { outcome: "Prepare a customer basket", questions: {
    vehicle: "What vehicle details should the parts counter verify?",
    maintenance: "Which upcoming service could drive parts demand?",
    repair: "What should we include in the customer’s brake-job kit?",
    parts: "Build a compatible brake basket for this customer.",
    booking: "Which shop can review this customer’s parts basket?",
    history: "Which past replacements affect what we should recommend?",
    retailer: "How would a customer find compatible brakes in our storefront?",
    embeddedService: "Could our storefront refer this customer for service?",
  } },
  "Repair shop": { outcome: "Prepare a job for the service bay", questions: {
    vehicle: "What configuration is the car coming into our shop with?",
    maintenance: "What should the service advisor recommend at the next visit?",
    repair: "What does the technician need on the brake work order?",
    parts: "Which parts and consumables should we stage for the brake job?",
    booking: "What information should a service bay receive for this job?",
    history: "What signed-off work should our technician review first?",
    retailer: "How could our customer verify parts before arriving?",
    embeddedService: "How could our website prepare a service appointment for review?",
  } },
  Dealership: { outcome: "Identify a service opportunity", questions: {
    vehicle: "What would a service advisor see in this vehicle’s record?",
    maintenance: "What service opportunity is supported by this vehicle’s history?",
    repair: "What should the advisor include in the confirmed repair estimate?",
    parts: "What parts should our service and parts teams line up?",
    booking: "Can we turn the brake estimate into a service review?",
    history: "What completed work should carry into the next visit?",
    retailer: "How would our parts site handle this vehicle’s fitment?",
    embeddedService: "Can our dealership website prepare the next service for review?",
  } },
  "Automotive platform": { outcome: "Return an actionable result in your app", questions: {
    vehicle: "What vehicle context could our application display?",
    maintenance: "What service result could we show in our app?",
    repair: "Can our application present the reviewed repair requirements?",
    parts: "What compatible basket could our storefront surface?",
    booking: "What could our app pass to a shop for review?",
    history: "Which authorized records could our app show to explain the next recommendation?",
    retailer: "How would the agent update a parts cart inside our website?",
    embeddedService: "How would the agent prepare service in our customer portal?",
  } },
};

type Positions = Partial<Record<Scene, number>>;
type Playback = {
  audience: BusinessContext;
  positions: Positions;
  active?: Scene;
  paused: Partial<Record<Scene, boolean>>;
  reduced: boolean;
  toggle: (scene: Scene) => void;
  reset: (scene: Scene) => void;
};

const PlaybackContext = createContext<Playback>({
  audience: "Vehicle owner", positions: {}, paused: {}, reduced: false, toggle() {}, reset() {},
});
const SceneContext = createContext<Scene | undefined>(undefined);
const sceneKeys = Object.keys(scenes) as Scene[];

export function AgentPlayback({ children, audience }: { children: ReactNode; audience: BusinessContext }) {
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
    }, 1200);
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

  return <PlaybackContext.Provider value={{ active, positions, paused, reduced, toggle, reset, audience }}><div ref={workspace} className="unified-agent-playback">{children}</div></PlaybackContext.Provider>;
}

function position(playback: Playback, scene: Scene) {
  return playback.reduced ? scenes[scene].beats.length : playback.positions[scene] ?? 0;
}

export function useAgentScene(scene?: Scene) {
  const playback = useContext(PlaybackContext);
  const section = useContext(SceneContext);
  const key = scene ?? section ?? "vehicle";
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
  const profile = playback.audience === "Vehicle owner" ? undefined : profiles[playback.audience];
  const step = position(playback, scene);
  const playing = playback.active === scene;
  const done = step >= beats.length;
  const transcript = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (transcript.current && !playback.reduced) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [step, playback.reduced]);
  return <div className="agent-replay-conversation" data-agent-playing={playing}>
    <div className="agent-replay-heading"><strong>{embedded ? "Powered by SupercarDash" : "SupercarDash Agent"}</strong><span>Sample replay{profile && ` · ${profile.outcome}`}</span></div>
    <ol ref={transcript} aria-label="Agent conversation" tabIndex={0} aria-live="polite">
      <li data-speaker="customer">{profile?.questions[scene] ?? question}</li>
      {(beats as readonly Beat[]).map((beat, index) => step > index && beat.text && <li key={beat.event} data-speaker={beat.customer ? "customer" : undefined}>{beat.text}</li>)}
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
