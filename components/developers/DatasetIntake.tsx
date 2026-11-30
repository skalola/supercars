"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { datasetCsvFields, mapDatasetCsv, readDatasetCsv, suggestDatasetCsvMapping, type DatasetCsv, type DatasetCsvKind } from "@/modules/demand-recovery/domain/dataset-csv";
import { validateDatasetImport } from "@/modules/demand-recovery/domain/dataset-import";
import { PARTNER_IMPORT_MAX_BYTES, PARTNER_IMPORT_VERSION, type PartnerImportIssue } from "@/modules/demand-recovery/domain/partner-import";
import { fresh } from "@/modules/demand-recovery/domain/recovery-case-planner";

type CsvFile = DatasetCsv & { mapping: Record<string, string>; bytes: number };
const kinds = ["APPLICATION", "INVENTORY"] as const;
const fieldNames: Record<string, string> = { externalId: "Source row ID", productReference: "Part number / SKU", unitsPerPackage: "Pack quantity", availableQuantity: "Stock count (packages)", checkedAt: "Stock updated", unitPriceMinor: "Package price (minor units)", currency: "Currency", evidenceReference: "Fitment source", requiredConfiguration: "Required configuration" };
type Preview = Extract<ReturnType<typeof validateDatasetImport>, { valid: true }>;

export function DatasetIntake({ organizationId }: { organizationId: string }) {
  const router = useRouter();
  const [format, setFormat] = useState("CSV");
  const [files, setFiles] = useState<Partial<Record<DatasetCsvKind, CsvFile>>>({});
  const [json, setJson] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [issues, setIssues] = useState<PartnerImportIssue[]>([]);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function clearPreview() {
    setPreview(null);
    setIssues([]);
    setError("");
    setSaved(null);
  }

  async function read(file: File | undefined, kind?: DatasetCsvKind) {
    clearPreview();
    if (kind) setFiles((current) => ({ ...current, [kind]: undefined }));
    else setJson("");
    if (!file) return;
    const otherBytes = kind ? kinds.reduce((bytes, key) => bytes + (key === kind ? 0 : files[key]?.bytes ?? 0), 0) : 0;
    if (file.size + otherBytes > PARTNER_IMPORT_MAX_BYTES) { setError("The selected files exceed the combined import byte limit."); return; }
    setBusy(true);
    try {
      const content = await file.text();
      if (kind) {
        const csv = readDatasetCsv(content);
        const mapping = suggestDatasetCsvMapping(csv, kind);
        setFiles((current) => ({ ...current, [kind]: { ...csv, mapping, bytes: file.size } }));
      } else setJson(content);
    } catch (error) {
      setError(error instanceof Error ? error.message : "The file could not be read.");
    } finally { setBusy(false); }
  }

  function validate() {
    clearPreview();
    try {
      const source = format === "JSON" ? JSON.parse(json) : {
        version: PARTNER_IMPORT_VERSION,
        records: kinds.flatMap((kind) => {
          const file = files[kind];
          return file ? mapDatasetCsv(file, kind, file.mapping) : [];
        }),
      };
      const result = validateDatasetImport(source);
      if (result.valid) setPreview(result);
      else setIssues(result.issues);
    } catch (error) {
      setError(error instanceof Error ? error.message : "The dataset could not be validated.");
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!preview || busy || saved) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/account/enterprise-enquiry-datasets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId, name: fields.get("name"), sourceReference: fields.get("source"), source: preview.source }),
      });
      if (!response.ok) {
        const body = await response.json();
        if (Array.isArray(body.issues)) setIssues(body.issues);
        setError("The server could not save this revision. Check the data and try again.");
        return;
      }
      const revision = await response.json();
      if (typeof revision.id !== "string") throw new Error("Revision ID unavailable.");
      setSaved(revision.id);
      router.refresh();
    } catch { setError("Could not confirm the save."); }
    finally { setBusy(false); }
  }

  return <section className="developer-panel developer-data-intake">
    <h3>Import a dataset</h3>
    <label>File format<select value={format} disabled={busy} onChange={(event) => { clearPreview(); setFormat(event.target.value); }}><option>CSV</option><option>JSON</option></select></label>
    {format === "CSV" ? kinds.map((kind) => {
      const file = files[kind];
      const fields = datasetCsvFields[kind];
      const label = kind === "APPLICATION" ? "Catalog and fitment" : "Stock and availability";
      return <fieldset key={kind}>
        <legend>{label} CSV</legend>
        <a href={`/samples/parts-${kind.toLowerCase()}.csv`} download>Download sample {label.toLowerCase()} CSV</a>
        <label>{label} file<input type="file" accept=".csv,text/csv" disabled={busy} onChange={(event) => void read(event.target.files?.[0], kind)} /></label>
        {file && <div className="developer-card-grid">
          {[...fields.required, ...fields.optional].map((field) => <label key={field}>{fieldNames[field] ?? field}<select value={file.mapping[field]} disabled={busy} onChange={(event) => {
            clearPreview();
            setFiles((current) => ({ ...current, [kind]: { ...file, mapping: { ...file.mapping, [field]: event.target.value } } }));
          }}><option value=""> {fields.required.some((required) => required === field) ? "Select column" : "Skip field"} </option>{file.headers.map((header) => <option key={header}>{header}</option>)}</select></label>)}
        </div>}
      </fieldset>;
    }) : <label>Dataset JSON file<input type="file" accept=".json,application/json" disabled={busy} onChange={(event) => void read(event.target.files?.[0])} /></label>}
    <button type="button" onClick={validate} disabled={busy || (format === "CSV" ? !kinds.some((kind) => files[kind]) : !json)}>Preview dataset</button>
    {error && <p role="alert">{error}</p>}
    {issues.length > 0 && <ul aria-label="Validation issues">{issues.map((issue, index) => <li key={index}>{issue.index === null ? "" : `Record ${issue.index + 1}: `}{issue.message}</li>)}</ul>}
    {preview && <form onSubmit={save}>
      <p role="status">{preview.source.records.length} validated records. Review the preview before saving.</p>
      <ul className="developer-muted">
        <li>{preview.source.records.some((row) => row.kind === "APPLICATION") ? "Fitment checks available for supplied applications." : "No fitment records supplied."}</li>
        <li>{preview.source.records.some((row) => row.kind === "INVENTORY" && fresh(row.checkedAt, new Date())) ? "Current stock records available for listed SKUs." : "No current stock reports supplied."}</li>
        <li>{preview.source.records.some((row) => row.kind === "INVENTORY" && typeof row.unitPriceMinor === "number" && typeof row.currency === "string") ? "Pricing present for some or all stock records." : "No package pricing supplied."}</li>
      </ul>
      <details><summary>Preview mapped records</summary><pre>{JSON.stringify(preview.source.records, null, 2)}</pre></details>
      <label>Revision name<input name="name" maxLength={120} required disabled={Boolean(saved) || busy} /></label>
      <label>Source reference<input name="source" maxLength={160} required disabled={Boolean(saved) || busy} /></label>
      <button disabled={Boolean(saved) || busy} type="submit">{busy ? "Saving…" : "Save revision"}</button>
    </form>}
    {saved && <p role="status">Revision saved. <Link href={`/developers/assistant?${new URLSearchParams({ organizationId, datasetRevisionId: saved })}`}>Open Assistant</Link></p>}
  </section>;
}
