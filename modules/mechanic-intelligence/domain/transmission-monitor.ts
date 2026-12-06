import type { ConsumerGuidance } from "./consumer-guidance";
import { transmissionServiceEvidence } from "./mechanical-measurement-evidence";

const sources = [{ label: "Ford gear ratio monitor operating conditions", href: transmissionServiceEvidence.monitor.source.url }];
const resultQuestion = /^(?:did (?:it|the monitor|the check) pass|did (?:it|the repair) work|what does (?:this|that) (?:mean|show)|is the repair verified|did (?:it|the monitor) run)\?$/;
const conditionQuestion = /^(?:did (?:it|we) meet the (?:entry |time )?condition|was the (?:entry |time )?condition (?:satisfied|met))\?$/;
const record = /^(?:((?:after|since) (?:the )?repair|post[- ]repair(?: scan)?|before (?:the )?repair|pre[- ]repair(?: scan)?)[,:]? )?(?:(?:my |the )?(?:scan tool|scanner) (?:shows|reads) )?(?:the |my )?(gear[- ]ratio|shift[- ]solenoid) (?:monitor|check):? (.+)$/;
const requirement = /^requires (at least|more than) (\d+(?:\.\d+)?) (?:seconds?|s) in forward range$/;
const observation = /^(?:the vehicle|it|we) (?:stayed|was|remained|were) in forward range for (\d+(?:\.\d+)?) (?:seconds?|s)$/;

type Status = "unknown" | "incomplete" | "complete" | "passed" | "failed" | "conflict";

function monitorStatus(field: string): Status {
  const value = field.replace(/^(?:says|shows|reads|is|was|status is|result is)[: ]+/, "");
  if (/^(?:completed? and )?(?:passed|pass)$/.test(value)) return "passed";
  if (/^(?:completed? and )?(?:failed|fail)$/.test(value)) return "failed";
  if (/^(?:complete|completed|ran)$/.test(value)) return "complete";
  if (/^(?:not run|hasn['’]t run|did not run|incomplete|not complete|not ready)$/.test(value)) return "incomplete";
  if (/^(?:has no result|no result|result unavailable|ready)$/.test(value)) return "unknown";
  return "conflict";
}

// Scan tools may show completion and outcome in separate fields on the same record.
function statusFromFields(fields: string[]): Status {
  if (fields.length === 1) return monitorStatus(fields[0]);
  if (fields.length !== 2) return "conflict";
  const status = monitorStatus(fields[0]);
  const outcome = /^(?:its |the )?(?:test )?result(?: was| is|:) (pass(?:ed)?|fail(?:ed)?|no result)$/.exec(fields[1]);
  if (!outcome) return "conflict";
  const result = monitorStatus(outcome[1]);
  if (result === "unknown") return status === "complete" || status === "incomplete" ? status : "conflict";
  return status === "complete" || status === result ? result : "conflict";
}

function reply(title: string, detail: string, question?: string): ConsumerGuidance {
  return { title, detail, question, sources, urgency: "UNDETERMINED" };
}

export function transmissionMonitor(report: string, question: string, followUp?: string): ConsumerGuidance | undefined {
  const wantsCondition = conditionQuestion.test(question);
  if (!wantsCondition && !resultQuestion.test(question)) return;
  let match = record.exec(report);
  if (!match) return;
  // A fresh, explicitly named post-repair record can replace a stale one.
  if (followUp) {
    const fresh = record.exec(followUp.toLowerCase().trim().replace(/[.!]$/, ""));
    if (fresh && /^(?:after|since|post)/.test(fresh[1] ?? "") && fresh[2].replace("-", " ") === match[2].replace("-", " ")) {
      match = fresh;
      followUp = undefined;
    }
  }
  const [, timing, target, fields] = match;
  const name = target.replace("-", " ") + " monitor";
  const askResult = `What does the post-repair scan show for the ${name} itself: not run, passed, or failed?`;
  const clauses = fields.split(/\.\s+/);
  // Warning lights and the absence of codes are context, never a substitute for this monitor's own record.
  const relevant = clauses.filter(clause => !/^(?:no (?:fault )?codes (?:returned|came back)|the (?:light|check engine light) is off)$/.test(clause));
  if (!timing || /^(?:before|pre[- ])/.test(timing)) {
    return reply("Get a post-repair scan result", `The timing of the reported ${name} result does not verify the repair.`, askResult);
  }
  const limit = requirement.exec(relevant[0] ?? "");
  if (limit && wantsCondition && relevant.length === 2 && !followUp) {
    const observed = observation.exec(relevant[1]);
    if (observed) {
      const threshold = Number(limit[2]), actual = Number(observed[1]);
      if (!Number.isFinite(threshold) || !Number.isFinite(actual)) return;
      const met = limit[1] === "at least" ? actual >= threshold : actual > threshold;
      const shortfall = actual < threshold ? ` That is ${Number((threshold - actual).toPrecision(10))} seconds short.` : "";
      return reply(met ? "The forward-range time meets the stated condition" : "The forward-range time falls short of the stated condition",
        `The vehicle spent ${actual} seconds in forward range. This check calls for ${limit[1]} ${threshold} seconds.${shortfall} ${met ? "The scan result is still needed to establish whether the monitor ran and passed." : "That interval did not qualify. Check the applicable procedure and the monitor record for a qualifying run."}`);
    }
  }
  if (wantsCondition) return reply("Confirm the monitor entry condition", "Entry conditions depend on the transmission and its calibration.", "What does the procedure require, and what was observed during the same run?");
  let status = statusFromFields(relevant);
  if (followUp) {
    const linked = /^(?:for that same post[- ]repair monitor, (?:the |its )?result (?:was|is) |same (?:check|monitor) on the same scan: )(pass(?:ed)?|fail(?:ed)?)[.!]?$/i.exec(followUp.trim());
    if (!linked || (status !== "complete" && status !== "unknown")) return;
    status = monitorStatus(linked[1].toLowerCase());
  }
  if (status === "complete" && /^did (?:it|the monitor) run/.test(question)) {
    return reply(`The ${name} ran after the repair`, "The completion field confirms execution. Read the separate pass or fail result to evaluate this repair.");
  }
  switch (status) {
    case "passed": return reply(`The ${name} passed on this run`, "The controller recorded a pass for that check after the repair. Other operating conditions and any remaining symptoms still need separate verification.");
    case "failed": return reply(`The ${name} failed on this run`, "The controller still detected a problem during this check after the repair. Review the recorded operating conditions before assigning a cause or replacing a part.");
    case "incomplete": return reply(`The ${name} has no completed test`, "The controller has no completed result for this check. A light that stays off cannot verify the repair. Check the vehicle-specific entry conditions and read the monitor again after a qualifying run.");
    case "complete": return reply("Check the recorded outcome", `The ${name} ran after the repair. The completion field alone does not say whether it passed.`, askResult);
    case "unknown": return reply("Check the named monitor result", "The scan supplies no outcome for this check. An absence of fault codes is insufficient to verify the repair.", askResult);
    case "conflict": return reply("Confirm one monitor record", "The supplied fields do not establish one clear result for the same check and run.", askResult);
  }
}
