import { numeral } from "./measurement-quantity";

// Bind one explicit unit and instrument location, in either spoken order.
// Domain interpreters decide which labels denote the same physical quantity.
export function labeledWorkshopReading(label: string, unit: string) {
  const subject = `(?:the |my |our )?(?<label>${label})`;
  const reading = `(?<number>${numeral})\\s*(?<unit>${unit})`;
  const before = new RegExp(`^${subject}\\s*(?:(?:is|was|reads?|measures?|turns(?: at)?|spins at|shows?)\\s+|[:=]\\s*)?${reading}$`, "i");
  const after = new RegExp(`^(?:(?:i |we )?(?:got|measured|recorded|read) )?${reading} (?:at |on |from )?${subject}$`, "i");
  return (clause: string) => {
    const groups = (before.exec(clause) ?? after.exec(clause))?.groups;
    if (!groups) return;
    const value = Number(groups.number.replaceAll(",", ""));
    if (Number.isFinite(value)) return { label: groups.label.toLowerCase(), value, unit: groups.unit.toLowerCase() };
  };
}
