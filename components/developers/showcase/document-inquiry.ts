import { parse } from "csv-parse/browser/esm/sync";
import { automotiveDemoRecords } from "@/modules/demand-recovery/domain/automotive-demo";
import { evaluateSolutionFitment } from "@/modules/demand-recovery/domain/parts-fitment";
import { evaluateMaintenanceTiming } from "@/modules/intelligence-orchestration/domain/maintenance-timing";

const partsColumns = "part_reference,make,model,year,configuration";
const ferrari = "DEMO-458-PAD-A,Ferrari,458 Italia,2014";

export const documentWorkflows = [
  {
    id: "maintenance",
    label: "CPO maintenance",
    question: "Which vehicles need scheduled maintenance first?",
    sample: "vehicle_id,mileage,last_service_mileage,interval_miles\nCPO-01,62000,55000,6000\nCPO-02,41300,36000,6000\nCPO-03,28100,,6000",
  },
  {
    id: "catalog",
    label: "Catalog review",
    question: "Which applications need evidence before publishing?",
    sample: `${partsColumns}\n${ferrari},demonstration brake package A\n${ferrari},\nDEMO-458-PAD-A,Ferrari,488 GTB,2018,demonstration brake package B`,
  },
  {
    id: "retailer",
    label: "Fitment and cart",
    question: "Which requested parts can go into a draft cart?",
    sample: `${partsColumns}\n${ferrari},demonstration brake package A\nDEMO-458-ROTOR,Ferrari,458 Italia,2014,`,
  },
] as const;

type Workflow = (typeof documentWorkflows)[number]["id"];
type DocumentRow = Record<string, string | undefined>;
export type DocumentFinding = { item: string; status: string; detail: string; cartPart?: string };

function documentRows(text: string, extension: string): DocumentRow[] {
  if (!text.trim() || /[\u0000\uFFFD]/.test(text)) throw new Error("Choose a readable, nonempty text file.");
  if (extension === "txt") {
    const rows = text.trim().split(/\r?\n\s*\r?\n/).map((block) =>
      Object.fromEntries(block.trim().split(/\r?\n/).map((line) => {
        const colon = line.indexOf(":");
        if (colon < 1) throw new Error("Use one field: value per line in text files. Separate records with a blank line.");
        return [line.slice(0, colon).trim().toLowerCase(), line.slice(colon + 1).trim()];
      })),
    );
    return rows;
  }
  try {
    return parse(text, {
      bom: true,
      columns: (fields: string[]) => fields.map(field => field.trim().toLowerCase()),
      trim: true,
      skip_empty_lines: true,
    }) as DocumentRow[];
  } catch {
    throw new Error("Use a CSV with one header row and the same number of fields in each record.");
  }
}

function integer(value?: string) {
  if (!value || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function analyzeSampleDocument(workflow: Workflow, text: string, extension = "csv"): DocumentFinding[] {
  const rows = documentRows(text, extension);
  if (!rows.length || rows.length > 50) throw new Error("Use a file with 1–50 records.");
  const now = new Date();
  const catalog = automotiveDemoRecords(now).filter(record => record.kind === "APPLICATION");

  return rows.map((row, index) => {
    if (workflow === "maintenance") {
      const item = row.vehicle_id || `Row ${index + 1}`;
      const mileage = integer(row.mileage);
      const lastMileage = integer(row.last_service_mileage);
      const intervalMiles = integer(row.interval_miles);
      if (!intervalMiles || mileage === null || lastMileage === null) {
        return { item, status: "Service history needed", detail: "Supply current mileage, last service mileage, and the applicable service interval." };
      }
      const timing = evaluateMaintenanceTiming({ serviceName: "Scheduled service", intervalMiles, intervalMonths: null }, {
        mileage,
        serviceRecords: [{ description: "[Scheduled service]", mileage: lastMileage }],
        now,
      });
      const remaining = timing.mileageRemaining;
      if (remaining === null) return { item, status: "Review service history", detail: "Last recorded service mileage exceeds the current odometer reading." };
      return {
        item,
        status: timing.status === "DUE" ? "Service due" : timing.status === "DUE_SOON" ? "Service due soon" : "Service upcoming",
        detail: remaining === 0 ? "At the supplied service interval." : `${Math.abs(remaining).toLocaleString("en-US")} miles ${remaining < 0 ? "past" : "until"} the supplied service interval.`,
      };
    }

    const reference = row.part_reference?.toUpperCase();
    const item = reference || `Row ${index + 1}`;
    const year = integer(row.year);
    if (!reference || !row.make || !row.model || !year) {
      return { item, status: "Application details needed", detail: "Supply part reference, make, model, and year." };
    }
    const checked = evaluateSolutionFitment(catalog.filter(record => record.productReference === reference), { make: row.make, model: row.model, year }, row.configuration);
    if (checked.status === "SUPPORTED") return {
      item,
      status: workflow === "catalog" ? "Application supported" : "Fitment confirmed",
      detail: `${year} ${row.make} ${row.model} · ${checked.evidence.join(", ")}`,
      ...(workflow === "retailer" ? { cartPart: reference } : {}),
    };
    if (checked.status === "CONDITIONAL") return {
      item,
      status: "Configuration evidence needed",
      detail: `Confirm ${checked.conditions.join(" or ")} before relying on this application.`,
    };
    return {
      item,
      status: checked.status === "INCOMPATIBLE" ? "Excluded by catalog" : "No verified application",
      detail: `${year} ${row.make} ${row.model} · Review the application before publishing or quoting.`,
    };
  });
}
