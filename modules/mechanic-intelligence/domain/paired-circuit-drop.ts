import { loadedPathPrinciple } from "./circuit-principle";
import { amperesFromReading, measuredCurrent, measuredDrop } from "./circuit-reading-units";
import { voltsFromReading } from "./voltage-reading";

const device = "(?:blower(?: motor)?|headlamp|headlight|fuel pump|cooling fan|wiper motor|washer pump|starter)";
const section = "(?:cable|wire|path|strap|connection)";
const path = `(?<device>${device}) (?<side>ground|return|negative|feed|supply|positive) (?<section>${section})`;
const writer = "(?:we|i|the shop|the technician) (?:measured|recorded|read)";
const load = `(?: at ${measuredCurrent}| with (?:the )?(?<loadDevice>${device}) (?<state>unplugged|disconnected|off|commanded on|switched on))?`;
const named = new RegExp(`^${writer} ${measuredDrop} across the (?:${path}|same (?<sameSection>${section}))${load}$`, "i");
const repeated = new RegExp(`^(?:on|across) the same (?<sameSection>${section}),? ${writer} ${measuredDrop}${load}$`, "i");
const repair = /^(?:we|i|the shop|the technician) (?:cleaned|reseated|tightened|replaced) (?:the |a )?(?:(?:ground|feed|return|positive|negative) )?(?:terminal|connector|connection|lug)$/;
const repairTiming = /^(before|after) (cleaning|reseating|tightening|replacing) (?:the ((?:(?:feed|ground|return|positive|negative) )?(?:terminal|connector|connection|lug))|(it)), (.+)$/;
const currentReply = new RegExp(`^(?:(?:the )?(?<phase>first|second) (?:reading|test|sample)(?: was)?(?: at)? )?${measuredCurrent}$`, "i");
const fmt = (n: number) => String(Number(n.toPrecision(4)));
type Endpoints = { device: string; side: "feed" | "return"; section: string; label: string };
type Sample = {
  path: Endpoints; volts: number; amps?: number; commandOnly: boolean;
  timing?: { phase: string; work: string; target?: string };
};

function sample(line: string, previous?: Endpoints): Sample | undefined {
  const dated = repairTiming.exec(line);
  const statement = dated?.[5] ?? line;
  const fields = (named.exec(statement) ?? repeated.exec(statement))?.groups;
  if (!fields) return;
  const { device, side, section, sameSection, drop, loadDevice, state } = fields;
  const path: Endpoints | undefined = device ? {
    device, side: /ground|return|negative/.test(side) ? "return" : "feed", section, label: `${device} ${side} ${section}`,
  } : previous && (sameSection === previous.section || sameSection === "path") ? previous : undefined;
  if (!path || (loadDevice && loadDevice !== path.device)) return;
  const volts = voltsFromReading(drop);
  const commandOnly = state === "commanded on" || state === "switched on";
  const amps = state && !commandOnly ? 0 : amperesFromReading(fields.amps, fields.unit);
  if (!Number.isFinite(volts) || volts > 18 || (amps !== undefined && !Number.isFinite(amps))) return;
  return { path, volts, amps, commandOnly, timing: dated ? { phase: dated[1], work: dated[2], target: dated[3] } : undefined };
}

const namedSection = new RegExp(`\\bacross the ${path}\\b`, "i");
const generalFinding = /^(?:what (?:can (?:we|i) conclude|does (?:this|that) (?:tell (?:me|us)|show|mean|prove))|(?:which|what) check would establish what changed)\??$/;
const changeQuestion = /\b(?:compar\w*|prov\w*|confirm\w*|show\w*|establish\w*|improv\w*|chang\w*|higher|lower|worse|better|same|worked)\b/;
const comparisonSubject = /\b(?:readings?|drops?|loss|resistance|repair|cleaning|connection|connector|terminal)\b/;

export function isPairedCircuitInquiry(report: string, question: string) {
  return namedSection.test(report) && (generalFinding.test(question)
    || (/^(?:does|did|can|could|what|is|has|how)\b/.test(question) && changeQuestion.test(question) && comparisonSubject.test(question)
      && !/\b(?:part number|torque|cost|fuse|specification|maximum|permissible|limit|replace|safe)\b/.test(question)));
}

function sameEndpoints(a: Endpoints, b: Endpoints) {
  return a.device === b.device && a.side === b.side && a.section === b.section;
}

