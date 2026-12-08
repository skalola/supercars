import { separateReadingContext } from "./workshop-reading-context";
import type { ConsumerGuidance } from "./consumer-guidance";

type Reply = Pick<ConsumerGuidance, "title" | "detail" | "question">;
const shared = /^two equal (\d+)[ -]revolution windows (?:were )?(?:logged|recorded) on the same cylinder at the same (?:load and speed|speed and load)\. (?:it|the cylinder) (?:recorded|had) (\d+) misfires in the first window and (\d+)(?: misfires)? in the second(?: window)?$/;
// A repeated unit may be elided after "then" only for the same cylinder,
// count and exposure on both sides, under explicitly matched conditions.
const sequential = /^(?:one|the same|a single) cylinder (?:had|logged|recorded) (\d+) (?:misfires|misses) (?:in|over) (\d+) (?:crank(?:shaft)? )?(?:revolutions|revs)(?: before (?:an? |the )?(?:adjustment|repair))?,? then (\d+)(?: misfires| misses)? (?:in|over) (?:(\d+)(?: (?:crank(?:shaft)? )?(?:revolutions|revs))?|(?:a|the) second window) at the same (?:speed and load|load and speed)$/;
// Bind each count and exposure to its named window, regardless of reporting order.
const matchedConditions = /^for the same cylinder at the same (?:speed and load|load and speed), /;
const windowReading = /^(?:the )?(first|second)(?: window)? (?:recorded|had|logged) (\d+) misfires in (\d+) revolutions$/;
function readLabeledWindows(report: string) {
  if (!matchedConditions.test(report)) return;
  const fields = report.replace(matchedConditions, "").split(/ and |;\s*/);
  if (fields.length !== 2) return;
  const a = windowReading.exec(fields[0]), b = windowReading.exec(fields[1]);
  if (!a || !b || a[1] === b[1]) return;
  const [first, second] = a[1] === "first" ? [a, b] : [b, a];
  return [first[2], first[3], second[2], second[3]];
}
const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const count = `(\\d+|${words.join("|")})`;
const numberedWindow = new RegExp(String.raw`^(?:cyl(?:inder)?\s*#?\s*(\d+) (?:counted|recorded|logged|had) )?${count}(?: (miss(?:es)?|misfires?))? (?:in|over) (?:its |the )?(?:(first|second|next) )?${count} (?:crank(?:shaft)? )?(?:turns|revs|revolutions)$`);
const matchedOperation = /^(?:at (?:the )?same (?:load and (?:rpm|speed)|(?:rpm|speed) and load)|load and (?:rpm|engine speed|speed) (?:stayed|remained) (?:steady|constant))$/;
function integer(text: string) {
  return /^\d+$/.test(text) ? text : String(words.indexOf(text));
}

