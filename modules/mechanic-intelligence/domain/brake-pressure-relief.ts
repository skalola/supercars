import { brakeSources } from "./brake-sources";
import type { ConsumerGuidance } from "./consumer-guidance";
import { interventionResult } from "./intervention-result";
import { workshopReport } from "./workshop-report";

const sources = [brakeSources.raybestosHoseRestriction, brakeSources.centricBrakeDrag].map(s => ({ label: s.title, href: s.href }));
const corner = "(?:left|right)[ -](?:front|rear)|(?:front|rear)[ -](?:left|right)";
const releasedPedal = "(?:after (?:the (?:brake )?pedal was released|pedal release)|with (?:the )?(?:brake )?pedal released)";
const baseline = new RegExp(`^(?:${releasedPedal},? )?(?:the )?(${corner}) (?:brake|wheel) (?:stayed tight|remained tight|still dragged|was dragging|was binding|still bound)(?: on (?:the |a )?(?:shop )?lift)?(?: ${releasedPedal})?$`);
const bleeder = "(?:bleeder(?: screw| valve)?|bleed (?:screw|nipple))";
const opened = new RegExp(`^(?:(?:the shop|the tech(?:nician)?|the mechanic|we|i) (?:opened|cracked(?: open)?) )(?:(?:that|the same) caliper's ${bleeder}|(?:the )?(${corner})(?: caliper's)? ${bleeder})$`);
const outcome = new RegExp(`^(?:(?:that|the same|the) wheel|it|(?:the )?(${corner}) wheel) (immediately (?:turned|spun|rotated|rolled) freely|(?:turned|spun|rotated|rolled) freely immediately|freed (?:up )?immediately|turned freely later|freed up later|still dragged|remained tight|stayed tight)$`);
const otherWork = /^(?:(?:we|the shop|the technician) )?(?:also )?(?:freed|lubricated|moved|cleaned) (?:the |that caliper's )?(?:slider|slide pins?|pads?)$/;
const ask = /^(?:what (?:does|did) (?:this|that|the (?:check|test)) (?:show|mean|tell us)|(?:does|did|can|could) (?:this|that|it|the (?:check|test)) (?:distinguish|identify|isolate|prove|explain|confirm|show)\b[^?]*|(?:is|was) (?:the |this )?(?:hose|slider|caliper) (?:bad|at fault|seized))\?$/;

function wheel(location: string) {
  const words = location.split(/[ -]/);
  return /^(?:front|rear)$/.test(words[0]) ? words.reverse().join(" ") : words.join(" ");
}

export function brakePressureRelief(report: string, question: string, updates: readonly string[]): ConsumerGuidance | undefined {
  if (!/\b(?:bleeder|bleed screw|bleed nipple)\b/.test(report) || !ask.test(question)) return;
  const statements = workshopReport(report);
  if (statements.some(s => s.role !== "observation")) return;
  const first = statements.shift()?.text ?? "";
  const initial = baseline.exec(first);
  if (!initial || !new RegExp(releasedPedal).test(first)) return;
  const affected = wheel(initial[1]);
  const fields = statements.flatMap(s => s.text.split(/,? and (?:then )?|, then /));
  const action = opened.exec(fields.shift() ?? "");
  if (!action) return;
  let openedAt = action[1] ? wheel(action[1]) : affected;
  const changes = ["bleeder opened"];
  if (otherWork.test(fields[0] ?? "")) changes.push(fields.shift()!);
  if (fields.length > 1 || updates.length > 1) return;
  let reading = fields.length ? outcome.exec(fields[0]) : null;
  if (fields.length && !reading) return;
  if (updates.length) {
    const wrongWheel = openedAt !== affected || (reading?.[1] && wheel(reading[1]) !== affected);
    if (wrongWheel) {
      // A new test at the originally affected wheel needs its own completed
      // relief action and observation; a bare "it freed up" is ambiguous.
      const [retest, result, extra] = updates[0].split(/,? and (?:then )?|, then /);
      const matched = opened.exec(retest);
      if (extra || !matched?.[1] || wheel(matched[1]) !== affected || !result) return;
      openedAt = affected;
      changes.splice(1);
      reading = outcome.exec(result);
    } else {
      if (reading && !reading[2].endsWith("later")) return;
      reading = outcome.exec(updates[0]);
    }
    if (!reading) return;
  }
  const base = { topic: "MEASUREMENT", urgency: "UNDETERMINED", sources } as const;
  if (openedAt !== affected) return { ...base, title: "Compare the same brake",
    detail: `The drag was at the ${affected}, but the opened bleeder was at the ${openedAt}.`,
    question: `What did the shop observe at the ${affected} wheel when pressure was relieved at that caliper?` };
  const location = reading && reading[1] ? wheel(reading[1]) : openedAt;
  if (reading?.[2].endsWith("later") && location === affected) return { ...base, title: "Confirm when the brake released",
    detail: `The ${affected} wheel was free later. Its immediate response to the pressure check is unknown.`,
    question: "Did that wheel free up immediately when the bleeder was opened, or was it still dragging then?" };
  const result = interventionResult([affected], changes, reading ? { location, changed: /immediately/.test(reading[2]) } : undefined);
  if (result === "missing" || result === "different-location") return { ...base, title: "Check the response at the dragging wheel",
    detail: result === "missing" ? `The shop opened the bleeder at the dragging ${affected} brake.` : `The reported wheel response was at the ${location}, while the bleeder was opened at the ${affected}.`,
    question: `Did the ${affected} wheel turn freely immediately or stay tight when the shop opened that bleeder?` };
  if (result === "multiple-changes") return { ...base, title: "Separate hydraulic relief from caliper work",
    detail: `The ${affected} wheel freed up after both pressure relief and mechanical work. Either could have changed the drag. A shop comparison that changes one condition at a time is needed before choosing parts.` };
  if (result === "unchanged") return { ...base, title: "Drag persisted during the bleeder check",
    detail: `The ${affected} wheel remained tight. Have the shop verify that caliper pressure actually fell. If it did, inspect the slides, pads and piston for binding. Continued drag alone does not identify a seized slider.` };
  return { ...base, title: "Check why hydraulic pressure remained at the caliper",
    detail: `The ${affected} wheel freed immediately when the shop opened its bleeder with the pedal released. That supports trapped hydraulic pressure contributing to the drag. A restricted hose and pressure retained farther upstream can both produce this response. Have the shop compare pressure release across the hose using the vehicle's service procedure before selecting a part.` };
}
