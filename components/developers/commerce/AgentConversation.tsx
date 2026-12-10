"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type DemoEvent = "cart" | "quote" | "draft" | "signed";
type Visual = "passport" | "configuration" | "maintenance" | "serviceActions" | "repair" | "parts" | "cart" |
  "shops" | "quote" | "booking" | "history" | "recordUpdate";
export type ConversationVisuals = Partial<Record<Visual, ReactNode>>;

type ResponseBlock = { kind: "paragraph" | "heading"; content: ReactNode } | { kind: "product"; visual: Visual };

type Turn =
  | { speaker: "customer"; text: string }
  | { speaker: "assistant"; blocks: ResponseBlock[]; events: DemoEvent[] };

function customer(text: string): Turn { return { speaker: "customer", text }; }
function answer(content: ReactNode | ResponseBlock[], visual?: Visual, ...events: DemoEvent[]): Turn {
  const blocks: ResponseBlock[] = Array.isArray(content) ? content : [{ kind: "paragraph", content }];
  return { speaker: "assistant", blocks: visual ? [...blocks, { kind: "product", visual }] : blocks, events };
}

const scenes = {
  vehicle: {
    question: "What do you know about my Ferrari?",
    turns: [
      answer([{ kind: "paragraph", content: <>I found the factory record for your <strong>458 Italia</strong>.</> }, { kind: "product", visual: "passport" }, { kind: "paragraph", content: "The record lists carbon-ceramic front brakes." }]),
      customer("Has anything been changed from the factory setup?"),
      answer("The original inspection records factory carbon-ceramic brakes. I don’t see a conversion in that record.", "configuration"),
    ],
  },
  maintenance: {
    question: "What service does my car need next?",
    turns: [
      answer("The air filter was replaced at 30,400 mi. On this schedule, it’s next due at 35,000 mi.", "maintenance"),
      customer("Can you help me get that done?"),
      answer("A shop can review the filter service. If you’re also planning the brake repair, I have the technician’s findings for that separately.", "serviceActions"),
    ],
  },
  repair: {
    question: "My technician says I need front pads and rotors. What else do I need?",
    turns: [
      answer("For the confirmed brake job, plan on cleaner as well. The shop should check the hardware before you order.", "repair"),
      customer("Can you find the parts for me?"),
      answer("I’ll use the installed brake package to check fitment. The shop should confirm any clips or sensors before you order.", "parts"),
    ],
  },
  parts: {
    question: "I need front brake pads for my Ferrari 458.",
    turns: [
      answer("Does it still have the factory carbon-ceramic brakes, or has it been converted?"),
      customer("It still has the factory brakes."),
      answer("The recorded carbon-ceramic setup matches these pads and rotors. I’ve included the cleaner called out for the job.", "parts"),
      customer("Add everything I need for the job to my cart."),
      answer("I’ve put the required parts in your draft cart. Hardware and final charges still need confirmation.", "cart", "cart", "quote"),
      customer("Can you find a shop to install these?"),
      answer("This brake specialist has the capability the job needs. I don’t have confirmed availability.", "shops"),
    ],
  },
  fitmentHold: {
    question: "Can you prepare parts for this brake setup?",
    turns: [
      answer("Does the car still have its factory carbon-ceramic brakes, or has it been converted?"),
      customer("I’m not sure which application the installed parts use."),
      answer("I’ll hold the basket until there’s evidence for the installed setup.", "parts"),
    ],
  },
  bookingHold: {
    question: "Is this brake job ready for the shop?",
    turns: [
      answer("The brake application still needs confirmation."),
      customer("Can I prepare a quote anyway?"),
      answer("First confirm the installed brake package. I can’t use an unverified basket for the quote.", "parts"),
    ],
  },
  booking: {
    question: "Find a nearby shop that can complete this brake service.",
    turns: [
      answer("This brake specialist can review the job. I don’t have a confirmed appointment time.", "shops"),
      customer("Let’s use that shop and the brake basket. What will it cost?"),
      answer("I can show the parts subtotal. The shop still needs to confirm labor, taxes and the final total.", "quote", "cart"),
      customer("Prepare the booking for review."),
      answer("The review draft is ready. The shop will need to confirm availability before this can become an appointment.", "booking", "draft"),
    ],
  },
  history: {
    question: "Show me the work completed on my car.",
    turns: [
      answer("The service records show the filter replacement and signed-off brake work.", "history"),
      customer("Will you remember these parts next time I need service?"),
      answer("I can use the authorized installation record to check future maintenance and fitment for this car.", "recordUpdate", "signed"),
    ],
  },
} satisfies Record<string, { question: string; turns: Turn[] }>;

