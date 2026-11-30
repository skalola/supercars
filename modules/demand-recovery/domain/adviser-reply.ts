import { fresh } from "./recovery-case-planner";

type ReplyInput = {
  decisionState: string | null;
  task?: string | null;
  productReference?: string | null;
  questions: readonly string[];
  qualification?: {
    fitmentSupported?: boolean;
    stock?: { availableQuantity?: number; unitsPerPackage?: number; checkedAt?: string; unitPriceMinor?: number; currency?: string } | null;
    applications?: readonly { requiredConfiguration?: string }[];
    proposedAction?: { quantity: number; suppliedUnits: number } | null;
  } | null;
};

export function createAdviserReply(result: ReplyInput, sample: boolean, now = new Date()) {
  const part = result.productReference?.replace(/[\r\n]+/g, " ").trim();
  const prefix = sample ? "Sample only — not supplier inventory.\n\n" : "";
  const qualification = result.qualification;
  if (result.decisionState === "NEEDS_CLARIFICATION" && result.questions.length) {
    return { action: "Copy question", text: prefix + result.questions[0] };
  }
  const compatible = result.decisionState === "READY_FOR_APPROVAL" || qualification?.fitmentSupported;
  const stock = qualification?.stock;
  if ((compatible || result.task === "CHECK_STOCK") && part) {
    const lines: string[] = [];
    if (compatible) {
      lines.push(`Our catalog lists ${part} for the vehicle and configuration you provided.`);
      const conditions = [...new Set(qualification?.applications?.map((item) => item.requiredConfiguration?.trim()).filter(Boolean))];
      if (conditions.length === 1) lines.push(`This depends on the vehicle having this configuration: ${conditions[0]}.`);
      if (qualification?.proposedAction) {
        const { quantity, suppliedUnits } = qualification.proposedAction;
        lines.push(`${quantity} package(s) supply ${suppliedUnits} unit(s).`);
      }
    } else lines.push(`Here is the recorded availability for ${part}. Fitment has not been checked.`);
    if (typeof stock?.availableQuantity === "number" && fresh(stock.checkedAt, now)) {
      const checked = new Date(stock.checkedAt!).toISOString().slice(0, 10);
      lines.push(`The stock record checked on ${checked} shows ${stock.availableQuantity} package(s)${stock.unitsPerPackage ? `, with ${stock.unitsPerPackage} unit(s) per package` : ""}.`);
      if (typeof stock.unitPriceMinor === "number" && stock.currency && /^[A-Z]{3}$/i.test(stock.currency)) {
        const formatter = new Intl.NumberFormat("en", { style: "currency", currency: stock.currency, currencyDisplay: "code" });
        const decimals = formatter.resolvedOptions().maximumFractionDigits ?? 2;
        lines.push(`Recorded price: ${formatter.format(stock.unitPriceMinor / 10 ** decimals)} per package.`);
      }
    } else lines.push("We still need to confirm current stock and pricing.");
    return { action: result.task === "CHECK_STOCK" && !fresh(stock?.checkedAt, now) ? "Copy handoff" : "Copy reply", text: prefix + lines.join("\n") };
  }
  return { action: "Copy handoff", text: prefix + (part
    ? `We need a specialist to verify ${part} for your enquiry. We don't have enough confirmed information to recommend it or quote availability yet.`
    : "We need a specialist to review your enquiry. We don't have enough confirmed information to recommend a part yet.") };
}
