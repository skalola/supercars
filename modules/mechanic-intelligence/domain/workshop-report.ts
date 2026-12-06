import { measurementQuestionStem } from "./measurement-report";
import { pendingWorkshopAction } from "./workshop-action";

type Role = "planned" | "observation" | "specification" | "conclusion" | "unconfirmed" | "question";
export type ReportStatement = { text: string; role: Role };

// Classify a sentence before splitting its coordinated observations. Otherwise
// a location inside a hypothetical or an answer choice can become a test result.
export function workshopReport(raw: string): ReportStatement[] {
  const stem = measurementQuestionStem(raw).toLowerCase().replace(/[’]/g, "'").trim();
  return stem.split(/(?<=[?!])\s+|\.\s+|\n+/).flatMap<ReportStatement>(sentence => {
    const text = sentence.trim().replace(/[.!]$/, "");
    if (!text) return [];
    if (text.endsWith("?") || /^(?:what|where|which|how|should|could|would)\b/.test(text)) return [{ text, role: "question" }];
    if (/^(?:if|assuming|suppose|supposing|unless)\b/.test(text)) return [{ text, role: "unconfirmed" }];
    return text.split(/;\s*|\s+but\s+(?!(?:before|after) (?:the |both |our |those )?(?:first|second|final|last|two)\b)/).map(part => {
      const clause = part.trim().replace(/,$/, "");
      let role: Role = "observation";
      if (pendingWorkshopAction(clause)) {
        // A coordinated action with a new subject can also report completed work.
        // Keep the whole clause uncertain until its status can be resolved.
        role = /\band (?:then )?(?:we|i|they|the (?:shop|tech|technician)|it)\b/.test(clause) ? "unconfirmed" : "planned";
      }
      else if (/\b(?:if|whether|hypothetical|might|maybe|perhaps|possibly|unsure|unconfirmed|not checked|did not check|didn't check|never checked|would expect|could be)\b/.test(clause)) role = "unconfirmed";
      else if (/\b(?:manual|procedure|fill sheet|service sheet|specification) (?:says|calls for|requires|specifies|allows|lists)\b/.test(clause)) role = "specification";
      else if (/\b(?:marked|declared|called|assumed|concluded|signed off)\b|\b(?:looks|seems) (?:good|okay|fine|normal|acceptable)\b/.test(clause)) role = "conclusion";
      return { text: clause, role };
    });
  });
}