type Scene = keyof typeof scenes;
export const businessContexts = ["Vehicle owner", "Parts retailer", "Repair shop", "Dealership", "Automotive platform"] as const;
export type BusinessContext = (typeof businessContexts)[number];

const profiles: Record<Exclude<BusinessContext, "Vehicle owner">, Partial<Record<Scene, string>>> = {
  "Parts retailer": {
    vehicle: "What vehicle details should the parts counter verify?",
    maintenance: "Which upcoming service could drive parts demand?",
    repair: "What should we include in the customer’s brake-job kit?",
    parts: "Build a compatible brake basket for this customer.",
    booking: "Which shop can review this customer’s parts basket?",
    history: "Which past replacements affect what we should recommend?",
  },
  "Repair shop": {
    vehicle: "What configuration is the car coming into our shop with?",
    maintenance: "What should the service advisor recommend at the next visit?",
    repair: "What does the technician need on the brake work order?",
    parts: "Which parts and consumables should we stage for the brake job?",
    booking: "What information should a service bay receive for this job?",
    history: "What signed-off work should our technician review first?",
  },
  Dealership: {
    vehicle: "What would a service advisor see in this vehicle’s record?",
    maintenance: "What service opportunity is supported by this vehicle’s history?",
    repair: "What should the advisor include in the confirmed repair estimate?",
    parts: "What parts should our service and parts teams line up?",
    booking: "Can we turn the brake estimate into a service review?",
    history: "What completed work should carry into the next visit?",
  },
  "Automotive platform": {
    vehicle: "What vehicle context could our application display?",
    maintenance: "What service result could we show in our app?",
    repair: "Can our application present the reviewed repair requirements?",
    parts: "What compatible basket could our storefront surface?",
    booking: "What could our app pass to a shop for review?",
    history: "Which authorized records could our app show to explain the next recommendation?",
  },
};

type Positions = Partial<Record<Scene, number>>;
type Playback = {
  audience: BusinessContext;
  positions: Positions;
  active?: Scene;
  paused: Partial<Record<Scene, boolean>>;
  reduced: boolean;
  toggle: (scene: Scene) => void;
};

const PlaybackContext = createContext<Playback>({
  audience: "Vehicle owner", positions: {}, paused: {}, reduced: false, toggle() {},
});
const SceneContext = createContext<Scene | undefined>(undefined);
const sceneKeys = Object.keys(scenes) as Scene[];

export function AgentPlayback({ children, audience }: { children: ReactNode; audience: BusinessContext }) {
  const [positions, setPositions] = useState<Positions>({});
  const [visible, setVisible] = useState<Scene>();
  const [paused, setPaused] = useState<Playback["paused"]>({});
  const [reduced, setReduced] = useState(false);
  const active = !reduced && visible && !paused[visible] && (positions[visible] ?? 0) < scenes[visible].turns.length ? visible : undefined;

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const applyPreference = () => {
      setReduced(media.matches);

    };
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
      const eligible = inView && !document.hidden && sceneKeys.includes(scene);
      setVisible(eligible ? scene : undefined);
      if (eligible && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const length = scenes[scene].turns.length;
        setPositions(current => current[scene] === length ? current : { ...current, [scene]: length });
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      refresh();
    });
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
    }, 780);
    return () => window.clearTimeout(timer);
  }, [active, step]);

  function toggle(scene: Scene) {
    setPaused(current => ({ ...current, [scene]: !current[scene] }));
  }

  return <PlaybackContext.Provider value={{ active, positions, paused, reduced, toggle, audience }}><div ref={workspace} className="unified-agent-playback">{children}</div></PlaybackContext.Provider>;
}

function position(playback: Playback, scene: Scene) {
  return playback.reduced ? scenes[scene].turns.length : playback.positions[scene] ?? 0;
}

export function useAgentScene(scene?: Scene) {
  const playback = useContext(PlaybackContext);
  const section = useContext(SceneContext);
  const key = scene ?? section ?? "vehicle";
  const step = position(playback, key);
  return {
    step,
    hasEvent: (event: DemoEvent) => scenes[key].turns.slice(0, playback.positions[key] ?? 0).some(turn => turn.speaker === "assistant" && turn.events.includes(event)),
  };
}

