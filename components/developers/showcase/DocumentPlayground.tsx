"use client";

import { useRef, useState } from "react";
import { analyzeSampleDocument, documentWorkflows, type DocumentFinding } from "./document-inquiry";

export function DocumentPlayground({ sample }: { sample?: string }) {
  const [index, setIndex] = useState(() => Math.max(0, documentWorkflows.findIndex(({ id }) => id === sample)));
  const [document, setDocument] = useState<{ name: string; text: string; extension: string } | null>(null);
  const [findings, setFindings] = useState<DocumentFinding[] | null>(null);
  const [cart, setCart] = useState<string[]>([]);
  const [error, setError] = useState("");
  const version = useRef(0);
  const workflow = documentWorkflows[index];

  function reset() {
    version.current += 1;
    setDocument(null);
    setFindings(null);
    setCart([]);
    setError("");
  }

  async function attach(files: FileList) {
    reset();
    const request = version.current;
    const file = files[0];
    const extension = file?.name.split(".").at(-1)?.toLowerCase();
    if (files.length !== 1 || (extension !== "csv" && extension !== "txt") || file.size > 32_768) {
      setError("Choose one .csv or .txt file up to 32 KB.");
      return;
    }
    try {
      const text = await file.text();
      if (request === version.current) setDocument({ name: file.name, text, extension });
    } catch {
      if (request === version.current) setError("Unable to read this file.");
    }
  }

  function analyze() {
    if (!document) return;
    setError("");
    setCart([]);
    try {
      setFindings(analyzeSampleDocument(workflow.id, document.text, document.extension));
    } catch (reason) {
      setFindings(null);
      setError(reason instanceof Error ? reason.message : "Unable to read this document.");
    }
  }

  return (
    <div className="play-columns document-play">
      <form onSubmit={(event) => { event.preventDefault(); analyze(); }}>
        <label>
          Workflow
          <select value={index} onChange={(event) => { reset(); setIndex(Number(event.target.value)); }}>
            {documentWorkflows.map(({ label, id }, step) => <option key={id} value={step}>{label}</option>)}
          </select>
        </label>
        <p>{workflow.question}</p>
        <div className="document-drop"
          onDragOver={(event) => { if (event.dataTransfer.types.includes("Files")) event.preventDefault(); }}
          onDrop={(event) => { event.preventDefault(); if (event.dataTransfer.files.length) void attach(event.dataTransfer.files); }}
        >
          <label>
            Drop a document or choose a file (.csv or .txt)
            <input type="file" accept=".csv,.txt,text/plain,text/csv" onChange={(event) => {
              if (event.target.files?.length) void attach(event.target.files);
              event.target.value = "";
            }} />
          </label>
          {document && <p role="status">{document.name}</p>}
        </div>
        <div className="trace-controls">
          <button type="button" data-cta="document_load_sample" onClick={() => {
            reset();
            setDocument({ name: `${workflow.id}-sample.csv`, text: workflow.sample, extension: "csv" });
          }}>Load sample document</button>
          <button className="run-button" type="submit" data-cta="document_analyze" disabled={!document}>Analyze document</button>
        </div>
        <details open>
          <summary>Document fields</summary>
          <p>Use the CSV headers below or one field: value per line in a TXT file. Separate TXT records with a blank line.</p>
          <code>{workflow.sample.split("\n")[0]}</code>
        </details>
        <p className="source-note">Files stay in your browser. The sample uses supplied intervals or the demo catalog.</p>
        {error && <p role="alert">{error}</p>}
      </form>
      <div className="play-output" aria-live="polite">
        <small>Document analysis</small>
        {findings ? (
          <ul className="document-findings">
            {findings.map(({ item, status, detail, cartPart }, row) => (
              <li key={row}>
                <strong>{item} · {status}</strong>
                <p>{detail}</p>
                {cartPart && <button type="button" className="run-button" data-cta="document_draft_cart" onClick={() =>
                  setCart(current => current.includes(cartPart) ? current.filter(part => part !== cartPart) : [...current, cartPart])
                }>{cart.includes(cartPart) ? "Remove from draft cart" : "Add to draft cart"}</button>}
              </li>
            ))}
          </ul>
        ) : <p>Load a sample or add a document to see the findings.</p>}
        {cart.length > 0 && <p role="status">Draft cart · {cart.join(", ")}</p>}
      </div>
    </div>
  );
}
