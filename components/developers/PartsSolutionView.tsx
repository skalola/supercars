"use client";

import type { PartsSolution } from "@/modules/demand-recovery/domain/parts-solution";

export const fitmentLabels = {
  SUPPORTED: "Supported", CONDITIONAL: "Conditions to confirm", INCOMPATIBLE: "Explicitly incompatible",
  CONFLICTING: "Conflicting evidence", UNKNOWN: "Insufficient coverage",
};

function price(amount: number, currency: string) {
  const formatter = new Intl.NumberFormat(undefined, { style: "currency", currency });
  return formatter.format(amount / 10 ** (formatter.resolvedOptions().maximumFractionDigits ?? 2));
}

export function PartsSolutionView({ solution, onReply }: { solution: PartsSolution; onReply?: (message: string) => void }) {
  return <div className="assistant-parts-solution">
    {solution.requirements.map((requirement) => <section key={requirement.component}>
      <h3>{requirement.component} {requirement.requiredUnits ? <small>· {requirement.requiredUnits} units</small> : null}</h3>
      {requirement.excluded ? <p>Excluded from this basket.</p> : <>
        {requirement.relationship === "OPTIONAL" && <p>Optional companion part</p>}
        {!requirement.candidates.length && <p>No application evidence in the selected catalog.</p>}
        <ul className="assistant-result-products">{requirement.candidates.map((candidate) => <li key={candidate.reference}>
          <div><strong>{candidate.name ?? candidate.reference}</strong> {candidate.name && <span>· {candidate.reference}</span>} {candidate.brand && <span>· {candidate.brand}</span>} {candidate.productType && <span>· {candidate.productType}</span>}
            <p>{fitmentLabels[candidate.fitment.status]}{candidate.fitment.conditions.length ? ` · ${candidate.fitment.conditions.join(", ")}` : ""}</p>
            {candidate.commerce.availability === "RECORDED" ? <p>
              {candidate.commerce.packagesAvailable} packages recorded
              {candidate.commerce.unitsPerPackage && ` · ${candidate.commerce.unitsPerPackage} units/package`}
              {candidate.commerce.packagePriceMinor !== null && candidate.commerce.currency && ` · ${price(candidate.commerce.packagePriceMinor, candidate.commerce.currency)} per package`}
            </p> : <p>{candidate.commerce.availability === "STALE" ? "Stock record is stale" : candidate.commerce.availability === "INSUFFICIENT"
              ? "Insufficient recorded stock" : candidate.commerce.availability === "CONFLICTING" ? "Stock records conflict" : "Stock unknown"}</p>}
          </div>
          {candidate.reference === requirement.selected ? <span>Selected</span>
            : candidate.fitment.status === "SUPPORTED" && onReply && <button type="button" className="assistant-secondary" onClick={() => onReply(`Use ${candidate.reference}`)}>Select {candidate.reference}</button>}
        </li>)}</ul>
      </>}
    </section>)}
    {solution.basket && <section className="assistant-basket">
      <h3>{solution.basket.state === "PARTIAL" ? "Partial basket" : "Reviewable basket"}</h3>
      <ul>{solution.basket.lines.map((line) => <li key={line.component}>{line.reference} · {line.packagesNeeded} {line.packagesNeeded === 1 ? "package" : "packages"}
        {line.linePriceMinor !== null && line.currency ? ` · ${price(line.linePriceMinor, line.currency)}` : ""}</li>)}</ul>
      <p>{solution.basket.total ? `Recorded total ${price(solution.basket.total.amountMinor, solution.basket.total.currency)}` : "A complete total is unavailable."}</p>
      <p className="developer-muted">Review before quoting. Stock has not been reserved.</p>
      {solution.basket.state === "REVIEWABLE" && solution.basket.total && onReply && !solution.draftQuote &&
        <button type="button" className="assistant-secondary" onClick={() => onReply("Prepare a draft quote")}>Prepare draft quote</button>}
      {solution.draftQuote && <details><summary>Review draft quote</summary><pre>{solution.draftQuote.text}</pre>
        <button type="button" className="assistant-secondary" onClick={() => void navigator.clipboard.writeText(solution.draftQuote!.text)}>Copy draft</button>
      </details>}
    </section>}
    {solution.clarification && onReply && <div className="assistant-quick-replies">
      {solution.clarification.choices.map((choice) => <button key={choice} type="button" className="assistant-secondary" onClick={() => onReply(choice)}>{choice}</button>)}
      <button type="button" className="assistant-secondary" onClick={() => onReply("Not sure")}>Not sure</button>
    </div>}
  </div>;
}