export function pairedCircuitDrop(statements: string[], replyStarts: ReadonlySet<number>) {
  const samples: Sample[] = [];
  let connectionWork = false;
  let loadedRetest: Sample | undefined;
  for (const [index, line] of statements.entries()) {
    const reading = sample(line, samples[0]?.path);
    if (reading && samples.length < 2) {
      samples.push(reading);
      continue;
    }
    if (reading && replyStarts.has(index) && !loadedRetest && !reading.timing && reading.amps && samples.some(s => s.amps === 0)
      && samples.every(s => sameEndpoints(s.path, reading.path))) {
      loadedRetest = reading;
      continue;
    }
    if (repair.test(line) && samples.length === 1) {
      connectionWork = true;
      continue;
    }
    // A bare current can answer only the one outstanding measurement question.
    const reply = replyStarts.has(index) && currentReply.exec(line)?.groups;
    if (!reply || samples.length !== 2) return;
    const pending = samples.filter(s => s.amps === undefined);
    const ordered = samples[0].timing?.phase === "after" && samples[1].timing?.phase === "before"
      ? [samples[1], samples[0]] : samples;
    const target = reply.phase ? ordered[reply.phase === "first" ? 0 : 1] : pending.length === 1 ? pending[0] : undefined;
    const amps = amperesFromReading(reply.amps, reply.unit);
    if (!target || target.amps !== undefined || !Number.isFinite(amps)) return;
    target.amps = amps;
  }
  if (samples.length !== 2) return;
  let [first, second] = samples;
  const { source } = loadedPathPrinciple;
  const sources = [{ label: source.title, href: source.href }];
  if (first.timing || second.timing) {
    const a = first.timing, b = second.timing;
    if (connectionWork || !a || !b || a.work !== b.work || a.phase === b.phase || !a.target
      || (b.target && a.target !== b.target)) return {
      title: "Identify the before-and-after measurements", detail: "The measurements do not clearly bracket one connection repair.",
      question: "Which voltage drop and branch current were recorded before and after the same connection work?", sources };
    connectionWork = true;
    if (a.phase === "after") [first, second] = [second, first];
  }
  const description = (s: Sample) => `${fmt(s.volts)} V${s.amps === undefined ? "" : s.amps === 0 ? " unloaded" : ` at ${fmt(s.amps)} A`}`;
  if (!sameEndpoints(first.path, second.path)) return {
    title: "Compare the same electrical path",
    detail: `The first measurement was ${description(first)} across the ${first.path.label}. The second was ${description(second)} across the ${second.path.label}. These readings span different test points.`,
    question: "What drops were recorded across the same two endpoints at the specified operating load?", sources };
  const detail = `Across the ${first.path.label}, the first reading was ${description(first)} and the second was ${description(second)}.`;
  if (loadedRetest) return {
    title: "Use the loaded retest to assess the path",
    detail: detail + ` The retest on the same path was ${description(loadedRetest)}. Compare this loaded result with the vehicle limit at that current. The original unloaded sample still cannot establish path resistance.`, sources };
  if (first.amps === 0 || second.amps === 0) return {
    title: "An unloaded reading cannot verify the connection",
    detail: detail + " Without branch current, the drop cannot establish how much resistance the path presents under load.",
    question: "What voltage drop does the same path show at the specified operating current?", sources };
  if (first.amps === undefined || second.amps === undefined) {
    const command = (first.commandOnly && first.amps === undefined) || (second.commandOnly && second.amps === undefined);
    const which = first.amps === undefined ? second.amps === undefined ? "each" : "the first" : "the second";
    return { title: "Check branch current before comparing the drops", detail: detail + (command ? " The on command does not establish how much branch current flowed." : " Voltage loss depends on both current and path resistance."),
      question: `What branch current was measured during ${which} reading?`, sources };
  }
  // V/I describes the path at each measured operating point, not a component rating.
  const a = 1000 * first.volts / first.amps;
  const b = 1000 * second.volts / second.amps;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return;
  const trend = fmt(a) === fmt(b) ? "the same" : b < a ? "lower" : "higher";
  const current = first.amps === second.amps ? "at the same current" : "at different currents";
  return { title: `The measured path resistance was ${trend}`,
    detail: `${detail} Dividing each drop by its branch current gives approximately ${fmt(a)} mΩ and ${fmt(b)} mΩ, respectively. The path shows ${trend} effective resistance ${current}${connectionWork ? " after the connection work" : ""}. Verify voltage drop against the vehicle specification at its prescribed load before judging serviceability.`, sources };
}
