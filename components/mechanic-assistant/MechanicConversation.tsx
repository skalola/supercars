"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigationSession } from "@/components/site/use-navigation-session";
import { AssistantVehicleSelector, type AssistantVehicle, type AssistantMakeOption } from "@/components/vehicles/AssistantVehicleSelector";
import { fetchDiagnosticCodeEntries } from "@/lib/mechanic-assistant/code-catalog-client";
import { CONSUMER_GUIDANCE_LIMIT, getConsumerGuidance, type ConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { extractDiagnosticCodes, getDiagnosticCodeReference } from "@/modules/mechanic-intelligence/domain/diagnostic-code-reference";
import { resolveDiagnosticMake, type DiagnosticCatalogEntries } from "@/modules/mechanic-intelligence/domain/diagnostic-catalog";
import { reportsVehicleCheck } from "@/modules/mechanic-intelligence/domain/vehicle-check-follow-up";
import { isModuleScopedCode } from "@/modules/mechanic-intelligence/domain/vehicle-diagnostic-references";
import { GarageVehiclePicker } from "./GarageVehiclePicker";
import { MechanicAssessment } from "./MechanicAssessment";
import { MechanicPartsLink } from "./MechanicPartsLink";
import styles from "./mechanic-assistant.module.css";

type Turn = { id: number; message: string; observations: string[]; guidance: ConsumerGuidance; ownerId: string | null; lookingUp: boolean };

export function MechanicConversation({ initialVehicle, lockedMake }: { initialVehicle: AssistantVehicle | null; lockedMake?: AssistantMakeOption }) {
  const session = useNavigationSession();
  const [selection, setSelection] = useState<{ vehicle: AssistantVehicle | null; ownerId: string | null }>({ vehicle: initialVehicle, ownerId: null });
  const vehicle = selection.ownerId && selection.ownerId !== session?.userId ? null : selection.vehicle;
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const input = useRef<HTMLTextAreaElement>(null);
  const latest = useRef<HTMLDivElement>(null);
  const nextTurnId = useRef(0);
  const lookupCache = useRef(new Map<string, Promise<DiagnosticCatalogEntries>>());
  const previous = turns.at(-1);

  useEffect(() => {
    if (previous) latest.current?.scrollIntoView({ block: "nearest" });
  }, [previous]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || message.length > CONSUMER_GUIDANCE_LIMIT) return;
    const isReportedCheck = previous?.guidance.pendingCheck && reportsVehicleCheck(previous.guidance.pendingCheck, message);
    const messageCodes = extractDiagnosticCodes(message);
    const isScopedCodeFollowUp = previous?.guidance.question && messageCodes.some(isModuleScopedCode)
      && messageCodes.every((code) => extractDiagnosticCodes(previous.observations.join(". ")).includes(code));
    const newCodeQuestion = previous?.guidance.topic === "DIAGNOSTIC_CODE" && !isReportedCheck && !isScopedCodeFollowUp && messageCodes.length > 0
      && !/\b(?:also|alongside|along with|as well|too)\b/i.test(message);
    const continuing = previous && !newCodeQuestion
      && (previous.guidance.question || previous.guidance.topic === "DIAGNOSTIC_CODE" || previous.guidance.urgency === "IMMEDIATE"
        || isReportedCheck);
    const observations = continuing ? [
      previous.observations[0], ...previous.observations.slice(1).slice(-3), message,
    ] : [message];
    const identity = vehicle?.mode === "VIN" ? { ...vehicle.identity, vin: vehicle.vin }
      : vehicle ? { year: vehicle.year, makeSlug: vehicle.make.slug, modelSlug: vehicle.model.slug } : { makeSlug: lockedMake?.slug };
    const followUp = observations.slice(1).join(". ") || undefined;
    const nextGuidance = getConsumerGuidance(observations[0], followUp, identity, undefined, observations);
    const guidance = previous?.guidance.urgency === "IMMEDIATE" && nextGuidance.urgency !== "IMMEDIATE"
      ? previous.guidance : nextGuidance;
    const id = ++nextTurnId.current;
    const text = observations.join(". ");
    const codes = guidance.urgency === "IMMEDIATE" ? [] : extractDiagnosticCodes(text).filter((code) => !getDiagnosticCodeReference(code) && !isModuleScopedCode(code));
    setTurns((current) => [...current, { id, message, observations, guidance, ownerId: vehicle ? selection.ownerId : null, lookingUp: codes.length > 0 }]);
    setDraft("");
    if (!codes.length) return;

    const make = resolveDiagnosticMake(text, identity.makeSlug);
    const key = JSON.stringify([make, [...codes].sort()]);
    const cache = lookupCache.current;
    let lookup = cache.get(key);
    if (!lookup) {
      lookup = fetchDiagnosticCodeEntries(codes, make).catch(() => {
        cache.delete(key);
        return {};
      });
      if (cache.size >= 64) cache.clear();
      cache.set(key, lookup);
    }
    void lookup.then((catalog) => {
      const resolved = getConsumerGuidance(observations[0], followUp, identity, catalog, observations);
      setTurns((current) => current.map((turn) => turn.id === id ? { ...turn, guidance: resolved, lookingUp: false } : turn));
    });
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
              ? getConsumerGuidance(turn.observations[0], turn.observations.slice(1).join(". ") || undefined, { makeSlug: lockedMake?.slug }, undefined, turn.observations)
              : turn.guidance;
            return <div className={styles.turn} key={turn.id} ref={index === turns.length - 1 ? latest : undefined}>
              <p className={styles.message}>{turn.message}</p>
              {turn.lookingUp ? <p role="status">Looking up the diagnostic code…</p> : <MechanicAssessment guidance={guidance}>
                {index === turns.length - 1 && guidance.showParts && <MechanicPartsLink vehicle={vehicle} makeSlug={lockedMake?.slug} />}
              </MechanicAssessment>}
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
