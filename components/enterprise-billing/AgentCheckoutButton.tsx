"use client";

import { loadStripe } from "@stripe/stripe-js/pure";
import type { StripeEmbeddedCheckout } from "@stripe/stripe-js";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { openAgentCheckout, type EmbeddedAgentCheckout } from "@/app/developers/billing/actions";
import type { AgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import styles from "./PartsBilling.module.css";

type CheckoutResult = Awaited<ReturnType<typeof openAgentCheckout>>;

export function AgentCheckoutSelection({ children, resumePlan }: {
  children: ReactNode;
  resumePlan?: AgentPilotPlan["id"];
}) {
  const [result, setResult] = useState<CheckoutResult | null>(null);
  const ref = useRef<HTMLFormElement>(null);
  const submitted = useRef(false);
  useEffect(() => {
    if (resumePlan && !submitted.current && ref.current) {
      submitted.current = true;
      ref.current.requestSubmit();
    }
  }, [resumePlan]);

  return <>
    <form ref={ref} action={async (form) => setResult(await openAgentCheckout(form))}>
      {resumePlan && <>
        <input type="hidden" name="plan" value={resumePlan} />
        <input type="hidden" name="resume" value="yes" />
      </>}
      {children}
    </form>
    {result && <AgentCheckoutDialog result={result} onClose={() => setResult(null)} />}
  </>;
}

export function AgentCheckoutButton({ plan, className, cta, resume = false, subscribe = false, label }: {
  plan: Pick<AgentPilotPlan, "id" | "name">;
  className: string;
  cta: string;
  resume?: boolean;
  subscribe?: boolean;
  label?: string;
}) {
  const { pending, data } = useFormStatus();
  return <button className={className} type="submit" name={resume ? undefined : "plan"} value={plan.id}
    disabled={pending} aria-haspopup="dialog" data-cta={cta}>
    {pending && data?.get("plan") === plan.id ? "Opening Stripe…" : resume ? "Continue to checkout" : label ?? `${subscribe ? "Subscribe to" : "Choose"} ${plan.name}`}
  </button>;
}

function AgentCheckoutDialog({ result, onClose }: {
  result: CheckoutResult;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const heading = useId();
  const checkout = "checkout" in result ? result.checkout : null;

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) {
      element.showModal();
      close.current?.focus();
    }
  }, []);

  return <dialog ref={dialog} className={styles.checkoutDialog} data-error={!checkout || undefined} aria-labelledby={heading} onClose={onClose}>
    <header>
      <h2 id={heading}>{checkout ? `Subscribe to ${checkout.planName}` : "Checkout unavailable"}</h2>
      <button ref={close} type="button" className={styles.checkoutClose} onClick={() => dialog.current?.close()}>Close</button>
    </header>
    {checkout ? <StripeCheckout checkout={checkout} /> : "error" in result && <p role="alert" className={styles.checkoutMessage}>{result.error}</p>}
  </dialog>;
}

function StripeCheckout({ checkout }: { checkout: EmbeddedAgentCheckout }) {
  const mount = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");

  useEffect(() => {
    const element = mount.current;
    if (!element) return;
    let disposed = false;
    let instance: StripeEmbeddedCheckout | undefined;

    async function initialize(target: HTMLDivElement) {
      const stripe = await loadStripe(checkout.publishableKey);
      if (disposed) return;
      if (!stripe) throw new Error("Stripe did not load.");
      const embedded = await stripe.createEmbeddedCheckoutPage({
        fetchClientSecret: async () => checkout.clientSecret,
        onComplete: () => {
          if (!disposed) window.location.assign(checkout.returnUrl);
        },
      });
      if (disposed) {
        embedded.destroy();
        return;
      }
      instance = embedded;
      instance.mount(target);
      setStatus("ready");
    }

    void initialize(element).catch(() => {
      if (!disposed) setStatus("unavailable");
    });
    return () => {
      disposed = true;
      instance?.destroy();
    };
  }, [checkout]);

  return <div aria-busy={status === "loading"}>
    {status === "loading" && <p role="status" className={styles.checkoutMessage}>Loading secure checkout…</p>}
    {status === "unavailable" && <p role="alert" className={styles.checkoutMessage}>Stripe couldn’t load. Close checkout and choose your plan again to retry.</p>}
    <div ref={mount} className={styles.checkoutMount} />
  </div>;
}
