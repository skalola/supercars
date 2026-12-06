import { workshopReport } from "./workshop-report";

export type FieldReader = RegExp | ((text: string) => RegExpExecArray | undefined | null);
type EvidenceField = { pattern: FieldReader; source: "reading" | "reference" };
type Binding =
  | { status: "bound"; captures: RegExpExecArray[] }
  | { status: "ambiguous" | "unsupported-clause" | "unconfirmed"; clause: string }
  | { status: "missing-fields"; missing: number[] };

// Only absent fields can support a missing-evidence question. A present but
// unreadable clause may already contain the answer, or contradict another fact.
export function inspectWorkshopFields(report: string, fields: readonly EvidenceField[]): Binding {
  const captures = new Map<number, RegExpExecArray>();
  for (const { text, role } of workshopReport(report)) {
    if (role !== "observation" && role !== "specification") return { status: "unconfirmed", clause: text };
    let matched = false;
    for (const [index, field] of fields.entries()) {
      if (role === "specification" && field.source !== "reference") continue;
      const capture = typeof field.pattern === "function" ? field.pattern(text) : field.pattern.exec(text);
      if (!capture) continue;
      if (matched || captures.has(index)) return { status: "ambiguous", clause: text };
      captures.set(index, capture);
      matched = true;
    }
    if (!matched) return { status: "unsupported-clause", clause: text };
  }
  const missing = fields.flatMap((_, i) => captures.has(i) ? [] : [i]);
  if (missing.length) return { status: "missing-fields", missing };
  return { status: "bound", captures: fields.map((_, i) => captures.get(i)!) };
}

export function bindWorkshopFields(report: string, fields: readonly EvidenceField[]) {
  const result = inspectWorkshopFields(report, fields);
  return result.status === "bound" ? result.captures : undefined;
}
