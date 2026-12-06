import { readJunctionLayout, junctionDevice as device, junctionConductor as conductor, commonConductor as common, returnConductor, nearSplice } from "./circuit-junction-layout";
import { amperesFromReading, measuredCurrent, measuredDrop } from "./circuit-reading-units";
import { currentThroughSegment, type LoadJunction, type SegmentCurrent } from "./junction-current";
import { voltsFromReading } from "./voltage-reading";

const measuredSection = `(?:${common}|${device} branch ${conductor}|${returnConductor}|${nearSplice})`;
const volts = new RegExp(`^(?:we|i|the shop|the technician) (?:measured|recorded|read) ${measuredDrop} across the (?<label>${measuredSection})$`, "i");
const amps = new RegExp(`^(?:the )?(?<label>${common}|${device}(?: branch)?|${returnConductor}) (?:drew|carried|was drawing|was carrying) ${measuredCurrent}$`, "i");
const clamp = new RegExp(`^(?:the |my |our )?clamp(?: meter)? (?:on|around) (?:just |only )?the (?<label>${common}|${device} branch|${returnConductor}|${nearSplice})(?: conductor)? (?:read|showed|measured) ${measuredCurrent}$`, "i");
const cardDrop = new RegExp(`^(?:voltage )?drop across (?:the )?(?<label>${measuredSection}):\\s*${measuredDrop}$`, "i");
const cardClamp = new RegExp(`^clamp (?:on|around) (?:the )?(?<label>${returnConductor}|${common}|${device} branch) at the same time:\\s*${measuredCurrent}$`, "i");
const sameWire = new RegExp(`^(?:the )?clamp (?:on|around) (?:that|the) same wire (?:read|showed) ${measuredCurrent}$`, "i");
const locationAnswer = new RegExp(`^(?:the )?(common conductor|${common}|${device} branch(?: ${conductor})?|${returnConductor})$`);
const unidentified = new RegExp(`^${nearSplice}$`);
const placement = new RegExp(`^(?:the )?(measured (?:wire|section) was|probes (?:were across|spanned)|clamp was (?:on|around)) (?:the )?(common conductor|${common}|${device} branch(?: ${conductor})?|${returnConductor})$`);
const opposingClamp = new RegExp(`^(?:the |my |our )?clamp(?: meter)? (?:on|around) (?:both )?(?:the )?(?:feed and return|supply and ground|positive and negative|return and feed) (?:wires|conductors|cables) (?:read|showed|measured) ${measuredCurrent}$`, "i");
const timing = /^(during (?:that|the|this) (?:reading|measurement|test)|at the same time|simultaneously|earlier|later|previously)[,:]? (.+)$/;
const currentOnly = new RegExp(`^${measuredCurrent}$`, "i");

