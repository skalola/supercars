"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type Visual = "passport" | "configuration" | "maintenance" | "serviceActions" | "repair" | "parts" | "cart" |
  "shops" | "quote" | "booking" | "history" | "recordUpdate";
export type ConversationVisuals = Partial<Record<Visual, ReactNode>>;

type ResponseBlock = { kind: "paragraph" | "heading"; content: ReactNode } | { kind: "product"; visual: Visual };

type Turn =
  | { speaker: "customer"; text: string }
  | { speaker: "assistant"; blocks: ResponseBlock[] };

function customer(text: string): Turn { return { speaker: "customer", text }; }
function answer(content: ReactNode | ResponseBlock[], visual?: Visual): Turn {
  const blocks: ResponseBlock[] = Array.isArray(content) ? content : [{ kind: "paragraph", content }];
  return { speaker: "assistant", blocks: visual ? [...blocks, { kind: "product", visual }] : blocks };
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
    question: "What maintenance does my car need next?",
    turns: [
      answer("The air filter was replaced at 30,400 mi. On this schedule, it’s next due at 35,000 mi.", "maintenance"),
    ],
  },
  repair: {
    question: "My technician says I need front brake pads and rotors. Can you prepare a repair report?",
    turns: [
      answer("I’ve prepared the report from the technician’s findings. It’s ready to share with a service shop.", "repair"),
    ],
  },
  parts: {
    question: "Find front brake pads for my Ferrari 458. Show me OEM and aftermarket options.",
    turns: [
      answer("Does it still have the factory carbon-ceramic brakes, or has it been converted?"),
      customer("It still has the factory brakes."),
      answer("Both options match the recorded factory brake package in the demo catalog. The aftermarket option costs less per pack.", "parts"),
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
    question: "Book a service appointment for my front brake repair.",
    turns: [
      answer("I found an example appointment. The repair report can go with the request.", "shops"),
    ],
  },
  history: {
    question: "Show me my vehicle’s maintenance history.",
    turns: [
      answer("The service records show the filter replacement and signed-off brake work.", "history"),
      customer("Will you remember these parts next time I need service?"),
      answer("I can use the authorized installation record to check future maintenance and fitment for this car.", "recordUpdate"),
    ],
  },
} satisfies Record<string, { question: string; turns: Turn[] }>;

type Scene = keyof typeof scenes;
type Positions = Partial<Record<Scene, number>>;
type Playback = {
  positions: Positions;
  active?: Scene;
  paused: Partial<Record<Scene, boolean>>;
  reduced: boolean;
  toggle: (scene: Scene) => void;
};

const PlaybackContext = createContext<Playback>({
  positions: {}, paused: {}, reduced: false, toggle() {},
});
const sceneKeys = Object.keys(scenes) as Scene[];

export function AgentPlayback({ children }: { children: ReactNode }) {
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

  return <PlaybackContext.Provider value={{ active, positions, paused, reduced, toggle }}><div ref={workspace} className="unified-agent-playback">{children}</div></PlaybackContext.Provider>;
}

function position(playback: Playback, scene: Scene) {
  return playback.reduced ? scenes[scene].turns.length : playback.positions[scene] ?? 0;
}

export type AgentEvent = { question: string; reply: string; visual: Visual };

type SceneProps = {
  scene: Scene;
  visuals: ConversationVisuals;
  events?: readonly AgentEvent[];
};

function AgentConversation({ scene, visuals, events = [] }: SceneProps) {
  const playback = useContext(PlaybackContext);
  const { question, turns } = scenes[scene];
  const step = position(playback, scene);
  const viewport = useRef<HTMLDivElement>(null);
  const touchY = useRef<number>(0);
  const eventCount = events.length;
  const previousStep = useRef(step);
  const previousFollowup = useRef(eventCount);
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
    const advanced = step > previousStep.current;
    previousStep.current = step;
    const submitted = eventCount > previousFollowup.current;
    previousFollowup.current = eventCount;
    if (!submitted && (!advanced || step === 1 || !following || playback.reduced)) return;
    const frame = window.requestAnimationFrame(() => latestMessage(playback.reduced ? "instant" : "smooth"));
    return () => window.cancelAnimationFrame(frame);
  }, [step, following, playback.reduced, eventCount]);

  function stopFollowing() {
    if (!following) return;
    const view = viewport.current;
    view?.scrollTo({ top: view.scrollTop, behavior: "instant" });
    setFollowing(false);
  }

  const latestTurn = turns[step - 1];
  const transcript = [customer(question), ...turns.slice(0, step)];
  for (const event of events) transcript.push(customer(event.question), answer(event.reply, event.visual));
  return <div className="agent-replay-conversation" data-agent-playing={playback.active === scene}>
    <div className="agent-replay-heading">
      <strong>SupercarDash Agent</strong>
      <span>Product demonstration</span>
      {!playback.reduced && step < turns.length && <button className="agent-pause" type="button" onClick={() => playback.toggle(scene)}>
        {playback.paused[scene] ? "Resume messages" : "Pause messages"}
      </button>}
    </div>
    {!playback.reduced && <span className="sr-only" aria-live="polite">{events.at(-1)?.reply ?? (latestTurn?.speaker === "customer" ? latestTurn.text : latestTurn?.blocks.map(block => block.kind === "product" ? null : block.content))}</span>}
    <div className="agent-conversation-body">
      <div className="agent-conversation-viewport" ref={viewport} style={{ scrollbarGutter: "stable" }} role="region" aria-label="Scrollable conversation" tabIndex={0}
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
          {transcript.map((turn, index) => (
            <li key={`${scene}-${index}`} data-speaker={turn.speaker}
              style={{ display: "flex", width: "100%", minWidth: 0, justifyContent: turn.speaker === "customer" ? "flex-end" : undefined }}>
              <div className="agent-turn-content" style={turn.speaker === "customer"
                ? { minWidth: 0, maxWidth: "min(85%, 38rem)" }
                : { minWidth: 0, width: "100%" }}>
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

export function AgentProductScene({ scene, visuals, events = [] }: SceneProps) {
  const step = position(useContext(PlaybackContext), scene);
  return <div className="agent-product-scene" data-agent-scene={scene} data-agent-ready={step >= scenes[scene].turns.length}>
      <AgentConversation key={scene} scene={scene} visuals={visuals} events={events} />
    </div>;
}
