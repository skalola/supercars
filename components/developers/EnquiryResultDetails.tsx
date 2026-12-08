import { useState } from "react";
import type { PartsSolution } from "@/modules/demand-recovery/domain/parts-solution";
import type { PartsAssistantTask } from "@/modules/demand-recovery/domain/enquiry-contract";
import type { createAdviserReply } from "@/modules/demand-recovery/domain/adviser-reply";
import { fresh } from "@/modules/demand-recovery/domain/recovery-case-planner";

export type Result = {
  solution?: PartsSolution;
  runId: string;
  conversationId: string;
  executionState: string;
  task?: PartsAssistantTask | null;
  decisionState: string | null;
  summary: string | null;
  component: string | null;
  productReference: string | null;
  questions: string[];
  reasons: string[];
  evidenceReferences: string[];
  qualification?: {
    requestedQuantity: number | null;
    configuration?: string | null;
    position?: string | null;
    stock: { availableQuantity?: number; unitsPerPackage?: number; checkedAt?: string; unitPriceMinor?: number; currency?: string; deliveryDays?: number } | null;
    applications: { productReference: string; productType?: string; requiredConfiguration?: string; evidenceReference: string }[];
    proposedAction?: { quantity: number; suppliedUnits: number; approval: "REQUIRED" } | null;
    fitmentSupported?: boolean;
  } | null;
};
export function formatRecordedPrice(amount: number, currency?: string) {
  if (currency && /^[A-Z]{3}$/i.test(currency)) {
    const formatter = new Intl.NumberFormat(undefined, { style: "currency", currency, currencyDisplay: "code" });
    return formatter.format(amount / 10 ** (formatter.resolvedOptions().maximumFractionDigits ?? 2));
  }
  return `${amount} minor units (currency unspecified)`;
}

export function StockSummary({ stock }: { stock?: NonNullable<Result["qualification"]>["stock"] }) {
  if (typeof stock?.availableQuantity !== "number") return <p className="assistant-stock"><strong>Stock:</strong> no count recorded</p>;
  const checked = stock.checkedAt ? new Date(stock.checkedAt) : null;
  const checkedLabel = checked && Number.isFinite(checked.getTime()) ? checked.toLocaleDateString() : null;
  return <p className="assistant-stock">
    <strong>Stock:</strong> {stock.availableQuantity} {stock.availableQuantity === 1 ? "package" : "packages"} recorded
    {typeof stock.unitsPerPackage === "number" && ` · ${stock.unitsPerPackage} ${stock.unitsPerPackage === 1 ? "unit" : "units"} per package`}
    {typeof stock.unitPriceMinor === "number" && ` · ${formatRecordedPrice(stock.unitPriceMinor, stock.currency)} per package`}
    {checkedLabel && ` · Checked ${checkedLabel}`}
    {!fresh(stock.checkedAt, new Date()) && <span className="assistant-stock-stale"> · Refresh needed</span>}
  </p>;
}

export function ClarificationChoices({ result, onChoose }: { result: Result; onChoose: (choice: string) => void }) {
  const applications = result.qualification?.applications ?? [];
  const candidates = [...new Map(applications.map((row) => [row.productReference, row])).values()];
  const conditions = [...new Set(applications.flatMap((row) => row.requiredConfiguration ? [row.requiredConfiguration] : []))];
  if (result.questions.includes("Do you need price and stock, or vehicle compatibility?")) {
    return <div className="assistant-quick-replies">
      <button className="assistant-secondary" type="button" onClick={() => onChoose("Price and stock")}>Price and stock</button>
      <button className="assistant-secondary" type="button" onClick={() => onChoose("Vehicle compatibility")}>Vehicle compatibility</button>
    </div>;
  }
  if (result.questions.includes("Which listed product should we check?") && candidates.length > 0) {
    const option = ({ productReference, requiredConfiguration }: typeof candidates[number]) => <button className="assistant-secondary" key={productReference} type="button" onClick={() => onChoose(productReference)}>
      {productReference}{requiredConfiguration ? ` · ${requiredConfiguration}` : ""}
    </button>;
    return <div className="assistant-quick-replies">
      {candidates.slice(0, 4).map(option)}
      {candidates.length > 4 && <details><summary>More products</summary>{candidates.slice(4).map(option)}</details>}
    </div>;
  }
  if (conditions.length && result.questions.some((question) => /configuration/i.test(question))) {
    return <div role="group" aria-label="Confirm vehicle configuration" className="assistant-quick-replies">
      {conditions.slice(0, 5).map((condition) => <button className="assistant-secondary" key={condition} type="button" onClick={() => onChoose(condition)}>{condition}</button>)}
      <button className="assistant-secondary" type="button" onClick={() => onChoose("Not sure")}>Not sure</button>
    </div>;
  }
  return null;
}

export function ReplyDraft({ draft }: { draft: ReturnType<typeof createAdviserReply> }) {
  const [text, setText] = useState(draft.text);
  const [notice, setNotice] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setNotice("Copied.");
    } catch { setNotice("Select and copy the draft from the text field."); }
  }
  return <section className="assistant-reply-draft">
    <label>Customer reply draft<textarea value={text} onChange={(event) => setText(event.target.value)} rows={4} /></label>
    <button className="assistant-secondary" type="button" disabled={!text.trim()} onClick={() => void copy()}>{draft.action}</button>
    <span role="status">{notice}</span>
  </section>;
}
