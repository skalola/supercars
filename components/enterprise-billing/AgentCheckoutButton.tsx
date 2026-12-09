"use client";

import { useActionState, useEffect, useRef } from "react";
import { openAgentCheckout } from "@/app/developers/billing/actions";
import type { AgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import styles from "./PartsBilling.module.css";

export function AgentCheckoutButton({ plan, className, cta, resume = false }: {
  plan: Pick<AgentPilotPlan, "id" | "name">;
  className: string;
  cta: string;
  resume?: boolean;
}) {
  const [state, action, pending] = useActionState(openAgentCheckout, null);
  const ref = useRef<HTMLFormElement>(null);
  const submitted = useRef(false);
  useEffect(() => {
    if (resume && !submitted.current && ref.current) {
      submitted.current = true;
      ref.current.requestSubmit();
    }
  }, [resume]);

  return <form ref={ref} action={action} className={styles.agentCheckout}>
    <input type="hidden" name="plan" value={plan.id} />
    {resume && <input type="hidden" name="resume" value="yes" />}
    <button className={className} type="submit" disabled={pending} data-cta={cta}>
      {pending ? "Opening Stripe…" : resume ? "Continue to Stripe" : `Choose ${plan.name}`}
    </button>
    {state?.error && <p role="alert" className={styles.notice}>{state.error}</p>}
  </form>;
}
