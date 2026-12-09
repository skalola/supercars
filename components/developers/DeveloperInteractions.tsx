"use client";

import { track } from "@vercel/analytics";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { contactEmail, useCases } from "@/app/developers/homepage-config";
import { sendPilotRequest } from "@/app/developers/homepage-actions";

export function DeveloperInteractions({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [useCase, setUseCase] = useState("");
  const [result, setResult] = useState<Awaited<ReturnType<typeof sendPilotRequest>> | null>(null);
  const [pending, setPending] = useState(false);
  const successHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (result?.ok) successHeading.current?.focus();
  }, [result]);

  function handleClick(event: React.MouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element)) return;
    const control = event.target.closest<HTMLElement>("a, button, summary");
    if (!control || !scope.current?.contains(control)) return;
    const action = control.dataset.cta;
    if (action) track("developer_homepage_cta", { action });
    if (!control.hasAttribute("data-pilot") || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    opener.current = control;
    setUseCase(control.dataset.pilot ?? "");
    setResult(null);
    dialog.current?.showModal();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    track("developer_pilot_submit", { use_case: useCase });
    setPending(true);
    setResult(null);
    try {
      const feedback = await sendPilotRequest(values);
      track("developer_pilot_result", { status: feedback.ok ? "sent" : "failed", use_case: useCase });
      setResult(feedback);
      if (feedback.ok) form.reset();
    } catch {
      track("developer_pilot_result", { status: "failed", use_case: useCase });
      setResult({ ok: false, message: `We couldn’t send your request. Please try again or contact ${contactEmail}.` });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="developer-shell" ref={scope} onClick={handleClick}>
      {children}
      <dialog ref={dialog} className="home-dialog" aria-labelledby="pilot-form-title" onCancel={(event) => { if (pending) event.preventDefault(); }} onClose={() => opener.current?.focus()}>
        <div className="home-dialog-inner">
          <button type="button" className="home-close" aria-label="Close pilot request" disabled={pending} onClick={() => dialog.current?.close()}>×</button>
          <h2 id="pilot-form-title">Request a pilot</h2>
          {result?.ok ? (
            <div role="status">
              <h3 ref={successHeading} tabIndex={-1}>Request received</h3>
              <p>Our team will follow up to scope the workflow and confirm the next steps.</p>
            </div>
          ) : (
            <form onSubmit={submit}>
              <p>Tell us which workflow you want to test.</p>
              <div className="home-form-grid">
                <label>Name<input name="name" autoComplete="name" required maxLength={100} /></label>
                <label>Work email<input name="email" autoComplete="email" type="email" required maxLength={254} /></label>
                <label>Company<input name="company" autoComplete="organization" required maxLength={150} /></label>
                <label>Role<input name="role" autoComplete="organization-title" required maxLength={100} /></label>
                <label>Use case
                  <select name="useCase" required value={useCase} onChange={(event) => setUseCase(event.target.value)}>
                    <option value="">Select a workflow</option>
                    {useCases.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                    <option value="api">API integration</option>
                  </select>
                </label>
                <label>Monthly VIN volume
                  <select name="vinVolume" required defaultValue="">
                    <option value="">Select a range</option>
                    {["Under 1,000", "1,000–9,999", "10,000–99,999", "100,000+", "Still estimating"].map((volume) => <option key={volume}>{volume}</option>)}
                  </select>
                </label>
              </div>
              <div hidden><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
              {result && !result.ok && <p role="alert">{result.message}</p>}
              <button type="submit" disabled={pending} className="home-button home-primary" data-cta="pilot_submit">{pending ? "Sending…" : "Send pilot request"}</button>
            </form>
          )}
        </div>
      </dialog>
    </div>
  );
}
