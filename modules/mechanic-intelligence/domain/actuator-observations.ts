// Keep evidence-bearing phrases local to their observation. For example, "never
// budged" describes travel, while "never checked" supplies no observation.
const assembly = "(?:(?:egr|purge|bypass) valve|valve|flap|shutter|wastegate|throttle plate|blend door)";
const request = new RegExp(String.raw`\b(?:I|we|the (?:technician|mechanic|scan tool|scanner)) (?:asked|commanded|requested) (?:the )?(${assembly}) (?:to )?(open|closed?|shut)\b`, "i");
const still = /\b(?:the|its) (pintle|valve|flap|shutter|rod|plate|door) (never (?:budged|moved)|did(?:n['’]t| not) (?:budge|move)|stayed (?:still|put)|remained stationary)\b/gi;
const qualifiers = /\b(?:if|possibly|maybe|might|could|should|would|never|not|cannot|no|didn['’]t|couldn['’]t|wasn['’]t|another|different|previous|earlier|later|other|without|before|afterward|following day|next day|repeat|first sample|at first|initially|intermittent\w*|until|obscured|blocked view|out of focus|lost sight|except|but|briefly|then|instead|separately|pretend\w*|simulat\w*)\b/i;
const viewing = /\b(?:(?:look(?:ed|ing)|watch(?:ed|ing)|inspect(?:ed|ing)) (?:through|with|using) (?:an? |the |my )?(?:borescope|inspection camera)|(?:I|we|the mechanic|the technician) (?:watched|visually observed) (?:the|its) (?:pintle|valve|flap|shutter|rod|plate|door)\b)/i;
const fullInterval = /\b(?:throughout|(?:for|during) (?:the|that|this) (?:whole|entire|full)) (?:the |that |this )?(?:cycle|sweep|test|command|stroke)\b/i;

export function observedStationaryTravel(report: string) {
  // A comma/while can bind the two observations explicitly within one sentence.
  const statements = report.split(/[.!;]+\s*|,?\s+while\s+|,\s+(?=(?:I|we) (?:watched|looked|inspected)\b)/i).filter(Boolean);
  if (statements.length !== 2 || hasConflictingEventLabels(report)) return;
  const [first, second] = statements;
  const [command, view] = request.test(first) ? [first, second] : [second, first];
  if (command === second && !/\bwhile\b/i.test(report)) return;
  const target = request.exec(command);
  if (!target || qualifiers.test(command) || /\b(?:and|but|or|before|after)\b/i.test(command)) return;
  const findings = [...view.matchAll(still)];
  if (findings.length !== 1 || !viewing.test(view) || !fullInterval.test(view)) return;
  const [finding] = findings;
  if (qualifiers.test(view.replace(finding[2], "")) || /\b(?:display|screen|scan tool|pid|video replay|yesterday|today|bank|sticking intermittently)\b/i.test(view)) return;
  const part = target[1].toLowerCase(), member = finding[1].toLowerCase();
  const samePart = part === member || part.endsWith(" " + member);
  if (!samePart && !(member === "pintle" && part.endsWith("valve")) && !(member === "rod" && part === "wastegate")) return;
  return { part, member, target: /^open$/i.test(target[2]) ? "open" : "closed" };
}

const eventLabel = /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\b(yesterday|today)\b|\b(?:run|test|sweep)\s*#?\s*(\d+)\b/gi;
const commandRecord = /\b(?:recorded|logged|captured) (?:the |a |its )?(?:opening |closing )?(?:command|request)\b/i;
const responseRecord = /\b(?:(?:saw|watched|observed) (?:the |a |its )?[\w-]+ (?:hit|reach|move|open|close)|(?:recorded|logged|captured) (?:the |its )?(?:actual |measured )?(?:travel|position|movement))\b/i;

function labelFor(statement: string) {
  const labels = [...statement.matchAll(eventLabel)];
  if (labels.length !== 1) return;
  const [, weekday, relativeDay, run] = labels[0];
  if (run) return { kind: "run", value: Number(run) };
  return { kind: weekday ? "weekday" : "relativeDay", value: (weekday ?? relativeDay).toLowerCase() };
}

export function hasConflictingEventLabels(report: string) {
  return new Set(Array.from(report.matchAll(eventLabel), m => (m[1] ?? m[2] ?? Number(m[3])).toString().toLowerCase())).size > 1;
}

export function timingAcrossCaptures(report: string) {
  const clauses = report.split(/[.!;]+\s*|,?\s+(?:but|and)\s+/i).filter(Boolean);
  if (clauses.length !== 2 || /\b(?:continuous|midnight|overnight|synchroniz\w*|aligned|if|would|might|not|never|didn['’]t)\b/i.test(report)) return;
  const commands = clauses.filter(text => commandRecord.test(text) && !responseRecord.test(text));
  const responses = clauses.filter(text => responseRecord.test(text) && !commandRecord.test(text));
  if (commands.length !== 1 || responses.length !== 1) return;
  const command = labelFor(commands[0]), response = labelFor(responses[0]);
  if (command && response && command.kind === response.kind && command.value !== response.value) return command.kind === "run" ? "run" : "day";
}
