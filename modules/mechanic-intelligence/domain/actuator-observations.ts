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
const responseRecord = /\b(?:(?:saw|watched|observed|filmed) (?:the |a |its )?[\w-]+ (?:hit|reach|mov|open|clos|arriv)\w*|(?:recorded|logged|captured) (?:the |its )?(?:actual |measured )?(?:travel|position|movement))\b/i;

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

// A displayed percentage identifies a command on the tool's scale. The position
// at the start of the test must come from a separate physical observation.
export function travelFromStop(report: string) {
  const statements = report.split(/(?<=[.!;])\s+/).map(statement => statement.replace(/[.!;]+$/, "")).filter(Boolean);
  if (statements.length !== 3) return;
  const [request, initial, travel] = statements;
  const command = /^(?:(?:I|we|the shop) )?(?:commanded|requested) (?:the )?(EGR(?: valve)?|purge valve|wastegate|shutter|flap) (?:to|at) (\d{1,3}(?:\.\d+)?)\s*%$/i.exec(request);
  const stop = /^(?:the |its )?(?:little )?(plunger|pintle|valve|rod|flap|shutter) (?:was |sat )?(?:already )?(?:hard )?(?:against|at|on) (?:the |its )?(open|closed|shut) stop before (?:I |we )?(?:ran|started|starting) (?:the )?(?:test|sweep)$/i.exec(initial);
  if (!command || Number(command[2]) > 100 || !stop) return;
  const member = stop[1].toLowerCase(), assembly = command[1].toLowerCase();
  if (!(assembly === member || (/egr|valve/.test(assembly) && /^(?:plunger|pintle|valve)$/.test(member)) || (assembly === "wastegate" && member === "rod"))) return;
  const stationary = /^(it|(?:the |its )?(?:plunger|pintle|valve|rod|flap|shutter)) (?:never (?:budged|moved|twitched)|did(?:n['’]t| not) (?:budge|move|twitch)|stayed put)$/i.exec(travel);
  if (!stationary) return;
  const observed = stationary[1].toLowerCase().replace(/^(?:the|its) /, "");
  if (observed !== "it" && observed !== member) return;
  return { percent: command[2], member, stop: /^open$/i.test(stop[2]) ? "open" : "closed" };
}

export function previousDayCommand(prior: string, followUp: string) {
  // Only an adjacent, dated command without a position trace is carried forward.
  // Strip a specifically absent response, keeping any negated command intact.
  const statement = prior.replace(/\s+(?:but|and) (?:I|we) (?:didn['’]t|did not) (?:get|record|capture) (?:a |the )?position trace[.!]?$/i, "");
  const label = labelFor(statement);
  if (!commandRecord.test(statement) || !label || label.kind === "run" || responseRecord.test(statement)
    || /[?;]|\b(?:never|not|no|might|if|would|didn['’]t|continuous|overnight|other vehicle)\b/i.test(statement)) return false;
  return /^(?:the )?(?:following|next) (?:morning|day)\b/i.test(followUp)
    && responseRecord.test(followUp) && !/\b(?:not|never|might|if|would|didn['’]t|separate issue|other vehicle|continuous|replay|display|screen)\b/i.test(followUp);
}

const displayDevice = "(?:diagnostic tablet|scan tablet|scan tool|scanner|dashboard)";
const displayChannel = "(?:numbers|values|readings|data|(?:live[- ]data|pid|position) (?:plot|graph|trace))";
const displayContent = String.raw`(?:(?:the )?${displayChannel} (?:shown |displayed )?(?:on|from) (?:the |my |our )?${displayDevice}|(?:the |my |our )?${displayDevice} (?:display|screen))`;
const recording = "(?:video|recording|clip|movie|photo|picture)";
const recordedDisplay = new RegExp(String.raw`\b(?:(?:camera|phone) (?:was )?(?:pointed|aimed) at|(?:filmed|recorded|videoed)(?: only)?|${recording} (?:of|is of|shows|captures)) ${displayContent}(?: (?:the whole time|throughout))?$`, "i");

export function filmingDisplay(report: string) {
  // Match what the camera recorded. A tablet used as a camera can supply a
  // separate physical view; the hardware name alone does not identify the signal.
  const statements = report.split(/[.!;]+(?:\s+|$)/).filter(Boolean);
  const recordings = statements.filter(statement => recordedDisplay.test(statement));
  if (recordings.length !== 1 || /\b(?:never|not|might|if|would|could|didn['’]t|instead|then|afterward|direct(?:ly)? (?:observ\w*|footage|view)|both views)\b/i.test(report)) return false;
  // A companion scan readout is still the same kind of evidence.
  const scannerReport = /^(?:the |my |our )?(?:scan tool|scan tablet|scanner) (?:says|shows|reports) (?:the )?[\w-]+ (?:moved|opened|closed)$/i;
  return statements.every(statement => statement === recordings[0] || scannerReport.test(statement)
    || /^(?:the )?[\w -]{0,30}scan (?:value|reading) (?:rose|fell|changed)$/i.test(statement));
}