function AgentConversation({ scene, visuals }: { scene: Scene; visuals: ConversationVisuals }) {
  const playback = useContext(PlaybackContext);
  const { question, turns } = scenes[scene];
  const profile = playback.audience === "Vehicle owner" ? undefined : profiles[playback.audience];
  const step = position(playback, scene);
  const viewport = useRef<HTMLDivElement>(null);
  const touchY = useRef<number>(0);
  const [following, setFollowing] = useState(true);

  function latestMessage(behavior: ScrollBehavior) {
    const view = viewport.current;
    const message = view?.querySelector(".agent-transcript > li:last-child");
    if (!view || !message) return;
    const viewBounds = view.getBoundingClientRect();
    const messageBounds = message.getBoundingClientRect();
    const offset = messageBounds.height > view.clientHeight - 24
      ? messageBounds.top - viewBounds.top - 10
      : messageBounds.bottom - viewBounds.bottom + 12;
    view.scrollTo({ top: Math.max(0, view.scrollTop + offset), behavior });
  }

  useEffect(() => {
    if (!step || !following || playback.reduced) return;
    const frame = window.requestAnimationFrame(() => latestMessage("smooth"));
    return () => window.cancelAnimationFrame(frame);
  }, [step, following, playback.reduced]);

  function stopFollowing() {
    if (!following) return;
    const view = viewport.current;
    view?.scrollTo({ top: view.scrollTop, behavior: "instant" });
    setFollowing(false);
  }

  const latestTurn = turns[step - 1];
  return <div className="agent-replay-conversation" data-agent-playing={playback.active === scene}>
    <div className="agent-replay-heading">
      <strong>SupercarDash Agent</strong>
      <span>Product demonstration</span>
      {!playback.reduced && step < turns.length && <button className="agent-pause" type="button" onClick={() => playback.toggle(scene)}>
        {playback.paused[scene] ? "Resume messages" : "Pause messages"}
      </button>}
    </div>
    {!playback.reduced && <span className="sr-only" aria-live="polite">{latestTurn?.speaker === "customer" ? latestTurn.text : latestTurn?.blocks.map(block => block.kind === "product" ? null : block.content)}</span>}
    <div className="agent-conversation-body">
      <div className="agent-conversation-viewport" ref={viewport} role="region" aria-label="Scrollable conversation" tabIndex={0}
        onWheel={event => { if (event.deltaY < 0) stopFollowing(); }}
        onTouchStart={event => { touchY.current = event.touches[0]?.clientY ?? 0; }}
        onTouchMove={event => {
          const y = event.touches[0]?.clientY ?? 0;
          if (y > touchY.current + 5) stopFollowing();
          touchY.current = y;
        }}
        onPointerDown={event => {
          const view = event.currentTarget;
          if (event.target === view && event.clientX - view.getBoundingClientRect().left >= view.clientWidth) stopFollowing();
        }}
        onKeyDown={event => {
          if (event.target === event.currentTarget && ["ArrowUp", "PageUp", "Home"].includes(event.key)) stopFollowing();
        }}
        onScroll={event => {
          const view = event.currentTarget;
          if (!following && view.scrollHeight - view.clientHeight - view.scrollTop < 24) setFollowing(true);
        }}>
        <ol className="agent-transcript" aria-label="Agent conversation">
          {[customer(profile?.[scene] ?? question), ...turns.slice(0, step)].map((turn, index) => (
            <li key={`${scene}-${index}`} data-speaker={turn.speaker}>
              <div className="agent-turn-content">
                <span className="sr-only">{turn.speaker === "customer" ? "You" : "SupercarDash Agent"}</span>
                {turn.speaker === "customer" ? <p>{turn.text}</p> : turn.blocks.map((block, index) => {
                  if (block.kind === "product") {
                    const product = visuals[block.visual];
                    return product && <div key={index} className="agent-message-product" data-product={block.visual}>{product}</div>;
                  }
                  return block.kind === "heading" ? <h3 key={index}>{block.content}</h3> : <p key={index}>{block.content}</p>;
                })}
              </div>
            </li>
          ))}
        </ol>
      </div>
      {!following && <button className="agent-jump-latest" type="button" onClick={() => {
        setFollowing(true);
        latestMessage(playback.reduced ? "instant" : "smooth");
      }}>Jump to latest</button>}
    </div>
  </div>;
}

export function AgentProductScene({ scene, visuals }: { scene: Scene; visuals: ConversationVisuals }) {
  const { step } = useAgentScene(scene);
  return <SceneContext.Provider value={scene}>
    <div className="agent-product-scene" data-agent-scene={scene} data-agent-ready={step >= scenes[scene].turns.length}>
      <AgentConversation key={scene} scene={scene} visuals={visuals} />
    </div>
  </SceneContext.Provider>;
}
