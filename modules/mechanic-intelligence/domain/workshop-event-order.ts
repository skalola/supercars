// One action can precede the first observation, fall between the two, or
// follow the second. "After the first" leaves the last two intervals possible.
type Position = "before" | "between" | "after";
export type EventTime = Position | "uncertain" | "conflicting";
const positions: Position[] = ["before", "between", "after"];
const unit = "(?:road test|test drive|test|run|pass|check|reading|measurement|observation)";
const units = "(?:road tests|test drives|tests|runs|passes|checks|readings|measurements|observations)";
const ordinal = "(?:first|initial|second|last|final)";
const single = "(?:(?:the|our) )?" + ordinal + " " + unit;
const both = "(?:(?:the|those|our) two |both (?:of the )?)" + units;
const anchor = "(?:" + single + "|" + both + ")";
const finished = "(?:(?:was|were|had been) (?:over|finished|complete|completed|done|recorded|taken)|(?:had )?(?:ended|finished))";
// Completion bounds follow the END of a run. Start bounds precede its
// START. Do not turn "after the second run started" into "after it ended".
const earlier = "before " + anchor + "(?: (?:began|started))?";
const later = "after " + anchor + "(?: " + finished + ")?";
const recorder = "(?:we|i|they|the (?:technician|shop|tech))";
const tookReadings = recorder + " (?:had )?(?:finished|completed|recorded|took|logged) ";
const activeBound = "(?:after|when|once) " + tookReadings + anchor;
const clause = "(?:(?:only |just |right )?(?:" + earlier + "|" + later + ")|(?:once|when) " + anchor + " " + finished
  + "|" + activeBound + "|between (?:the |our |those )?(?:two |both )?" + units + ")";
const nextBound = "(?:" + clause + "|(?:before|after) the " + ordinal + ")";
const bounds = "(" + clause + "(?:(?:,? (?:and|but) |, )" + nextBound + ")?)";
const prefix = new RegExp("^" + bounds + "[,:]? (.+)$");
const suffix = new RegExp("^(.+?)[, ]+" + bounds + "$");
const recordedFirst = new RegExp("^" + tookReadings + "(" + anchor + ") before (.+)$");
const completedFirst = new RegExp("^(" + anchor + ") " + finished + " before (.+)$");

function options(bound: string): Position[] {
  if (bound.startsWith("between ")) return ["between"];
  const earlier = /^(?:(?:only|just|right) )?before /.test(bound);
  const first = /\b(?:first|initial)\b/.test(bound);
  const second = /\b(?:second|last|final)\b/.test(bound);
  if (earlier) return second ? ["before", "between"] : ["before"];
  return first ? ["between", "after"] : ["after"];
}

type EventOrder = { action: string; time?: EventTime; bound?: "after-first" | "before-second" };

function resolve(action: string, allowed: Position[]): EventOrder {
  if (!allowed.length) return { action, time: "conflicting" };
  if (allowed.length === 1) return { action, time: allowed[0] };
  return { action, time: "uncertain", bound: allowed.includes("before") ? "before-second" : "after-first" };
}

export function workshopEventOrder(line: string): EventOrder {
  const body = line.replace(/^(?:(?:(?:work|service) )?(?:performed|completed)|completed work):\s*|^(?:the |my |our )?(?:invoice|job card|service note|work order|ticket) (?:says|states|records|notes) (?:that )?/, "");
  const reversed = completedFirst.exec(body) ?? recordedFirst.exec(body);
  if (reversed) {
    const times = options("after " + reversed[1]);
    return resolve(reversed[2], times);
  }
  const leading = prefix.exec(body);
  const trailing = suffix.exec(body);
  if (!leading && !trailing) return { action: body };
  const action = leading ? leading[2] : trailing![1];
  const boundsText = leading ? leading[1] : trailing![2];
  const constraints = boundsText.split(/,? (?:and|but) |, /).map(options);
  const allowed = positions.filter(pos => constraints.every(group => group.includes(pos)));
  return resolve(action, allowed);
}

// A single meter reading also has an end boundary. Removing the meter is
// evidence of that boundary, not evidence that the load was already operating.
const measurementEnd = "(?:the (?:reading|measurement) was (?:taken|recorded|finished)|the (?:meter|voltmeter) was (?:put away|removed|disconnected)|(?:we|i|the technician) (?:removed|disconnected|put away) the (?:meter|voltmeter))";
const leadingMeasurementEnd = new RegExp("^(?:only )?(?:after|once|when) " + measurementEnd + "[,:]? (.+)$");
const trailingMeasurementEnd = new RegExp("^(.+?)[, ]+(?:only )?(?:after|once|when) " + measurementEnd + "$");
const readingBeforeAction = new RegExp("^" + measurementEnd + " before (.+)$");

export function actionAfterMeasurement(line: string) {
  return (trailingMeasurementEnd.exec(line) ?? leadingMeasurementEnd.exec(line) ?? readingBeforeAction.exec(line))?.[1];
}
