import { workshopReport } from "./workshop-report";
import { changedConditionAxes, conditions } from "./substitution-conditions";
import { comparisonRecord } from "./comparison-record";

// Only report insufficiency when a comparison has a specific demonstrable
// gap. No conclusion from the absence of an adapter match.
export function comparisonObligation(turns: readonly string[]) {
  const packet = comparisonRecord(turns);
  if (!packet) return;
  const objective = packet.requests.join(" ");
  if (!/\b(?:cause|fault\w*|infer|conclu\w*|prove|establish|justify|locali[sz]\w*|isolate|evidence|support|tell|confirm|rule out|distinguish|blame|diagnos\w*|defect\w*|failed|failure|enough|decide)\b/i.test(objective) ||
    /\b(?:how (?:to|much|many)|procedure|calculate|repair|drive|buy|install|part number|specification|order|safe|bypass)\b/i.test(objective)) return;
  const clauses = packet.reports.flatMap(workshopReport);
  if (clauses.some(c => c.role !== "observation")) return;
  const records = clauses.map(c => c.text);
  const text = records.join(". ");
  if (/\b(?:other vehicle|unrelated|another car|instead of|hypothetical|proposed|predicted|not performed|never performed|not done)\b/.test(text)) return;
  const exchange = records.map((c,i) => /\b(?:interchanged|swapped|traded|exchanged|transposed|cross-swapped|switched places|changed places)\b/.test(c) ? i : -1).filter(i=>i>=0);
  if (exchange.length === 1 && exchange[0] > 0 && exchange[0] < records.length-1) {
    const before = conditions(records.slice(0,exchange[0]).join(". "));
    const after = conditions(records.slice(exchange[0]+1).join(". "));
    if (!before || !after) return;
    const changed = changedConditionAxes(records.slice(0,exchange[0]).join(". "), records.slice(exchange[0]+1).join(". "));
    if (changed.length) return {
      title:"The exchange and operating point both changed",
      detail:"The pre- and post-exchange records differ in " + changed.join(", ") + ". A change in response could follow the test conditions. This cannot isolate the transferred item from its original location or establish a failed part.",
      nextChecks:["Compare both locations before and after the documented exchange at matched " + changed.join(", ") + " with other conditions held fixed."],
    };
  }
  const command = /\b(?:command(?:ed)?|request(?:ed)?|setpoint|target position)\b/;
  const actual = /\b(?:travel|stroke|movement|motion|displacement|rotation|actual position|angle)\b/;
  const missing = /\b(?:not (?:recorded|logged|observed|measured|checked|captured|documented|monitored)|unmeasured|unobserved|unrecorded|missing|unknown|no (?:independent|direct|physical|actual|visual)|nobody (?:observed|watched|measured)|without (?:measuring|observing|checking))\b/;
  const absent = (role:RegExp) => records.some(c => role.test(c) && missing.test(c));
  if (command.test(text) && absent(actual) && !records.some(c => !missing.test(c) &&
    /\b(?:moved|rotated|stationary|observed|witness|camera|visually|stayed|physical|travelled|traveled)\b/.test(c)) &&
    !/\b(?:pressure|hydraulic|second (?:event|command)|different (?:test|event))\b/.test(text)) return {
    title:"The requested state lacks a physical observation",
    detail:"A command describes intended operation. The record explicitly lacks an independent measurement of actual movement. A target, acknowledgement or feedback value alone cannot establish travel or identify a defective component.",
    nextChecks:["Compare independent physical travel with position feedback and the delivered input under the same command, load and time window."],
  };
  if (/\b(?:pressure|hydraulic)\b/.test(text) && /\b(?:plugged|blocked|capped|dead[- ]?head\w*|closed outlet|no flow|zero flow)\b/.test(text) &&
    /\b(?:load\w*|actuator|cylinder|travel|stroke)\b/.test(text) && absent(/\b(?:ports?|inlet|outlet|return|actuator|cylinder|chambers?)\b/)) return {
    title:"The supply test does not establish available force under load",
    detail:"A blocked or zero-flow supply reading does not establish the pressure acting across the driven member during motion demand. Low delivered pressure, opposing pressure or a mechanical load remain possible. A jam is not established.",
    nextChecks:["Obtain synchronized inlet and return pressures at the actuator under that command and load, effective areas and actual travel. Compare the net available force with the resisting load."],
  };
}