type NumberedWindows = { values: string[]; sameConditions: boolean; cylinder: string } | { clarification: Reply };
function readNumberedWindows(report: string): NumberedWindows | undefined {
  if (!/\bcyl(?:inder)?\s*#?\s*\d+/.test(report)) return;
  let sameConditions = false, cylinder: string | undefined, counterTrend: string | undefined;
  const windows: { count: string; turns: string; position?: string }[] = [];
  for (const sentence of report.split(/\.\s+|;\s*|,\s+/)) {
    if (matchedOperation.test(sentence) && !sameConditions) { sameConditions = true; continue; }
    const trend = /^the (?:misfire )?counter (?:went (up|down)|(rose|fell))$/.exec(sentence);
    if (trend && !counterTrend) { counterTrend = trend[1] ?? trend[2]; continue; }
    for (const field of sentence.split(/ and | then /)) {
      const hit = numberedWindow.exec(field);
      if (!hit || (!cylinder && (!hit[1] || !hit[3]))) return;
      if (hit[1] && cylinder && cylinder !== hit[1]) return { clarification: {
        title: "Compare two windows on the same cylinder", detail: `These readings refer to cylinders ${cylinder} and ${hit[1]}.`,
        question: "What were the misfire count and crank revolutions for a second window on the cylinder you want to compare?" } };
      cylinder = hit[1] ?? cylinder;
      windows.push({ count: integer(hit[2]), turns: integer(hit[5]), position: hit[4] });
    }
  }
  if (windows.length !== 2 || !cylinder) return;
  // Without ordered windows an unlabeled count could belong to a different interval.
  const first = windows.find(w => w.position === "first");
  const next = windows.find(w => w.position === "second" || w.position === "next");
  if (!first || !next) return;
  if (counterTrend && ((counterTrend === "up" || counterTrend === "rose") ? Number(next.count) <= Number(first.count) : Number(next.count) >= Number(first.count))) return;
  return { values: [first.count, first.turns, next.count, next.turns], sameConditions, cylinder };
}

const exposure = /^(?:(?:the )?second (?:window|interval) (?:covered|had|was|lasted) )?(\d+) (?:revolutions|revs)$/;
const format = (n: number) => Number(n.toPrecision(8));

// A time-normalized count can be compared across operating points. It does
// not measure the fraction of combustion opportunities that misfired.
const sameCounter = /^(?:on|for) (?:the )?same (?:warmed[- ]up |warm )?(?:bank|cylinder)(?: \d+)?,? /;
const increment = /^(?:(the misfire counter|it) (?:gained|added|recorded|logged) )?(\d+) (?:counts?|misfires?) (?:in|over) (\d+(?:\.\d+)?) (seconds?|minutes?|s|min)$/;
const operatingPoint = /\bat (idle|(?:steady )?(?:cruise|speed)|(?:steady )?\d+ rpm)\b/;
function elapsedRate(report: string, question: string) {
  if (!/\b(?:higher|lower|compare|difference)\b/.test(question) || !/per second/.test(question)) return;
  const scopedReport = report.replace(sameCounter, "");
  const fields = scopedReport.split(/\.\s+|;\s*|,? (?:and|then) /);
  if (fields.length !== 2) return;
  const windows = fields.map((field, index) => {
    const scoped = separateReadingContext(field, { point: operatingPoint });
    const label = scoped?.values.get("point");
    if (!scoped || !label) return;
    const match = increment.exec(scoped.body);
    if (!match || !Number.isSafeInteger(Number(match[2]))) return;
    // A bare second count inherits the named counter only in a coordinated
    // list. Across sentence boundaries require "it" or the counter label.
    if (!index && match[1] !== "the misfire counter" || index && !match[1] && /\.\s+|;/.test(scopedReport)) return;
    const seconds = Number(match[3]) * (match[4].startsWith("min") ? 60 : 1);
    const rate = Number(match[2]) / seconds;
    if (seconds <= 0 || !Number.isFinite(seconds) || !Number.isFinite(rate)) return;
    return { label, rate, count: match[2], seconds };
  });
  const [first, second] = windows;
  if (!first || !second || first.label === second.label) return;
  const higher = first.rate > second.rate ? first : second;
  const lower = higher === first ? second : first;
  const ranking = /\blower\b/.test(question) ? `Lower count rate at ${lower.label}` : `Higher count rate at ${higher.label}`;
  return { title: first.rate === second.rate ? "Equal counts per second" : ranking,
    detail: [first, second].map(w => `At ${w.label}, ${w.count} / ${w.seconds} s = ${format(w.rate)} counts per second.`).join(" ") + " A per-revolution comparison would also need engine revolutions in each window." };
}

export function misfireWindowRate(report: string, question: string, updates: readonly string[]): Reply | undefined {
  const timed = !updates.length && elapsedRate(report, question);
  if (timed) return timed;
  if (!/misfires per revolution|(?:misfire|miss) rate/.test(question)) return;
  const numbered = readNumberedWindows(report);
  if (numbered && "clarification" in numbered) return updates.length ? undefined : numbered.clarification;
  let windowUpdates = updates;
  if (numbered && !numbered.sameConditions) {
    if (!updates.length) return { title: "Confirm the operating conditions", detail: `Both windows identify cylinder ${numbered.cylinder}.`,
      question: "Were the two windows recorded at the same engine speed and load?" };
    const confirmation = /^(?:yes,? )?(?:at )?(?:the )?same (?:load and (?:speed|rpm)|(?:speed|rpm) and load)$/;
    if (!confirmation.test(updates[0])) return;
    windowUpdates = updates.slice(1);
  }
  const equal = shared.exec(report);
  const windows = equal ? [equal[2], equal[1], equal[3], equal[1]] : numbered?.values ?? sequential.exec(report)?.slice(1) ?? readLabeledWindows(report);
  if (!windows) return;
  const [firstCount, firstTurns, secondCount, turns] = windows;
  let secondTurns = turns;
  for (const update of windowUpdates) {
    const match = exposure.exec(update);
    if (secondTurns || !match) return;
    secondTurns = match[1];
  }
  if (![firstCount, firstTurns, secondCount, ...(secondTurns ? [secondTurns] : [])].every(n => Number.isSafeInteger(Number(n))) || !Number(firstTurns)) return;
  if (!Number(secondTurns)) return { title: "Confirm the second window length", detail: "Compare misfire counts per engine revolution for the same cylinder under the same load and speed.",
    question: "How many engine revolutions were observed in the second window?" };
  const first = Number(firstCount) / Number(firstTurns), second = Number(secondCount) / Number(secondTurns);
  const detail = `The first window recorded ${firstCount}/${firstTurns} = ${format(first)} misfires per revolution. The second recorded ${secondCount}/${secondTurns} = ${format(second)}. These rates describe the two observed windows.`;
  // Compare integer cross-products before rounding rates for display.
  const before = BigInt(firstCount) * BigInt(secondTurns);
  const after = BigInt(secondCount) * BigInt(firstTurns);
  if (before === after) return { title: "Stayed constant", detail };
  if (!first || !second) return { title: first ? "Fell to zero" : "Increased from zero", detail };
  const rising = after > before;
  const larger = rising ? after : before, smaller = rising ? before : after;
  const factor = Number(larger) / Number(smaller);
  const exactMultiple = larger % smaller === BigInt(0) ? Number(larger / smaller) : undefined;
  const multiples: Record<number, string> = { 2: "Doubled", 3: "Tripled", 4: "Quadrupled" };
  const factors: Record<number, string> = { 2: "two", 3: "three", 4: "four" };
  const title = rising ? (exactMultiple && multiples[exactMultiple]) || `Increased to ${format(factor)} times the first rate`
    : `Fell by a factor of ${(exactMultiple && factors[exactMultiple]) || format(factor)}`;
  return { title, detail };
}
