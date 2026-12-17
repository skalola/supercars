"use client";
import { useEffect, useRef, useState } from "react";
import examples from "@/examples/parts-pilot/fitment-preview.json";
import { openSampleWorkspace } from "@/app/developers/demo-workspace";
import { AgentReply } from "@/components/agent-experience/AgentReply";
import { Choices } from "./Choices";
import { DocumentPlayground } from "./DocumentPlayground";

type Workspace = NonNullable<Awaited<ReturnType<typeof openSampleWorkspace>>>;
type Answer = {
  summary?: string;
  productReference?: string;
  executionState?: string;
  decisionState?: string;
  runId?: string;
  error?: string;
  questions?: string[];
  evidenceReferences?: string[];
  solution?: { requirements?: { candidates?: { fitment?: { evidence?: string[] } }[] }[] };
};
export function EmbeddedPlayground({ sample }: { sample?: string }) {
  const [mode, changeMode] = useState(0),
    [scenario, select] = useState(1),
    [message, setMessage] = useState(examples[1].message),
    [vin, setVin] = useState("");
  const [reply, setReply] = useState<Answer | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null),
    scope = useRef<Workspace | null>(null),
    pending = useRef<{ body: string; key: string } | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  function clear() {
    setReply(null);
    setError("");
  }
  function cancel() {
    controller.current?.abort();
    controller.current = null;
    setBusy(false);
    setError(
      "Stopped waiting. A submitted inquiry may finish in your workspace. Retry the same input to recover it.",
    );
  }
  async function run() {
    if (controller.current) return;
    clear();
    if (mode === 1) {
      setReply(examples[scenario].response as Answer);
      return;
    }
    const active = new AbortController();
    controller.current = active;
    setBusy(true);
    try {
      const workspace = scope.current ?? (await openSampleWorkspace());
      if (active.signal.aborted) return;
      if (!workspace) throw Error("Sign in to run a live parts inquiry in your sample workspace.");
      scope.current = workspace;
      const body = JSON.stringify({
        message: message.trim(),
        datasetRevisionId: workspace.datasetRevisionId,
        ...(vin ? { vehicle: { mode: "VIN", vin: vin.trim().toUpperCase() } } : {}),
      });
      if (pending.current?.body !== body) pending.current = { body, key: crypto.randomUUID() };
      const response = await fetch(
        "/api/account/enterprise-parts-enquiries?" +
          new URLSearchParams({ organizationId: workspace.organizationId }),
        {
          method: "POST",
          signal: active.signal,
          headers: { "Content-Type": "application/json", "Idempotency-Key": pending.current.key },
          body,
        },
      );
      const data: Answer = await response.json();
      if (active.signal.aborted) return;
      if (
        !response.ok ||
        ["FAILED", "CANCELLED", "RUNNING", "CANCEL_REQUESTED"].includes(data.executionState ?? "")
      )
        throw Error(
          [
            data.error || data.executionState || "Inquiry unavailable",
            response.headers.get("retry-after") &&
              "Retry after " + response.headers.get("retry-after") + " seconds.",
          ]
            .filter(Boolean)
            .join(" · "),
        );
      setReply(data);
    } catch (e) {
      if (!active.signal.aborted)
        setError(e instanceof Error ? e.message : "Request unavailable. Retry when the connection returns.");
    } finally {
      if (controller.current === active) {
        controller.current = null;
        setBusy(false);
      }
    }
  }
  const evidence = [
    ...new Set([
      ...(reply?.evidenceReferences ?? []),
      ...(reply?.solution?.requirements ?? []).flatMap((r) =>
        (r.candidates ?? []).flatMap((c) => c.fitment?.evidence ?? []),
      ),
    ]),
  ];
  return (
    <div className="embedded-play">
      <fieldset disabled={busy}>
        <Choices
          name="Playground mode"
          value={mode}
          change={(i) => {
            changeMode(i);
            setMessage(examples[scenario].message);
            clear();
          }}
          labels={["Document sample", "Guided example", "Live inquiry"]}
        />
      </fieldset>
      {mode === 0 ? <DocumentPlayground sample={sample} /> : <div className="play-columns">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run();
          }}
        >
          <fieldset disabled={busy}>
            <label>
              Sample scenario
              <select
                value={scenario}
                onChange={(e) => {
                  const i = Number(e.target.value);
                  select(i);
                  setMessage(examples[i].message);
                  clear();
                }}
              >
                {examples.map((e, i) => (
                  <option key={e.id} value={i}>
                    {e.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Inquiry
              <textarea
                required
                maxLength={1000}
                value={message}
                readOnly={mode !== 2}
                onChange={(e) => {
                  setMessage(e.target.value);
                  clear();
                }}
              />
            </label>
            {mode === 2 && (
              <label>
                Vehicle VIN (optional)
                <input
                  value={vin}
                  minLength={17}
                  maxLength={17}
                  pattern="[A-HJ-NPR-Za-hj-npr-z0-9]{17}"
                  onChange={(e) => {
                    setVin(e.target.value);
                    clear();
                  }}
                />
              </label>
            )}
          </fieldset>
          <div className="trace-controls">
            <button className="run-button" type="submit" disabled={busy || !message.trim()}>
              {busy
                ? "Running…"
                : error
                  ? "Retry inquiry"
                  : mode === 2
                    ? "Run live inquiry"
                    : "Show recorded result"}
            </button>
            {busy && (
              <button type="button" onClick={cancel}>
                Cancel
              </button>
            )}
          </div>
          <p className="source-note">
            {mode === 2
              ? "Uses your signed-in sample workspace and its existing limits. Each new request may consume allowance."
              : "Recorded responses use synthetic application records."}
          </p>
        </form>
        <div className="play-output" aria-live="polite">
          <small>{mode === 2 ? "Live account API" : "Recorded result"}</small>
          {busy ? (
            <p role="status">Waiting for the sample workspace and inquiry response…</p>
          ) : error ? (
            <>
              <p role="alert">{error}</p>
              <a href="/developers/assistant">Open the retailer workspace →</a>
            </>
          ) : reply ? (
            <>
              <AgentReply reply={{
                text: reply.summary || reply.decisionState || reply.executionState || "Inquiry complete",
                cards: reply.productReference ? [{ title: reply.productReference }] : [],
              }} />
              {reply.questions?.map((q) => (
                <p key={q}>{q}</p>
              ))}
              <details>
                <summary>Evidence references</summary>
                {evidence.join(" · ") || "No source references returned."}
              </details>
              <details>
                <summary>Response JSON</summary>
                <pre>{JSON.stringify(reply, null, 2)}</pre>
              </details>
            </>
          ) : (
            <p>Choose a scenario and run it to inspect the result.</p>
          )}
        </div>
      </div>}
    </div>
  );
}
