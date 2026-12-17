// Preserve the user's words. Only separate observations from a single block
// of requests, so a premise in a question can never become a measurement.
const asks = /^(?:please )?(?:what|where|why|which|how|can|could|does|did|do|is|are|would|should|explain|identify|determine|assess|compare|distinguish|estimate|calculate|locali[sz]e|tell me)\b/i;
const imperative = /^(?:please )?(?:explain|identify|determine|assess|compare|distinguish|estimate|calculate|locali[sz]e|tell me)\b/i;
const boundary = /\b(?:unrelated|new (?:case|topic|vehicle)|different (?:car|vehicle|job)|separate issue|other vehicle|another vehicle)\b/i;

export function comparisonRecord(turns: readonly string[]) {
  if (!turns.length || turns.length > 8 || turns.join(" ").length > 1800) return;
  const clauses = turns.flatMap((turn, index) => turn.trim()
    .split(/(?<=[.!?;])\s+|[\r\n]+/).map(text => ({text:text.trim(), index}))).filter(x => x.text);
  const requests: string[] = [];
  const reports: string[] = [];
  let trailingReport = false;
  for (const {text,index} of clauses) {
    const question = text.endsWith("?");
    const inferred = !question && index === turns.length - 1 &&
      (imperative.test(text) || (!/[.!;]$/.test(text) && asks.test(text)));
    if (question || inferred) {
      if (index !== turns.length - 1 || trailingReport) return;
      requests.push(question ? text : text.replace(/[.!;]$/, "") + "?");
    } else {
      if (requests.length) trailingReport = true;
      reports.push(/[.!;]$/.test(text) ? text : text + ".");
    }
  }
  if (!reports.length || !requests.length || (trailingReport && !asks.test(clauses[0].text))) return;
  if ((trailingReport || turns.length > 1) && boundary.test(turns.join(" "))) return;
  return { reports, requests };
}

// Bind the same reported phenomenon across interventions. Extract the
// subject of a state assertion, never a name from the user's question.
export function repeatedOutcome(baseline: string, window: string) {
  const subjects = new Set<string>();
  const excluded = /^(?:it|this|that|they|he|she|there|condition|setting|power|pressure|current|load|voltage|speed|temperature|flow|command|test|run|trial|work|change|record|reading|signal|force|light|vehicle|report|measurement)$/;
  for (const hit of baseline.toLowerCase().matchAll(/\b([a-z][a-z-]{2,}) (?:was (?:present|audible|visible|felt|heard|observed|detected)|occurred|appeared|recurred|persisted|started|developed)\b/g)) {
    if (!excluded.test(hit[1])) subjects.add(hit[1]);
  }
  if (subjects.size !== 1 || /\b(?:no|not|never|without|different|other|second|another|partially|sometimes|might|may|possibly|predicted|expected)\b/i.test(window)) return;
  const subject = [...subjects][0];
  const states = new Set<string>();
  for (const hit of window.toLowerCase().matchAll(/\b([a-z][a-z-]{2,}) (?:was |is |remained |stayed )?(still present|still audible|still visible|present|audible|visible|persisted|remained|continued|recurred|absent|gone|disappeared|ceased|stopped|vanished)\b/g)) {
    if (hit[1] !== subject) return;
    states.add(/^(?:absent|gone|disappeared|ceased|stopped|vanished)$/.test(hit[2]) ? "ABSENT" : "PRESENT");
  }
  return states.size === 1 ? [...states][0] : undefined;
}

// An explicit sequence carries order independent of the order in which
// the author happens to list the records. Never infer chronology from
// arbitrary numbers, unlabeled measurements or ties.
export function orderedLog(facts: string) {
  const rows = facts.split(/(?<=[.;])\s+/).map(x => x.replace(/[.;]$/, ""));
  const parsed = rows.map(row => /^(?:at )?(?:(step|entry|event|stage|frame)\s*#?(\d{1,5})|([01]\d|2[0-3]):([0-5]\d))\s*[:–-]?\s+(.+)$/i.exec(row));
  if (!parsed.some(Boolean)) return { facts, ordered:false };
  if (parsed.some(p => !p) || rows.length < 2) return;
  const events = parsed.flatMap(p => p ? [{axis:p[1]?.toLowerCase() ?? "clock", position:p[2] ? Number(p[2]) : Number(p[3])*60 + Number(p[4]), text:p[5]}] : []);
  if (new Set(events.map(e => e.axis)).size !== 1 || new Set(events.map(e => e.position)).size !== events.length ||
      /\b(?:yesterday|tomorrow|overnight|next day|previous day|prior to|before|after|previously|earlier|later|subsequently)\b/i.test(facts)) return;
  events.sort((a,b) => a.position - b.position);
  if (events[0].axis === "clock" && events.at(-1)!.position - events[0].position > 720) return;
  return {facts:events.map(e => e.text).join(". "), ordered:true};
}

// A reported event may recur as a gerund ("fluttered" -> "fluttering").
// Do not interpret stopping a test, a drive or a flow as symptom resolution.
export function ceasedEvent(baseline:string, window:string) {
  if (/\b(?:not|never|barely|sometimes|intermittent|less|almost|partly|partially|unrelated|different|another)\b/i.test(window)) return false;
  const stem = (word:string) => word.toLowerCase().replace(/(?:ing|ed)$/,"").replace(/([^aeiou])\1$/,"$1");
  const prior = new Set([...baseline.matchAll(/\b([a-z]{3,}(?:ed|ing))\b/gi)].map(m=>stem(m[1])));
  const ended = [...window.matchAll(/\b([a-z]{3,}ing) (?:had |has |finally |completely )*(?:stopped|ceased|vanished|disappeared|ended)\b/gi)];
  if (ended.length !== 1) return false;
  const event = stem(ended[0][1]);
  return !/^(?:test|run|flow|rotat|mov|driv|record|operat|load|measur|work|charg|cool|heat|power|turn|spin|brak|steer|pump|crank)$/.test(event) && prior.has(event);
}
