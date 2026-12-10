"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type DemoEvent = "cart" | "quote" | "draft" | "signed";
type Visual = "passport" | "configuration" | "maintenance" | "serviceActions" | "repair" | "parts" | "cart" |
  "shops" | "quote" | "booking" | "history" | "recordUpdate" | "clientParts" | "clientCart" |
  "clientService" | "clientDraft" | "clientVehicle" | "clientResult";
export type ConversationVisuals = Partial<Record<Visual, ReactNode>>;

type Turn =
  | { speaker: "customer"; text: string }
  | { speaker: "assistant"; text: string; visual?: Visual; events: DemoEvent[] };

function customer(text: string): Turn { return { speaker: "customer", text }; }
function answer(text: string, visual?: Visual, ...events: DemoEvent[]): Turn {
  return { speaker: "assistant", text, visual, events };
}

const scenes = {
  vehicle: {
    question: "What do you know about my Ferrari?",
    turns: [
      answer("I found the factory record for your 458 Italia. Here’s what’s recorded for this car.", "passport"),
      customer("Has anything been changed from the factory setup?"),
      answer("The original inspection records factory carbon-ceramic brakes. I don’t see a conversion in that record.", "configuration"),
    ],
  },
  maintenance: {
    question: "What service does my car need next?",
    turns: [
      answer("The air filter was serviced at 30,400 mi. This sample schedule puts its next service at 35,000 mi.", "maintenance"),
      customer("Can you help me get that done?"),
      answer("Yes. You can take the filter service to a shop for review. The front brake job is a separate technician finding.", "serviceActions"),
    ],
  },
  repair: {
    question: "My technician says I need front pads and rotors. What else do I need?",
    turns: [
      answer("For the confirmed brake job, plan on cleaner as well. The shop should check the hardware before you order.", "repair"),
      customer("Can you find the parts for me?"),
      answer("Here’s what the sample catalog can establish from the recorded brake package.", "parts"),
    ],
  },
  parts: {
    question: "I need front brake pads for my Ferrari 458.",
    turns: [
      answer("Does it still have the factory carbon-ceramic brakes, or has it been converted?"),
      customer("It still has the factory brakes."),
      answer("The inspection and sample catalog agree on the pads and rotors. I’ve included the cleaner the job calls for.", "parts"),
      customer("Add everything I need for the job to my cart."),
      answer("Here’s the sample basket. The shop still needs to confirm the companion hardware and final charges.", "cart", "cart", "quote"),
      customer("Can you find a shop to install these?"),
      answer("This sample New York shop matches the brake-kit capability the job requires. Availability needs its review.", "shops"),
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
      answer("This sample New York shop matches the brake capability the job needs. It hasn’t confirmed availability.", "shops"),
      customer("Let’s use that shop and the brake basket. What will it cost?"),
      answer("I can show the parts subtotal. The shop still needs to confirm labor, taxes and the final total.", "quote", "cart"),
      customer("Prepare the booking for review."),
      answer("The review draft is ready. The shop will need to confirm availability before this can become an appointment.", "booking", "draft"),
    ],
  },
  history: {
    question: "Show me the work completed on my car.",
    turns: [
      answer("Here are the maintenance and brake records on file. The replacement is backed by a separate sample technician sign-off.", "history"),
      customer("Will you remember these parts next time I need service?"),
      answer("I can use the authorized installation record to check future maintenance and fitment for this car.", "recordUpdate", "signed"),
    ],
  },
  retailer: {
    question: "Can you find front brakes for my 2014 Ferrari 458 Italia?",
    turns: [
      answer("Which brake package is installed?"),
      customer("The installer record shows factory carbon-ceramic brakes."),
      answer("The sample catalog supports these parts for that package.", "clientParts"),
      customer("Add those parts to my sample cart."),
      answer("Your cart is ready to review.", "clientCart"),
    ],
  },
  embeddedService: {
    question: "Can your shop help with my air filter service?",
    turns: [
      answer("The sample schedule puts the next filter service at 35,000 mi.", "clientService"),
      customer("Can you prepare an appointment for review?"),
      answer("I’ve prepared the draft. The shop still needs to confirm a time.", "clientDraft"),
    ],
  },
  embeddedDealer: {
    question: "What would you recommend for my next visit?",
    turns: [
      answer("The recorded mileage and sample service schedule point to the engine air filter.", "clientService"),
      customer("Can you add that to my service advisor’s review?"),
      answer("The service item is ready for review. No appointment has been confirmed.", "clientDraft"),
    ],
  },
  embeddedPlatform: {
    question: "Can this app check which brake setup my Ferrari uses?",
    turns: [
      answer("The authorized inspection records factory carbon-ceramic brakes.", "clientVehicle"),
      customer("What can the app use from that result?"),
      answer("Your app can show the vehicle context and use it to review parts through a scoped API integration.", "clientResult"),
    ],
  },
} satisfies Record<string, { question: string; turns: Turn[] }>;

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

export function AgentConversation({ scene, embedded = false, visuals }: { scene: Scene; embedded?: boolean; visuals: ConversationVisuals }) {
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

  return <div className="agent-replay-conversation" data-agent-playing={playback.active === scene}>
    <div className="agent-replay-heading">
      <strong>{embedded ? "Powered by SupercarDash" : "SupercarDash Agent"}</strong>
      <span>Sample data{profile && ` · ${profile.outcome}`}</span>
      {!playback.reduced && step < turns.length && <button className="agent-pause" type="button" onClick={() => playback.toggle(scene)}>
        {playback.paused[scene] ? "Resume messages" : "Pause messages"}
      </button>}
    </div>
    {!playback.reduced && <span className="sr-only" aria-live="polite">{step > 0 ? turns[step - 1]?.text : ""}</span>}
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
          <li data-speaker="customer"><p>{profile?.questions[scene] ?? question}</p></li>
          {turns.slice(0, step).map((turn, index) => <li key={`${scene}-${index}`} data-speaker={turn.speaker}>
            <p>{turn.text}</p>
            {turn.speaker === "assistant" && turn.visual && visuals[turn.visual] &&
              <div className="agent-message-product" data-product={turn.visual}>{visuals[turn.visual]}</div>}
          </li>)}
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
