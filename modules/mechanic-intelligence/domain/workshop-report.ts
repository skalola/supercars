import { measurementQuestionStem } from "./measurement-report";
import { pendingWorkshopAction } from "./workshop-action";

type Role = "planned" | "observation" | "specification" | "conclusion" | "unconfirmed" | "question";
export type ReportStatement = { text: string; role: Role };
type LocatedStatement = ReportStatement & { start: number; end: number };

function clauseRole(text: string): Role {
  if (pendingWorkshopAction(text)) {
    return /\band (?:then )?(?:we|i|they|the (?:shop|tech|technician)|it)\b/.test(text) ? "unconfirmed" : "planned";
  }
  if (/\b(?:if|whether|hypothetical|might|maybe|perhaps|possibly|unsure|unconfirmed|not checked|did not check|didn't check|never checked|would expect|could be)\b/.test(text)) return "unconfirmed";
  if (/\b(?:manual|procedure|fill sheet|service sheet|specification) (?:says|calls for|requires|specifies|allows|lists)\b/.test(text)) return "specification";
  if (/\b(?:marked|declared|called|assumed|concluded|signed off)\b|\b(?:looks|seems) (?:good|okay|fine|normal|acceptable)\b/.test(text)) return "conclusion";
  return "observation";
}

function normalized(text: string) {
  return text.toLowerCase().replace(/[’]/g, "'");
}

// Classify the sentence before its coordinated observations. A question or
// hypothetical can contain a component, action and reading without reporting a test.
export function locatedWorkshopReport(raw: string): LocatedStatement[] {
  const stem = measurementQuestionStem(raw);
  const result: LocatedStatement[] = [];
  let cursor = 0;
  for (const segment of stem.split(/(?<=[?!])\s+|\.\s+|\n+/)) {
    const sentence = segment.trim().replace(/[.!]$/, "");
    if (!sentence) continue;
    const start = stem.indexOf(sentence, cursor);
    cursor = start + sentence.length;
    const text = normalized(sentence);
    const role = text.endsWith("?") || /^(?:what|where|which|how|should|could|would)\b/.test(text) ? "question"
      : /^(?:if|assuming|suppose|supposing|unless)\b/.test(text) ? "unconfirmed" : undefined;
    if (role) {
      result.push({ text, role, start, end: cursor });
      continue;
    }
    let offset = 0;
    for (const part of sentence.split(/;\s*|\s+but\s+(?!(?:before|after) (?:the |both |our |those )?(?:first|second|final|last|two)\b)/i)) {
      const clause = part.trim().replace(/,$/, "");
      if (!clause) continue;
      const index = sentence.indexOf(clause, offset);
      offset = index + clause.length;
      const text = normalized(clause);
      result.push({ text, role: clauseRole(text), start: start + index, end: start + offset });
    }
  }
  return result;
}

export function workshopReport(raw: string): ReportStatement[] {
  return locatedWorkshopReport(raw).map(({ text, role }) => ({ text, role }));
}
