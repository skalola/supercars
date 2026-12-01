"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigationSession } from "@/components/site/use-navigation-session";
import { AssistantVehicleSelector, type AssistantVehicle, type AssistantMakeOption } from "@/components/vehicles/AssistantVehicleSelector";
import { CONSUMER_GUIDANCE_LIMIT, getConsumerGuidance, type ConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { extractDiagnosticCodes } from "@/modules/mechanic-intelligence/domain/diagnostic-code-reference";
import { GarageVehiclePicker } from "./GarageVehiclePicker";
import { MechanicAssessment } from "./MechanicAssessment";
import { MechanicPartsLink } from "./MechanicPartsLink";
import styles from "./mechanic-assistant.module.css";

type Turn = { message: string; observations: string[]; guidance: ConsumerGuidance; ownerId: string | null };

export function MechanicConversation({ initialVehicle, lockedMake }: { initialVehicle: AssistantVehicle | null; lockedMake?: AssistantMakeOption }) {
  const session = useNavigationSession();
  const [selection, setSelection] = useState<{ vehicle: AssistantVehicle | null; ownerId: string | null }>({ vehicle: initialVehicle, ownerId: null });
  const vehicle = selection.ownerId && selection.ownerId !== session?.userId ? null : selection.vehicle;
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const input = useRef<HTMLTextAreaElement>(null);
  const latest = useRef<HTMLDivElement>(null);
  const previous = turns.at(-1);

  useEffect(() => {
    if (previous) latest.current?.scrollIntoView({ block: "nearest" });
  }, [previous]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || message.length > CONSUMER_GUIDANCE_LIMIT) return;
    const newCodeQuestion = previous?.guidance.topic === "DIAGNOSTIC_CODE" && extractDiagnosticCodes(message).length > 0
      && !/\b(?:also|alongside|along with|as well|too)\b/i.test(message);
    const continuing = previous && !newCodeQuestion
      && (previous.guidance.question || previous.guidance.topic === "DIAGNOSTIC_CODE" || previous.guidance.urgency === "IMMEDIATE");
    const observations = continuing ? [
      previous.observations[0], ...previous.observations.slice(1).slice(-3), message,
    ] : [message];
    const identity = vehicle?.mode === "VIN" ? vehicle.identity
      : vehicle ? { year: vehicle.year, makeSlug: vehicle.make.slug, modelSlug: vehicle.model.slug } : { makeSlug: lockedMake?.slug };
    const nextGuidance = getConsumerGuidance(observations[0], observations.slice(1).join(". ") || undefined, identity);
    const guidance = previous?.guidance.urgency === "IMMEDIATE" && nextGuidance.urgency !== "IMMEDIATE"
      ? previous.guidance : nextGuidance;
    setTurns((current) => [...current, { message, observations, guidance, ownerId: vehicle ? selection.ownerId : null }]);
    setDraft("");
  }

  function reset() {
    setDraft("");
    setTurns([]);
    input.current?.focus();
  }

  const label = turns.length ? "Message the Mechanic Assistant" : "What’s happening with your car?";

  return (
    <div className={styles.workspace} data-started={turns.length > 0}>
      {previous ? <>
        <div className={styles.threadActions}>
          <button type="button" className={styles.secondary} onClick={reset}>New chat</button>
        </div>
        <div className={styles.thread} role="log" aria-label="Conversation">
          {turns.map((turn, index) => {
            const guidance = turn.ownerId && turn.ownerId !== session?.userId
              ? getConsumerGuidance(turn.observations[0], turn.observations.slice(1).join(". ") || undefined, { makeSlug: lockedMake?.slug })
              : turn.guidance;
            return <div className={styles.turn} key={index} ref={index === turns.length - 1 ? latest : undefined}>
              <p className={styles.message}>{turn.message}</p>
              <MechanicAssessment guidance={guidance}>
                {index === turns.length - 1 && guidance.showParts && <MechanicPartsLink vehicle={vehicle} makeSlug={lockedMake?.slug} />}
              </MechanicAssessment>
            </div>;
          })}
        </div>
      </> : <div className={styles.empty}>
        <h2>What’s happening with your car?</h2>
      </div>}
      <form className={styles.composer} onSubmit={submit}>
        <textarea
          ref={input}
          aria-label={label}
          value={draft}
          maxLength={CONSUMER_GUIDANCE_LIMIT}
          rows={2}
          required
          onChange={({ target }) => setDraft(target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            if (draft.trim()) event.currentTarget.form?.requestSubmit();
          }}
          placeholder={previous ? "Add a detail or ask a question" : "Describe a symptom or ask about a part"}
        />
        <div className={styles.composerActions}>
          <AssistantVehicleSelector vehicle={vehicle} lockedMake={lockedMake}
            onChange={(next) => setSelection({ vehicle: next, ownerId: next && vehicle ? selection.ownerId : null })}
            disabled={false} vinAccess="PUBLIC" presentation="modal"
            renderVehicleSource={(close) => <GarageVehiclePicker makeSlug={lockedMake?.slug} onChoose={(next, ownerId) => {
              setSelection({ vehicle: next, ownerId });
              close();
            }} />}
          />
          <button type="submit" className={styles.primary} aria-label="Send message" disabled={!draft.trim()}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 19V5m-6 6 6-6 6 6" />
            </svg>
          </button>
        </div>
      </form>
      {lockedMake && !previous && <MechanicPartsLink vehicle={vehicle} makeSlug={lockedMake.slug} />}
    </div>
  );
}
