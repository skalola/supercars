"use client";

import { useState, type FormEvent } from "react";
import { useNavigationSession } from "@/components/site/use-navigation-session";
import { AssistantVehicleSelector, type AssistantVehicle, type AssistantMakeOption } from "@/components/vehicles/AssistantVehicleSelector";
import { CONSUMER_GUIDANCE_LIMIT, getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { GarageVehiclePicker } from "./GarageVehiclePicker";
import { MechanicAssessment } from "./MechanicAssessment";
import { MechanicPartsLink } from "./MechanicPartsLink";
import styles from "./mechanic-assistant.module.css";

export function MechanicConversation({ initialVehicle, lockedMake }: { initialVehicle: AssistantVehicle | null; lockedMake?: AssistantMakeOption }) {
  const session = useNavigationSession();
  const [selection, setSelection] = useState<{ vehicle: AssistantVehicle | null; ownerId: string | null }>({ vehicle: initialVehicle, ownerId: null });
  const vehicle = selection.ownerId && selection.ownerId !== session?.userId ? null : selection.vehicle;
  const [draft, setDraft] = useState("");
  const [symptom, setSymptom] = useState("");
  const [followUp, setFollowUp] = useState("");
  const guidance = symptom ? getConsumerGuidance(symptom, followUp) : null;
  const canContinue = !guidance || Boolean(guidance.question);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || !canContinue || message.length > CONSUMER_GUIDANCE_LIMIT) return;
    if (symptom) setFollowUp(message);
    else setSymptom(message);
    setDraft("");
  }

  function reset() {
    setDraft("");
    setSymptom("");
    setFollowUp("");
  }

  return (
    <div className={styles.workspace}>
      <div className={styles.controls}>
        <AssistantVehicleSelector vehicle={vehicle} lockedMake={lockedMake} onChange={(next) => setSelection({ vehicle: next, ownerId: next && vehicle ? selection.ownerId : null })} disabled={false} vinAccess="PUBLIC" />
        <GarageVehiclePicker makeSlug={lockedMake?.slug} onChoose={(next, ownerId) => setSelection({ vehicle: next, ownerId })} />
      </div>
      {guidance && <div className={styles.thread} role="log" aria-label="Conversation">
        <p className={styles.message}>{symptom}</p>
        {followUp && <p className={styles.message}>{followUp}</p>}
        <MechanicAssessment guidance={guidance} />
      </div>}
      {canContinue && <form className={styles.composer} onSubmit={submit}>
        <label htmlFor="mechanic-symptom">{guidance?.question ? "Your observations" : "What’s happening with your car?"}</label>
        <textarea
          id="mechanic-symptom"
          value={draft}
          maxLength={CONSUMER_GUIDANCE_LIMIT}
          rows={3}
          required
          onChange={({ target }) => setDraft(target.value)}
          placeholder={guidance?.question ? "Add what you noticed" : "For example, it clicks once when I try to start it."}
        />
        <button type="submit" className={styles.primary} disabled={!draft.trim()}>{symptom ? "Continue" : "Get guidance"}</button>
      </form>}
      <div className={styles.actions}>
        {guidance?.urgency !== "IMMEDIATE" && <MechanicPartsLink vehicle={vehicle} makeSlug={lockedMake?.slug} />}
        {guidance && <button type="button" className={styles.secondary} onClick={reset}>Start a new question</button>}
      </div>
    </div>
  );
}
