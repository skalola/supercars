"use client";

import { useMemo, useState } from "react";
import { calculateManufacturerRoi, calculateSupplierRetailerRoi } from "@/modules/pilot-evaluation/domain/roi";
import { getPilotConfiguration } from "@/modules/pilot-evaluation/domain/pilot-configurations";
import type { PilotPath } from "@/modules/pilot-evaluation/domain/contracts";

const manufacturerDefaults = [10000, 0.1, 1.5, 0.2, 250, 25000] as const;
const supplierDefaults = [50000, 0.8, 0.025, 350, 0.06, 0.12, 0.09, 45, 25000] as const;

export function PilotRoiCalculator() {
  const [path, setPath] = useState<PilotPath>("MANUFACTURER");
  const [manufacturer, setManufacturer] = useState<number[]>([...manufacturerDefaults]);
  const [supplier, setSupplier] = useState<number[]>([...supplierDefaults]);
  const configuration = getPilotConfiguration(path);
  const evaluation = useMemo(() => path === "MANUFACTURER"
    ? calculateManufacturerRoi(manufacturerInputs(manufacturer))
    : calculateSupplierRetailerRoi(supplierInputs(supplier)), [path, manufacturer, supplier]);

  function download() {
    const artifact = { generatedAt: new Date().toISOString(), configuration, buyerInputs: path === "MANUFACTURER" ? manufacturerInputs(manufacturer) : supplierInputs(supplier), evaluation };
    const url = URL.createObjectURL(new Blob([JSON.stringify(artifact, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `supercardash-${configuration.slug}-pilot-evaluation.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="developer-pilot-grid">
      <section className="developer-panel">
        <label>Pilot path<select value={path} onChange={(event) => setPath(event.target.value as PilotPath)}><option value="MANUFACTURER">Manufacturer</option><option value="SUPPLIER_RETAILER">Supplier / retailer</option></select></label>
        <h2>{configuration.title}</h2><p className="developer-muted">{configuration.objective}</p>
        <p className="developer-kicker">Buyer inputs</p>
        {path === "MANUFACTURER" ? <ManufacturerInputs values={manufacturer} setValues={setManufacturer} /> : <SupplierInputs values={supplier} setValues={setSupplier} />}
      </section>
      <section className="developer-panel developer-pilot-result">
        <div><p className="developer-kicker">Illustrative business case</p><button type="button" onClick={download}>Download evaluation</button></div>
        <strong>{money(evaluation.annualNetValue)}</strong><span>buyer-modeled annual net value</span>
        <div className="developer-comparison"><span>Gross: {money(evaluation.annualGrossValue)}</span><span>Cost: {money(evaluation.annualPlatformCost)}</span><span>Payback: {evaluation.paybackMonths === null ? "N/A" : `${evaluation.paybackMonths} months`}</span></div>
        <ul>{evaluation.metrics.map((metric) => <li key={metric.label}><span>{metric.label}</span><b>{metric.unit === "CURRENCY" ? money(metric.value) : number(metric.value)}</b></li>)}</ul>
        <p className="developer-warning">{evaluation.disclaimer}</p>
        <p className="developer-warning">{configuration.disclosure}</p>
      </section>
      <section className="developer-card developer-pilot-plan"><p className="developer-kicker">Pilot workflow</p><ol>{configuration.workflow.map((step) => <li key={step}>{step}</li>)}</ol></section>
      <section className="developer-card developer-pilot-plan"><p className="developer-kicker">Acceptance gates</p><ul>{configuration.acceptance.map((gate) => <li key={gate}>{gate}</li>)}</ul></section>
    </div>
  );
}

function ManufacturerInputs({ values, setValues }: InputProps) {
  return <>{field("Eligible vehicles", 0, values, setValues)}{percentField("Pilot adoption rate", 1, values, setValues)}{field("Service events per vehicle / year", 2, values, setValues)}{percentField("Influenced service retention rate", 3, values, setValues)}{field("Contribution per service event ($)", 4, values, setValues)}{field("Annual platform cost ($)", 5, values, setValues)}</>;
}

function SupplierInputs({ values, setValues }: InputProps) {
  return <>{field("Monthly fitment lookups", 0, values, setValues)}{percentField("Eligible lookup rate", 1, values, setValues)}{percentField("Conversion rate", 2, values, setValues)}{field("Average order value ($)", 3, values, setValues)}{percentField("Affiliate commission rate", 4, values, setValues)}{percentField("Baseline return rate", 5, values, setValues)}{percentField("Pilot return rate", 6, values, setValues)}{field("Return handling cost ($)", 7, values, setValues)}{field("Annual platform cost ($)", 8, values, setValues)}</>;
}

type InputProps = { values: number[]; setValues: (values: number[]) => void };

function field(label: string, index: number, values: number[], setValues: InputProps["setValues"]) {
  return <label key={label}>{label}<input type="number" min="0" step="any" value={values[index]} onChange={(event) => update(index, Number(event.target.value), values, setValues)} /></label>;
}

function percentField(label: string, index: number, values: number[], setValues: InputProps["setValues"]) {
  return <label key={label}>{label} (%)<input type="number" min="0" max="100" step="any" value={values[index] * 100} onChange={(event) => update(index, Math.min(1, Number(event.target.value) / 100), values, setValues)} /></label>;
}

function update(index: number, value: number, values: number[], setValues: InputProps["setValues"]) {
  const next = [...values]; next[index] = Math.max(0, value || 0); setValues(next);
}

function manufacturerInputs(values: number[]) {
  return { eligibleVehicles: values[0], pilotAdoptionRate: values[1], serviceEventsPerVehicle: values[2], retainedServiceRate: values[3], contributionPerServiceEvent: values[4], annualPlatformCost: values[5] };
}

function supplierInputs(values: number[]) {
  return { monthlyFitmentLookups: values[0], eligibleLookupRate: values[1], conversionRate: values[2], averageOrderValue: values[3], affiliateCommissionRate: values[4], baselineReturnRate: values[5], pilotReturnRate: values[6], returnHandlingCost: values[7], annualPlatformCost: values[8] };
}

function money(value: number) { return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value); }
function number(value: number) { return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value); }