export function readJunctionMeasurements(statements: string[], replyStarts: ReadonlySet<number>) {
  const layouts = statements.flatMap(line => {
    const parsed = readJunctionLayout(line);
    return parsed ? [{ line, parsed }] : [];
  });
  if (layouts.length !== 1) return;
  const { line: diagram, parsed } = layouts[0];
  const { branches, segmentFor } = parsed;
  const junction: LoadJunction = { branches, exhaustive: parsed.exhaustive };
  let currents: SegmentCurrent[] = [];
  let additionalBranches = false;
  let drop: { segment?: string; label: string; volts: number } | undefined;
  let sameWireAmps: number | undefined;
  let voltageLine = -1;
  let unidentifiedClamp: number | undefined;
  let unrelatedTime = false, unknownTime = false, clampedPair = false;
  for (const [index, line] of statements.entries()) {
    if (line === diagram) continue;
    const placed = placement.exec(line);
    const shortAnswer = replyStarts.has(index) && locationAnswer.exec(line);
    const location = placed?.[2] ?? (shortAnswer ? shortAnswer[1] : undefined);
    if (location) {
      const target = segmentFor(location);
      const clampLocation = placed ? placed[1].startsWith("clamp") : Boolean(drop?.segment);
      if (!target) return;
      if (clampLocation && unidentifiedClamp !== undefined) {
        currents.push({ segment: target, amps: unidentifiedClamp });
        unidentifiedClamp = undefined;
      } else if (!clampLocation && drop && unidentified.test(drop.label)) {
        drop = { ...drop, label: location, segment: target };
      } else return;
      continue;
    }
    if (replyStarts.has(index) && line === "these are the only branches") {
      junction.exhaustive = true;
      continue;
    }
    if (replyStarts.has(index) && line === "there are other branches") {
      additionalBranches = true;
      continue;
    }
    const reading = (volts.exec(line) ?? cardDrop.exec(line))?.groups;
    if (reading) {
      const segment = unidentified.test(reading.label) ? undefined : segmentFor(reading.label);
      if (!segment && !unidentified.test(reading.label)) return;
      if (drop) {
        // A loaded follow-up replaces the unloaded sample. Earlier current
        // readings cannot serve as evidence for this second measurement.
        if (!replyStarts.has(index) || !segment || drop.segment !== segment || currentThroughSegment(junction, segment, currents).amps !== 0) return;
        currents = [];
        unidentifiedClamp = sameWireAmps = undefined;
        unrelatedTime = unknownTime = clampedPair = false;
      }
      const value = voltsFromReading(reading.drop);
      if (!Number.isFinite(value) || value > 18) return;
      voltageLine = index;
      drop = { segment,
        label: reading.label, volts: value };
      continue;
    }
    // A bare number is meaningful only as the reply to the targeted current question.
    const reply = replyStarts.has(index) && currentOnly.exec(line)?.groups;
    if (reply && drop?.segment && unidentifiedClamp === undefined) {
      const pending = currentThroughSegment(junction, drop.segment, currents);
      if (pending.amps !== undefined || pending.conflict || (pending.needsInventory && !additionalBranches)) return;
      currents.push({ segment: drop.segment, amps: amperesFromReading(reply.amps, reply.unit)! });
      continue;
    }
    const correction = replyStarts.has(index) && /^correction[:,] /.test(line);
    const body = correction ? line.replace(/^correction[:,] /, "") : line;
    const stamp = timing.exec(body);
    const statement = stamp?.[2] ?? body;
    const otherTime = stamp && /^(?:earlier|later|previously)$/.test(stamp[1]);
    const same = sameWire.exec(statement)?.groups;
    if (same && stamp && !otherTime && drop && index === voltageLine + 1) {
      sameWireAmps = amperesFromReading(same.amps, same.unit);
      continue;
    }
    if (opposingClamp.test(statement)) {
      clampedPair = true;
      continue;
    }
    for (const clause of statement.split(/, (?:and )?| and /)) {
      const card = cardClamp.exec(clause);
      const current = (amps.exec(clause) ?? clamp.exec(clause) ?? card)?.groups;
      if (!current) return;
      const label = current.label.replace(/ branch$/, "");
      const segment = segmentFor(label);
      const unoriented = unidentified.test(label);
      if (!segment && !unoriented) return;
      if (otherTime) unrelatedTime = true;
      else if (!stamp && !card && !replyStarts.has(index)) unknownTime = true;
      else {
        if (!segment) {
          if (unidentifiedClamp !== undefined) return;
          unidentifiedClamp = amperesFromReading(current.amps, current.unit);
          continue;
        }
        if (correction) currents = currents.filter(c => c.segment !== segment);
        currents.push({ segment, amps: amperesFromReading(current.amps, current.unit)! });
      }
    }
  }
  if (!drop) return;
  if (sameWireAmps !== undefined && drop.segment) currents.push({ segment: drop.segment, amps: sameWireAmps });
  return { parsed, junction, currents, drop, sameWireAmps, unidentifiedClamp, additionalBranches, unknownTime, unrelatedTime, clampedPair };
}
