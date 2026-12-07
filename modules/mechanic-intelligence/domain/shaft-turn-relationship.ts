import { numeral } from "./measurement-quantity";

// Each role stays attached to its own shaft throughout the relation and the measurement.
const shaft = "(?:input(?: shaft)?|output(?: shaft)?|axle shaft|wheel|drive ?shaft|pinion(?: shaft)?|carrier(?: shaft)?|camshaft|crankshaft)";
const role = (text: string) => text.toLowerCase().replace(/s$/, "").replace(/^(input|output|carrier|pinion) shaft$/, "$1").replace("drive shaft", "driveshaft");
const numberWords: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const count = `(?:${numeral}|${Object.keys(numberWords).join("|")})`;
const relation = new RegExp(String.raw`^(?:(?:in|on|with) (?:a |the )?fixed (?:gear pair|gearset|ratio)[, ]+)?(?:the )?(${shaft}) (?:turns|rotates) (${count}) (?:times|turns|revolutions) (?:per|for (?:each|every)) (?:one |single )?(${shaft}) (?:turn|revolution)$`, "i");
const measured = new RegExp(String.raw`^(?:the |both )?(${shaft}s?) (?:both |each )?(?:runs?|turns?|rotates?|spins?|is|are)(?: together)? (?:at )?(${numeral})\s*rpm$`, "i");
const requested = new RegExp(String.raw`^(?:what(?: is|'s)?|find|calculate|compute) (?:the )?(${shaft}) (?:speed|rpm)(?: (?:follows|results)(?: from (?:this|the) ratio)?)?\?$`, "i");

export function shaftTurnRelationship(report: string) {
  const m = relation.exec(report);
  if (!m) return;
  const numerator = role(m[1]), denominator = role(m[3]);
  const rate = numberWords[m[2].toLowerCase()] ?? Number(m[2].replaceAll(",", ""));
  if (numerator !== denominator && rate > 0 && Number.isFinite(rate)) return { numerator, denominator, rate };
}

// Counts over one common interval have the same ratio as angular speeds.
const speedRole = "(driving|driven|input|output)";
const counted = new RegExp(String.raw`^(?:the )?${speedRole} shaft (?:completes|makes|turns|rotates) (${count})(?: (turns|revolutions))?$`, "i");
const ratioRequest = new RegExp(String.raw`^(?:what is|calculate|find) (?:the )?${speedRole}(?: shaft)?[- ]to[- ]${speedRole}(?: shaft)? (?:speed )?ratio[?.]?$`, "i");
function measuredTurnRatio(report: string, question: string) {
  const requestedRoles = ratioRequest.exec(question);
  const sameInterval = / (?:in|over|during) the same (?:interval|period|time window)$/.exec(report);
  if (!requestedRoles || !sameInterval || requestedRoles[1] === requestedRoles[2]) return;
  const pair = report.slice(0, sameInterval.index).split(/ while | and /);
  if (pair.length !== 2) return;
  if (!pair.some(item => / (?:turns|revolutions)$/.test(item))) return;
  const counts = new Map<string,number>();
  for (const item of pair) {
    const reading = counted.exec(item);
    if (!reading) return;
    counts.set(reading[1], numberWords[reading[2]] ?? Number(reading[2].replaceAll(",", "")));
  }
  const a = counts.get(requestedRoles[1]), b = counts.get(requestedRoles[2]);
  if (a === undefined || b === undefined || b <= 0 || a < 0 || !Number.isFinite(a/b)) return;
  const title = Number((a/b).toPrecision(9)) + ":1";
  return {title, detail:`The ${requestedRoles[1]} shaft completed ${a} turns and the ${requestedRoles[2]} shaft completed ${b} in the same interval. Their mean speed ratio is ${title}.`, equivalentAnswers:[title]};
}

export function linkedShaftSpeed(report: string, question: string) {
  const fromCounts = measuredTurnRatio(report, question);
  if (fromCounts) return fromCounts;
  const target = requested.exec(question);
  if (!target) return;
  const clauses = report.split(/\.\s+|;\s*/);
  if (clauses.length !== 2) return;
  for (const [i, clause] of clauses.entries()) {
    const ratio = shaftTurnRelationship(clause);
    const reading = measured.exec(clauses[1 - i]);
    if (!ratio || !reading) continue;
    const from = role(reading[1]), to = role(target[1]);
    const rpm = Number(reading[2].replaceAll(",", ""));
    const forward = from === ratio.denominator && to === ratio.numerator;
    if (!forward && !(from === ratio.numerator && to === ratio.denominator)) return;
    const speed = forward ? rpm * ratio.rate : rpm / ratio.rate;
    if (!Number.isFinite(speed) || rpm < 0) return;
    const title = `${Number(speed.toPrecision(9))} rpm`;
    return { title, detail: `The ${ratio.numerator} turns ${ratio.rate} times per ${ratio.denominator} revolution. At ${rpm} rpm on the ${from}, ${forward ? "multiply" : "divide"} by ${ratio.rate} for the ${to} speed.`, equivalentAnswers: [title] };
  }
}
