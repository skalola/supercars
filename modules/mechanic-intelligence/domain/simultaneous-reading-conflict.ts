import { engineeringObservationState } from "./engineering-perception";
import { convertPhysicalUnit } from "./engineering-tools";
import { units } from "./engineering-units";

// Bind both values to a single reported signal before treating them as competing evidence.
export function simultaneousReadingConflict(report: string) {
  if (!/\b(?:simultaneously|same (?:instant|time|timestamp|sample))\b/i.test(report)) return;
  const [left, right, extra] = engineeringObservationState([report]).active;
  if (!left || !right || extra || units[left.unit] !== units[right.unit]) return;
  const prefix = report.slice(0, left.start);
  if (!/\b(?:same|single) (?:[\w-]+ ){0,3}(?:sensor|channel|signal|probe|transducer)\s+(?:(?:is|was|has been) )?(?:reported as|reads?|shows?|records?|recorded|reports?|returned|gave|measured)(?: both)?\s*$/i.test(prefix)) return;
  if (!/^\s*(?:and|versus|vs\.?)\s*$/i.test(report.slice(left.end, right.start))) return;
  const timeAfter = /^\s*(?:at (?:the )?same (?:instant|time|timestamp)|in (?:the )?same sample|simultaneously)\b/i;
  const timeBefore = /(?:^|[.!?;]\s*)(?:at (?:the )?same (?:instant|time|timestamp)|in (?:the )?same sample|simultaneously),?\s+(?:the )?(?:same|single)\b/i;
  if (!timeAfter.test(report.slice(right.end)) && !timeBefore.test(prefix)) return;
  const other = convertPhysicalUnit(right.value, right.unit, left.unit);
  if (Math.abs(other - left.value) <= 1e-9 * Math.max(1, Math.abs(other), Math.abs(left.value))) return;
  return {
    title: "Reconcile the two readings before using either",
    detail: "One signal has two different reported values at the same instant. Neither reading establishes the condition or justifies a repair. Verify the channel, timestamp and units, then repeat the measurement or compare it with an independent reading.",
    sources: [],
  };
}
