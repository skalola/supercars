import { junctionDevice as device, commonConductor as common, returnConductor } from "./circuit-junction-layout";
import { loadedPathPrinciple } from "./circuit-principle";
import { commonSegment, currentThroughSegment } from "./junction-current";
import { readJunctionMeasurements } from "./junction-measurements";

const requestedBranch = new RegExp(`\\b(${device}) branch\\b`);
const requestedCommon = new RegExp(`\\b(${common})\\b`);
const requestedWire = new RegExp(`\\b(${returnConductor})\\b`);
const clampSource = { label: "Fluke clamp meter measurement guide",
  href: "https://www.fluke.com/en-ie/learn/blog/clamps/clamp-meter-readings-problems-and-solutions" };
const source = loadedPathPrinciple.source;
const sources = [{ label: source.title, href: source.href }, {
  label: "OpenStax University Physics, Kirchhoff’s junction rule",
  href: "https://openstax.org/books/university-physics-volume-2/pages/10-3-kirchhoffs-rules",
}];
const fmt = (value: number) => String(Number(value.toPrecision(4)));
export function isSharedCircuitInquiry(report: string, question: string) {
  return !/\b(?:if|hypothetical|assuming|suppose|replacement|torque|cost)\b/.test(question) && (/\bshare\b/.test(report) || /\b(?:(?:ground|return) paths|(?:returns|grounds) (?:via|through))\b/.test(report))
    && /^(?:what|which|can|how|is|does|do|why)\b/.test(question)
    && (/\bresistance\b|\bwhich current\b/.test(question) || /^what (?:can we conclude|does this show)\??$/.test(question))
    && !/\b(?:limit|specification|maximum|replace|safe|part number|should.*be)\b/.test(question);
}

export function sharedCircuitDrop(statements: string[], replyStarts: ReadonlySet<number>, question: string) {
  const facts = readJunctionMeasurements(statements, replyStarts);
  if (!facts) return;
  const { parsed, junction, currents, drop, sameWireAmps, unidentifiedClamp, additionalBranches, unknownTime, unrelatedTime, clampedPair } = facts;
  const { branches, segmentFor } = parsed;
  const branch = requestedBranch.exec(question)?.[1] ?? (parsed.device ? requestedWire.exec(question)?.[1] : undefined);
  const trunk = requestedCommon.exec(question)?.[1];
  if (parsed.device && (/\b(?:combined|equivalent|parallel combination|both paths|entire return)\b/.test(question)
    || new RegExp(`resistance of (?:the )?${device}\\??$`).test(question))) return {
    title: "Identify the endpoints of the requested resistance",
    detail: `The reported ${fmt(drop.volts)} V is a drop across the ${drop.label}. The note does not establish a voltage drop across the entire requested circuit.`,
    question: "What voltage and total current were recorded at the endpoints of the circuit you want to evaluate?", sources };
  if (!drop.segment && sameWireAmps !== undefined && !branch && !trunk && unidentifiedClamp === undefined) {
    if (sameWireAmps === 0) return { title: "Repeat the same-wire measurement under load",
      detail: `The ${fmt(drop.volts)} V reading and zero-current reading describe the same wire. This pair cannot establish its resistance.`,
      question: "What voltage drop and current were measured together on that wire under load?", sources };
    const resistance = 1000 * drop.volts / sameWireAmps;
    if (sameWireAmps > 0 && Number.isFinite(resistance)) return { title: `Approximately ${fmt(resistance)} mΩ across the probed wire`,
      detail: `The ${fmt(drop.volts)} V drop and ${fmt(sameWireAmps)} A clamp reading were taken on the same wire at the same time. Their ratio gives its effective resistance under that load. The note leaves its identity as a common conductor or individual branch open.`, sources };
  }
  if (!drop.segment || unidentifiedClamp !== undefined) {
    const probes = !drop.segment;
    const options = parsed.device ? branches : ["common conductor", ...branches.map(name => name + " branch")];
    const choices = new Intl.ListFormat("en", { type: "disjunction" }).format(options);
    const reading = probes ? `${fmt(drop.volts)} V drop` : `${fmt(unidentifiedClamp!)} A clamp reading`;
    return { title: probes ? "Identify the wire between the probes" : "Identify the clamped wire",
      detail: `The note places the ${reading} near the splice. Several conductors meet there.`,
      question: `Which conductor did the ${probes ? "probes span" : "clamp surround"} (${choices})?`, sources };
  }
  if ((branch && branch !== drop.segment) || (trunk && segmentFor(trunk) !== drop.segment)) {
    const target = branch ? parsed.device ? branch : `${branch} branch` : trunk;
    return { title: "Match the voltage drop to the requested section",
      detail: `The reported ${fmt(drop.volts)} V spans the ${drop.label}. Calculating resistance for the ${target} requires its own voltage drop and current.`,
      question: `What voltage drop and current were measured together on the ${target}?`, sources };
  }
  const result = currentThroughSegment(junction, drop.segment, currents);
  const total = currents.find(c => c.segment === commonSegment);
  const split = parsed.device && total && result.amps === undefined && !result.conflict
    ? `The ${fmt(total.amps)} A drawn by the ${parsed.device} can divide between its returns.${junction.exhaustive ? "" : " Additional return paths have not been excluded."}` : "";
  const observed = `The measured drop across the ${drop.label} was ${fmt(drop.volts)} V.`;
  const detail = [observed, split, unrelatedTime && "The current from a different time cannot be combined with this reading.",
    clampedPair && "Clamping around both feed and return measures their net current. Opposing fields can cancel even while the load is operating.",
    unknownTime && "The timing of the other current reading is unconfirmed.", result.reason].filter(Boolean).join(" ");
  const references = clampedPair ? [...sources, clampSource] : sources;
  if (result.conflict) return { title: "Reconcile the junction readings", detail,
    question: "Which current reading or branch assignment needs correcting for this operating state?", sources: references };
  if (result.needsInventory && !additionalBranches) return { title: "Confirm every branch on the shared conductor", detail,
    question: "Are those the only branches on this conductor during the voltage-drop measurement?",
    confirmation: "these are the only branches", denial: "there are other branches", sources: references };
  if (result.amps === undefined || result.amps === 0) return {
    title: result.amps === 0 ? "The measured section was unloaded" : "Confirm the current in the measured section",
    detail: detail + (result.amps === 0 ? " A zero-current sample cannot establish resistance from voltage drop." : ""),
    question: result.amps === 0 ? `What voltage drop and current were recorded together across the ${drop.label} under load?`
      : clampedPair ? `What did the DC clamp read around just the ${drop.label} during the voltage-drop measurement?`
      : `How much current flowed through the ${drop.label} at the time of the voltage-drop reading?`, sources: references };
  const resistance = 1000 * drop.volts / result.amps;
  if (!Number.isFinite(resistance)) return;
  return { title: `Approximately ${fmt(resistance)} mΩ across the ${drop.label}`,
    detail: `${detail} Dividing ${fmt(drop.volts)} V by ${fmt(result.amps)} A gives ${fmt(resistance)} mΩ for that section under the reported load.`, sources: references };
}
