// Work orders describe both requested and performed labor. Strip the status
// from a single entry so domain readers can inspect the action independently.
const author = "(?:(?:the |my |our )?(?:shop|tech(?:nician)?|mechanic|advisor|service writer|work (?:ticket|order)|repair (?:ticket|order)|job card)|we|i)";
const proposed = /^(?:plan(?:ned)?|propos(?:al|ed)|scheduled)(?: (?:test|action|move|wheel change|for (?:tomorrow|later|next week)))?:\s*(.+)$/;
const future = new RegExp("^" + author + " (?:will|plans? to|intends? to|(?:is|are) going to) (.+)$");
const advised = new RegExp("^(?:" + author + " (?:recommend(?:s|ed)?|suggest(?:s|ed)?|advis(?:es|ed)) (?:that (?:we|they) |us to )?|(?:recommend(?:ed|ation)|advisory|advised|suggested (?:action|work)):\\s*)(.+)$");
const disposition = new RegExp("^(?:(?:" + author + "|(?:the )?(?:owner|customer)) (deferred|postponed|declined|approved|authorized) |(deferred|declined|postponed|approved|authorized):\\s*)(.+)$");
const statusAtEnd = /^([a-z][a-z -]{1,70}?) (?:was |is )?(recommended|suggested|deferred|postponed|declined|approved|authorized)$/;
type PendingStatus = "recommended" | "planned" | "authorized" | "deferred" | "declined";

function ticketStatus(status: string): PendingStatus {
  if (status === "declined") return "declined";
  if (status === "authorized" || status === "approved") return "authorized";
  if (status === "recommended" || status === "suggested") return "recommended";
  return "deferred";
}
const futureTime = / (?:at|on|until|to|for) (?:the |our |my |a )?(?:next|later|future) (?:visit|service|appointment)$| (?:tomorrow|next week|later)$/;

export function pendingWorkshopAction(line: string): { status: PendingStatus; action: string } | undefined {
  const suffix = statusAtEnd.exec(line.replace(futureTime, ""));
  if (suffix && !/\b(?:and|but|if|not|never|was|is)\b/.test(suffix[1])) return { status: ticketStatus(suffix[2]), action: suffix[1] };
  const recommendation = advised.exec(line);
  if (recommendation) return { status: "recommended", action: recommendation[1].replace(futureTime, "") };
  const entry = disposition.exec(line);
  if (entry) return { status: ticketStatus(entry[1] ?? entry[2]), action: entry[3].replace(futureTime, "") };
  const plan = proposed.exec(line) ?? future.exec(line);
  if (plan) return { status: "planned", action: plan[1].replace(futureTime, "") };
}
