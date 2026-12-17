"use client";

import { generalExplanationKind } from "@/modules/mechanic-intelligence/domain/general-engineering-explanation";
import { inquiryWindow } from "@/modules/mechanic-intelligence/domain/inquiry-window";
import { cognitiveEligible, hasEngineeringQuantities, hasNetworkObjective } from "@/modules/mechanic-intelligence/domain/engineering-perception";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigationSession } from "@/components/site/use-navigation-session";
import { refreshNavigationSession } from "@/components/site/navigation-session-cache";
import { AssistantVehicleSelector, type AssistantVehicle, type AssistantMakeOption } from "@/components/vehicles/AssistantVehicleSelector";
import { fetchDiagnosticCodeEntries } from "@/lib/mechanic-assistant/code-catalog-client";
import { CONSUMER_GUIDANCE_LIMIT, getConsumerGuidance, type ConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { resolveConversationVehicle, selectConversationInvestigation, splitDistinctMechanicInquiries } from "@/modules/mechanic-intelligence/domain/conversation-routing";
import { resolveDiagnosticMake, type DiagnosticCatalogEntries } from "@/modules/mechanic-intelligence/domain/diagnostic-catalog";
import { advanceDiagnosticInvestigation, getInvestigationCatalogCodes, replayDiagnosticInvestigation, type DiagnosticInvestigation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { buildInvestigationState } from "@/modules/mechanic-intelligence/domain/investigation-state";
import { makeInvestigationCheckpoint, readInvestigationCheckpoint, removeInvestigationCheckpoint, writeInvestigationCheckpoint, type InvestigationCheckpoint } from "@/lib/mechanic-assistant/investigation-checkpoint";
import { lookupMechanicManual } from "@/app/actions/mechanic-manual";
import { continuedWorkshopComparison } from "@/modules/mechanic-intelligence/domain/workshop-comparison-pair";
import { canGroundConsumer, groundConsumer, manualInquiryKind } from "@/modules/mechanic-intelligence/domain/manual-grounding";
import { readInquiryMessage } from "@/modules/mechanic-intelligence/domain/inquiry-context";
import { GarageVehiclePicker } from "./GarageVehiclePicker";
import { MechanicAssessment } from "./MechanicAssessment";
import { MechanicPartsLink } from "./MechanicPartsLink";
import styles from "./mechanic-assistant.module.css";

type Turn = DiagnosticInvestigation & { id: number; investigationId: number; message: string; ownerId: string | null; lookingUp: boolean; checkpointScope: string | null; reasoning?: "PENDING" | "FALLBACK" };

export function MechanicConversation({ initialVehicle, lockedMake, reasoningEnabled = false, fullHeight = false }: {
  initialVehicle: AssistantVehicle | null; lockedMake?: AssistantMakeOption; reasoningEnabled?: boolean; fullHeight?: boolean;
}) {
  const session = useNavigationSession();
  const [selection, setSelection] = useState<{ vehicle: AssistantVehicle | null; ownerId: string | null }>({ vehicle: initialVehicle, ownerId: null });
  const vehicle = selection.ownerId && selection.ownerId !== session?.userId ? null : selection.vehicle;
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [saved, setSaved] = useState<{ viewer: string | null; vehicle: AssistantVehicle | null; turns: Turn[]; restored?: Pick<InvestigationCheckpoint, "viewer" | "vehicleScope"> }>();
  const [checkpoint, setCheckpoint] = useState<InvestigationCheckpoint>();
  const [restored, setRestored] = useState<Pick<InvestigationCheckpoint, "viewer" | "vehicleScope">>();
  const [checkpointStatus, setCheckpointStatus] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const latest = useRef<HTMLDivElement>(null);
  const nextTurnId = useRef(0);
  const lookupCache = useRef(new Map<string, Promise<DiagnosticCatalogEntries>>());
  const viewer = session?.userId ?? null;
  const checkpointScope = selection.ownerId || vehicle?.mode === "VIN" ? null : JSON.stringify([
    lockedMake?.slug ?? null, vehicle?.make.id ?? null, vehicle?.model.id ?? null, vehicle?.year ?? null, vehicle?.variant ?? null,
  ]);
  const selectedIdentity = vehicle?.mode === "VIN" ? { year: vehicle.identity.year, makeSlug: vehicle.identity.makeSlug, modelSlug: vehicle.identity.modelSlug, vin: vehicle.vin }
    : vehicle ? { year: vehicle.year, makeSlug: vehicle.make.slug, modelSlug: vehicle.model.slug } : { makeSlug: lockedMake?.slug };
  const threadVisible = !restored || (session !== null && restored.viewer === viewer && restored.vehicleScope === checkpointScope);
  const visibleTurns = threadVisible ? turns : [];
  const previous = visibleTurns.at(-1);
  const canResume = saved && saved.viewer === viewer && saved.vehicle === vehicle && (!saved.restored || session !== null);
  const visibleCheckpoint = session && checkpoint?.viewer === viewer ? checkpoint : undefined;
  const canSave = checkpointScope && previous?.checkpointScope === checkpointScope && !previous.lookingUp && previous.reasoning !== "PENDING"
    && !previous.guidance.showParts && previous.guidance.urgency !== "IMMEDIATE";

  useEffect(() => {
    let active = true;
    try {
      const snapshot = readInvestigationCheckpoint(window.sessionStorage);
      if (snapshot) void refreshNavigationSession({ force: true }).then((verified) => {
        if (active && verified?.userId === snapshot.viewer) setCheckpoint(snapshot);
      });
    } catch { /* In-memory resume still works with browser storage disabled. */ }
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (previous) latest.current?.scrollIntoView({ block: "nearest" });
  }, [previous]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || message.length > CONSUMER_GUIDANCE_LIMIT) return;
    const history = visibleTurns.filter((turn) => (!turn.ownerId || turn.ownerId === viewer) && turn.checkpointScope === checkpointScope);
    const inquiries = splitDistinctMechanicInquiries(message, selectedIdentity);
    if (!threadVisible) {
      setRestored(undefined);
      setTurns([]);
    }
    inquiries.forEach((inquiry, index) => {
      history.push(submitInquiry(inquiry, history, index === inquiries.length - 1));
    });
    setCheckpointStatus("");
    setDraft("");
  }

  function submitInquiry(message: string, history: readonly Turn[], mayReason: boolean): Turn {
    const identity = resolveConversationVehicle(message, selectedIdentity, history.at(-1));
    const prior = selectConversationInvestigation(message, identity, history);
    const investigation = advanceDiagnosticInvestigation(message, identity, prior);
    const { observations, guidance } = investigation;
    const id = ++nextTurnId.current;
    const text = observations.join(". ");
    const codes = getInvestigationCatalogCodes(text, guidance.urgency);
    const manualInquiry = continuedWorkshopComparison(observations.at(-2), message) ?? message;
    const manualKind = !guidance.electricalPathFinding && !codes.length && canGroundConsumer(guidance) && !readInquiryMessage(message).choices && manualInquiryKind(manualInquiry);
    const engineering = cognitiveEligible(observations,guidance,"OWNER");
    const engineeringObjective = engineering && (hasEngineeringQuantities(observations) || hasNetworkObjective(observations));
    const theoryFallback = manualKind === "THEORY" && generalExplanationKind(observations) === "THEORY";
    const useReasoning = Boolean(mayReason && !guidance.electricalPathFinding && guidance.testComparisonStatus !== "INCOMPARABLE" && (engineeringObjective || manualKind !== "THEORY" || theoryFallback) && reasoningEnabled && viewer && !codes.length && guidance.urgency !== "IMMEDIATE"
      && (engineering || theoryFallback || (!(guidance.question && guidance.ownerPrompt) && !guidance.showParts && !guidance.topic && !guidance.nextTest && !guidance.nextChecks?.length && !guidance.observationsUnavailable)));
    const eligibleScope = observations.length > 1 && prior?.checkpointScope !== checkpointScope ? null : checkpointScope;
    const investigationId = observations.length > 1 ? prior?.investigationId ?? id : id;
    const turn: Turn = { ...investigation, id, investigationId, message, ownerId: vehicle ? selection.ownerId : null,
      lookingUp: codes.length > 0, checkpointScope: eligibleScope, reasoning: useReasoning ? "PENDING" : undefined };
    setTurns((current) => [...current, turn]);
    function requestReasoning() {
      void fetch("/api/mechanic/reason", {
        method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ observations: engineering ? observations : inquiryWindow(observations),
          ...(vehicle?.mode === "VIN" && vehicle.identity.factoryConfigurationProof
            ? { factoryConfigurationProof: vehicle.identity.factoryConfigurationProof } : {}) }),
      }).then(async (response) => {
        if (!response.ok) return { decision: "FALLBACK" } as const;
        return await response.json() as { decision: "REASONED" | "DETERMINISTIC" | "FALLBACK"; guidance?: ConsumerGuidance };
      }).catch(() => ({ decision: "FALLBACK", guidance: undefined } as const)).then((result) => {
        setTurns((current) => current.map((turn) => {
          if (turn.id !== id) return turn;
          if (current.at(-1)?.id !== id) return { ...turn, reasoning: undefined };
          if (result.decision !== "REASONED" || !result.guidance) return { ...turn, reasoning: result.decision === "FALLBACK" ? "FALLBACK" : undefined };
          return { ...turn, reasoning: undefined, guidance: result.guidance, state: buildInvestigationState(turn.state.reports, identity, result.guidance) };
        }));
      });
    }
    const needsPassage = manualKind === "WORKSHOP_COMPARISON" || theoryFallback || (!guidance.testComparisonStatus &&
      (!useReasoning || (!engineeringObjective && (manualKind === "OPERATING_PRINCIPLE" || manualKind === "IDENTIFICATION" || manualKind === "INPUT_OUTPUT"))));
    if (manualKind && needsPassage) {
      void lookupMechanicManual(manualInquiry, observations.slice(-2), vehicle?.mode === "MODEL" ? vehicle.model.id : undefined).catch(() => null).then(passage => {
        if (!passage) {
          if (useReasoning) requestReasoning();
          return;
        }
        setTurns(current => current.map(savedTurn => {
          if (savedTurn.id !== id) return savedTurn;
          const enriched = groundConsumer(manualInquiry, savedTurn.guidance, passage);
          return { ...savedTurn, reasoning: undefined, guidance: enriched, state: buildInvestigationState(savedTurn.state.reports, identity, enriched) };
        }));
      });
    } else if (useReasoning) requestReasoning();
    if (!codes.length) return turn;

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
      const resolved = advanceDiagnosticInvestigation(message, identity, prior, catalog);
      setTurns((current) => current.map((turn) => turn.id === id
        ? { ...turn, ...resolved, lookingUp: false } : turn));
    });
    return turn;
  }

  function reset() {
    const recent = visibleTurns.slice(-5);
    if (previous && !previous.guidance.showParts && recent.every((turn) =>
      !turn.lookingUp && turn.reasoning !== "PENDING" && (!turn.ownerId || turn.ownerId === viewer))) {
      setSaved({ viewer, vehicle, turns: recent, restored });
    } else setSaved(undefined);
    setDraft("");
    setTurns([]);
    setRestored(undefined);
    setCheckpointStatus("");
    input.current?.focus();
  }

  async function saveCheckpoint() {
    if (!canSave || !previous || !checkpointScope) return;
    const verified = await refreshNavigationSession({ force: true });
    if (!verified || verified.userId !== viewer) { setCheckpointStatus("Couldn’t confirm this viewer. Try again."); return; }
    const snapshot = makeInvestigationCheckpoint({ viewer, vehicleScope: checkpointScope, observations: previous.state.reports.map(({ text, submitted }) => submitted ?? text) });
    if (!snapshot) { setCheckpointStatus("This investigation could not be saved."); return; }
    try {
      writeInvestigationCheckpoint(window.sessionStorage, snapshot);
      setCheckpoint(snapshot);
      setCheckpointStatus("Saved in this tab for up to 24 hours.");
    } catch { setCheckpointStatus("This browser could not save the investigation."); }
  }

  async function resumeCheckpoint() {
    if (!visibleCheckpoint || visibleCheckpoint.vehicleScope !== checkpointScope) return;
    const verified = await refreshNavigationSession({ force: true });
    if (!verified || verified.userId !== visibleCheckpoint.viewer) { setCheckpointStatus("Couldn’t confirm this viewer. Try again."); return; }
    try {
      const snapshot = readInvestigationCheckpoint(window.sessionStorage);
      if (!snapshot) {
        setCheckpoint(undefined);
        setCheckpointStatus("The saved investigation has expired or was removed.");
        return;
      }
      if (snapshot.viewer !== verified.userId || snapshot.vehicleScope !== checkpointScope) return;
      const { observations } = snapshot;
      const investigation = replayDiagnosticInvestigation(observations, resolveConversationVehicle(observations[0], selectedIdentity));
      if (!investigation) return;
      setRestored({ viewer: snapshot.viewer, vehicleScope: snapshot.vehicleScope });
      const id = ++nextTurnId.current;
      setTurns([{ ...investigation, id, investigationId: id, message: observations.at(-1)!, ownerId: null, lookingUp: false, checkpointScope }]);
      setCheckpointStatus("");
      input.current?.focus();
    } catch { setCheckpointStatus("This browser could not restore the investigation."); }
  }

  const label = previous ? "Message the Mechanic Assistant" : "What’s happening with your car?";

  return (
    <div className={styles.workspace} data-started={visibleTurns.length > 0} data-full-height={fullHeight}>
      <div className={fullHeight ? styles.workspaceScroll : undefined}>
      {previous ? <>
        <div className={styles.threadActions}>
          {canSave && <button type="button" className={styles.secondary} onClick={saveCheckpoint}>Save in this tab</button>}
          <button type="button" className={styles.secondary} onClick={reset}>New chat</button>
        </div>
        <div className={styles.thread} role="log" aria-label="Conversation">
          {visibleTurns.map((turn, index) => {
            const guidance = turn.ownerId && turn.ownerId !== session?.userId
              ? getConsumerGuidance(turn.observations[0], turn.observations.slice(1).join(". ") || undefined, { makeSlug: lockedMake?.slug }, undefined, turn.observations)
              : turn.guidance;
            return <div className={styles.turn} key={turn.id} ref={index === visibleTurns.length - 1 ? latest : undefined}>
              <p className={styles.message}>{turn.message}</p>
              {turn.lookingUp ? <p role="status">Looking up the diagnostic code…</p> : <MechanicAssessment guidance={guidance}>
                {turn.reasoning === "PENDING" && <p role="status">Reviewing the symptoms…</p>}
                {turn.reasoning === "FALLBACK" && <p role="status">AI reasoning is temporarily unavailable. The guidance above is available now.</p>}
                {index === visibleTurns.length - 1 && guidance.showParts && (fullHeight
                  ? <div className={styles.partsAction}><strong>Parts catalog</strong><MechanicPartsLink vehicle={vehicle} /></div>
                  : <MechanicPartsLink vehicle={vehicle} makeSlug={lockedMake?.slug} />)}
              </MechanicAssessment>}
            </div>;
          })}
        </div>
      </> : <div className={styles.empty}>
        <h2>What’s happening with your car?</h2>
        {canResume && <button type="button" className={styles.secondary} onClick={() => {
          setTurns(saved.turns);
          setRestored(saved.restored);
          setSaved(undefined);
          input.current?.focus();
        }}>Resume last investigation</button>}
        {visibleCheckpoint && <div className={styles.checkpointActions}>
          {visibleCheckpoint.vehicleScope === checkpointScope
            ? <button type="button" className={styles.secondary} onClick={resumeCheckpoint}>Resume saved investigation</button>
            : <p>Select the original vehicle to resume the saved investigation.</p>}
          <button type="button" className={styles.secondary} onClick={() => {
            try { removeInvestigationCheckpoint(window.sessionStorage); } catch { /* Optional browser storage. */ }
            setCheckpoint(undefined);
            setCheckpointStatus("Saved investigation removed.");
          }}>Remove saved investigation</button>
        </div>}
      </div>}
      {checkpointStatus && <p role="status">{checkpointStatus}</p>}
      </div>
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
            disabled={false} vinAccess="PUBLIC" presentation="modal" includeFactoryConfiguration={Boolean(reasoningEnabled && viewer)}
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
