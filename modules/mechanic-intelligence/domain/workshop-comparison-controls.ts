import { workshopEventOrder } from "./workshop-event-order";

const airControls = {
  "engine speed": ["engine speed", "rpm", "engine rpm"],
  "blower setting": ["blower setting", "blower speed", "cabin blower speed", "cabin fan speed"],
  "temperature setting": ["temperature setting", "temperature setpoint"],
};
const wheelControls = {
  "tire pressure": ["tire pressure", "tire pressures", "front tire pressures", "tyre pressure", "tyre pressures", "front tyre pressures"],
  "alignment": ["alignment", "front alignment", "wheel alignment"],
  "toe": ["toe", "front toe", "toe setting"],
};

type State = "changed" | "held" | "uncertain" | "outside";
const adjusted = /^(?:(?:we|i|they|the (?:shop|tech|technician)) )?(?:also )?(?:raised|increased|lowered|adjusted|changed|corrected|reset) (?:the )?(.+)$/;
const reported = /^(?:the )?(.+?) (?:also )?(?:(?:was|were) )?(changed|increased|decreased|corrected|adjusted|reset|stayed the same|remained constant|stayed constant|unchanged|did not change|didn't change)$/;
const duringTest = / (?:during (?:that|the) (?:test|run)|at the same time)$/;

// Keep every reported control. A dated repair outside the pair adds no
// confounder. Missing timing and mutually inconsistent records stay visible.
export class WorkshopComparisonControls {
  private readonly states = new Map<string, Set<State>>();
  constructor(private readonly domain: "airflow" | "wheel") {}

  record(line: string, withinComparison: boolean) {
    // A direct correction answers the outstanding question about one named control.
    const clarification = /^clarification: the (.+?) (changed|did not change) between the two observations$/.exec(line);
    if (clarification) {
      const [, name, answer] = clarification;
      if (name !== this.describe().pending) return false;
      this.states.set(name, new Set([answer === "changed" ? "changed" : "held"]));
      return true;
    }
    const { action, time } = workshopEventOrder(line);
    const bounded = duringTest.test(action);
    const body = action.replace(duringTest, "");
    const clauses = body.split(/,? and /);
    // A trailing time marker on a compound can qualify only the last verb.
    if (clauses.length > 1 && (bounded || (time && !line.endsWith(body)))) return false;
    const controls = this.domain === "airflow" ? airControls : wheelControls;
    const updates: Array<[string, State]> = [];
    for (const clause of clauses) {
      const active = adjusted.exec(clause);
      const passive = reported.exec(clause);
      const field = active?.[1] ?? passive?.[1];
      const name = field?.replace(/^both (?=(?:front )?(?:tire|tyre) pressures$)/, "");
      const key = Object.entries(controls).find(([, names]) => names.includes(name ?? ""))?.[0];
      if (!key) return false;
      const held = passive && /stayed|remained|unchanged|n't change|not change/.test(passive[2]);
      const state: State = time === "before" || time === "after" ? "outside"
        : time === "uncertain" || time === "conflicting" ? "uncertain"
        : held ? "held" : time === "between" || bounded || withinComparison ? "changed" : "uncertain";
      updates.push([key, state]);
    }
    for (const [key, state] of updates) {
      const states = this.states.get(key) ?? new Set<State>();
      states.add(state);
      this.states.set(key, states);
    }
    return true;
  }

  describe() {
    const changed: string[] = [], uncertain: string[] = [], conflicting: string[] = [];
    for (const [name, states] of this.states) {
      if (states.has("held") && states.has("changed")) conflicting.push(name);
      else if (states.has("uncertain")) uncertain.push(name);
      else if (states.has("changed")) changed.push(name);
    }
    const join = (names: string[]) => new Intl.ListFormat("en").format(names);
    const detail = [
      changed.length > 0 && `The ${join(changed)} also changed during the test.`,
      conflicting.length > 0 && `The record describes the ${join(conflicting)} as both changed and unchanged.`,
      uncertain.length > 0 && `The record is unclear about whether the ${join(uncertain)} changed between observations.`,
    ].filter(Boolean).join(" ");
    const pending = conflicting[0] ?? uncertain[0];
    const clarification = pending ? {
      question: `Did the ${pending} change between the two observations?`,
      confirmation: `clarification: the ${pending} changed between the two observations`,
      denial: `clarification: the ${pending} did not change between the two observations`,
    } : undefined;
    return { detail, pending, clarification, changed: join(changed) };
  }
}
