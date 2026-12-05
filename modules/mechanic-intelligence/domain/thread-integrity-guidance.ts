import type { ConsumerGuidance } from "./consumer-guidance";
import { measurementQuestionStem } from "./measurement-report";
import { threadIntegrityEvidence as evidence } from "./thread-integrity-evidence";

const head = /\b(?:head[- ](?:bolts?|studs?|fasteners?)|head[- ]bolt holes?)\b/;
const other = /\b(?:wheel|brake|exhaust|manifold|spark plug|main bearing|cam cap|valve cover|different (?:engine|bolt|hole)|another (?:engine|bolt|hole))\b/;
const damage = /\b(?:stripp\w*|pull(?:ed)? out|threads? came out|missing threads?|thread insert|helicoil|time[- ]?sert)\b/;
const clean = /\b(?:chas(?:e|er|ing)|clean\w*|cutting tap|re[- ]?tap)\b/;
const bind = /\b(?:binds?|binding|cross[- ]?thread\w*|won.t (?:start|thread)|first turn)\b/;
const size = /\bm\d+(?:\.\d+)?\s*[x×]\s*\d/i;
const names = { bolt: "(?:(?:cylinder )?head[- ])?(?:bolt|stud|fastener)", hole: "(?:block (?:hole|thread)|(?:head bolt |tapped )?hole)" };
const metric = String.raw`m(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)`;
type Thread = { diameter: number; pitch: number };

function designation(report: string, role: keyof typeof names): Thread | undefined {
  // Anchor each reported designation to its role so a tap size, wrench size, alternative
  // or the third number in a bolt's length specification cannot become a mating thread.
  const pattern = new RegExp(String.raw`^(?:the )?${names[role]}\s*(?:(?:is|marked|specified|spec|measures|size|thread)\s*)*[:=]?\s*${metric}(?:\s*[x×]\s*\d+(?:\.\d+)?)?(?:\s*mm)?$`, "i");
  const reports = report.split(/[;\n,]|\.(?=\s|$)|\s+and\s+/).map(s => s.trim()).filter(s => size.test(s));
  const candidates = reports.filter(s => new RegExp(String.raw`\b${names[role]}\b`, "i").test(s));
  const match = candidates.length === 1 && pattern.exec(candidates[0]);
  if (match && Number(match[1]) > 0 && Number(match[2]) > 0) return { diameter: Number(match[1]), pitch: Number(match[2]) };
}

function guidance(key: keyof typeof evidence, title: string, question: string, detail = ""): ConsumerGuidance {
  const entry = evidence[key];
  return { urgency: "UNDETERMINED", title, detail: [detail, entry.relationship].filter(Boolean).join(" "), question,
    sources: [{ label: entry.source.publisher + " — " + entry.source.revision, href: entry.source.url }] };
}

export function threadIntegrityGuidance(text: string, earlier?: string): ConsumerGuidance | undefined {
  const prior = measurementQuestionStem(earlier ?? "").toLowerCase();
  const continuation = head.test(prior) && !other.test(prior)
    && (size.test(prior) || damage.test(prior) || bind.test(prior) || clean.test(prior))
    && (size.test(text) || damage.test(text) || /\b2az[- ]fe\b/.test(text));
  if (other.test(text) || !(head.test(text) || continuation)) return;
  const bareSize = new RegExp(String.raw`^${metric}(?:\s*mm)?\.?$`, "i");
  const missingHole = continuation && bareSize.test(text.trim()) && designation(prior, "bolt")
    && !designation(prior, "hole") && !/\b(?:hole|block)\b/.test(prior);
  const report = continuation ? prior + "\n" + (missingHole ? "block hole " : "") + text : text;
  if (damage.test(report)) {
    return /\b2az[- ]fe\b/.test(report)
      ? guidance("position", "Identify the damaged hole on the block diagram", "Which vehicle and hole position are you checking against figure 3?")
      : guidance("repair", "Locate the missing threads before choosing a repair", "Are threads missing from the block, the bolt, or both? Which engine and bolt position are involved?");
  }
  if (clean.test(text) && /\bthreads?|\bhole\b/.test(text)) return guidance("cleaning", "Inspect the thread flanks before cleaning", "After removing debris, are the thread flanks continuous or is metal missing?");
  if (size.test(report)) {
    const ask = "What metric designation, including diameter and pitch, is specified for the block hole, and what is marked on the bolt?";
    const bolt = designation(report, "bolt"), hole = designation(report, "hole");
    if (bolt && hole && !/\b(?:correction|maybe|possibly|instead|uncertain|if|or|not|different|retest)\b/.test(report)) {
      const differences = [bolt.diameter !== hole.diameter && "diameter", bolt.pitch !== hole.pitch && "pitch"].filter(Boolean);
      const summary = `Bolt M${bolt.diameter} × ${bolt.pitch}, hole M${hole.diameter} × ${hole.pitch}.`;
      if (differences.length) return guidance("designation", "The specified threads are incompatible", "Which bolt does the parts listing specify for this position?",
        `${summary} The ${differences.join(" and ")} ${differences.length === 1 ? "differs" : "differ"}. Do not install this bolt.`);
      return guidance("designation", "The reported thread designations match", "Does the specified bolt length and reuse policy also match this position?",
        summary + " Verify length, thread condition and the specified fastener before installation.");
    }
    return guidance("designation", "Identify the two mating threads", bolt ? "What metric diameter and pitch are specified for the block hole?" : ask);
  }
  if (bind.test(text)) return guidance("bind", "Stop before forcing the fastener", "Where does resistance start, and what do the entry threads look like on both pieces?");
}
