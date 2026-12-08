import { pendingWorkshopAction } from "./workshop-action";

// Decode a workshop move only when its endpoints and direction are explicit.
// A one-way move, or a pair of labels on a worksheet, is not a reciprocal swap.
const position = "(lf|fl|rf|fr)";
const subject = "(?:(?:the shop|shop|we|i|they) )?";
const move = new RegExp("^" + subject + "(?:put |moved |fitted )?" + position + " (?:on|to|onto|->|→) " + position + "$");
const swap = new RegExp("^" + subject + "(?:swapped|crossed|exchanged|interchanged) " + position + "(?: (?:with |and |for )?| */ *)" + position + "$");
const doubleArrow = new RegExp("^" + position + " (?:↔|<->) " + position + "$");
const listed = new RegExp("^(?:positions?[: ]+|worksheet[: ]+)?" + position + " */ *" + position + "$");
const side = (label: string) => label.includes("l") ? "left" : "right";

export function frontWheelMove(text: string) {
  const line = text.replace(/^(?:wheel (?:change|exchange)|completed move|wheels moved):\s*/, "").replace(/(<->|->|↔|→)/g, " $1 ").replace(/\s+/g, " ").trim();
  if (/^(?:the |both |the two )?front (?:wheel assemblies|wheels|tires|tyres) (?:traded|swapped|exchanged|switched) (?:places|positions|sides)$/.test(line)) return "exchange";
  if (/^(?:(?:we|i|the shop) )?moved (?:both |the (?:two )?)front (?:wheel assemblies|wheels|tires|tyres) (?:left to right|side[- ]to[- ]side)(?: (?:in|using) (?:an approved|a permitted) test)?$/.test(line)) return "exchange";
  const pair = swap.exec(line) ?? doubleArrow.exec(line);
  if (pair && side(pair[1]) !== side(pair[2])) return "exchange";
  const labels = listed.exec(line);
  if (labels && side(labels[1]) !== side(labels[2])) return "listed";
  const moves = line.split(/,? and |, */).map(clause => move.exec(clause));
  if (moves.length > 2 || moves.some(m => !m || side(m[1]) === side(m[2]))) return;
  if (moves.length === 1 && moves[0]) return side(moves[0][1]);
  const [first, second] = moves;
  if (first && second && side(first[1]) === side(second[2]) && side(first[2]) === side(second[1])) return "exchange";
}

export function plannedFrontExchange(text: string) {
  const pending = pendingWorkshopAction(text);
  if (!pending) return;
  const normalized = pending.action.replace(/^(?:swap(?:ping)?|exchang(?:e|ing)|cross(?:ing)?|interchang(?:e|ing)|switch(?:ing)?) /, "swapped ");
  if (frontWheelMove(normalized) === "exchange"
    || /^swapped (?:the )?(?:two |both )?front (?:wheels|tires|tyres)(?: side[- ]to[- ]side| with each other)?$/.test(normalized)
    || /^(?:a |the )?front (?:wheel|tire|tyre) (?:exchange|swap)(?: side[- ]to[- ]side)?$/.test(normalized)) return pending.status;
}

export function billedRotation(line: string) {
  return /^(?:(?:my|our|the) (?:invoice|bill|receipt) (?:has a charge for|lists|shows|says|reads)|(?:we were|i was) (?:charged|billed) for) (?:a )?(?:wheel|tyre|tire) rotation(?: only)?$/.test(line);
}

export function wheelPositionRecord(report: string) {
  return /\b(?:wheel|tyre|tire) rotation\b/.test(report) && /\b(?:invoice|bill|receipt|billed|charged)\b/.test(report);
}

export function datedExchangeDocument(action: string) {
  return /^(?:(?:the|my|our) (?:invoice|receipt|work order|ticket) for (?:a |the )?front (?:wheel|tyre|tire) (?:exchange|swap) was (?:printed|issued|signed|written)|(?:we|i|the shop) (?:printed|issued|signed) (?:the|an?) (?:invoice|receipt|work order) for (?:a |the )?front (?:wheel|tyre|tire) (?:exchange|swap))$/.test(action);
}
