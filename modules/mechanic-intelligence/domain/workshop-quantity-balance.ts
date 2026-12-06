import { informalCircuitReadings, circuitUnitStatement, resolveCircuitUnits, circuitConfirmation, type CircuitEvidence } from "./informal-circuit-readings";
import { voltsFromReading } from "./voltage-reading";
import { loadedPathPrinciple } from "./circuit-principle";
import { circuitReading, mayContainMeasurementRecord, meterLog, preserveMeterRecord, recoveryHeader } from "./shop-note-measurements";
import type { ConsumerGuidance } from "./consumer-guidance";
import { refrigerantCharge, recoverySignoff } from "./refrigerant-charge-review";
import { hvacSources } from "./hvac-sources";
import { workshopReport } from "./workshop-report";

type Finding = Pick<ConsumerGuidance, "title" | "detail" | "question"> & { pendingEvidence?: CircuitEvidence[]; openUnitQuestion?: true };
const format = (value: number) => Number(value.toPrecision(10));
const oneLoad = /^(?:in (?:one|the same|a single) loaded test|under the same (?:steady )?load)[, ]+/;
const matchedLoad = /^(?:(?:all (?:three )?(?:readings|measurements) were (?:taken|recorded) )?(?:in the same loaded test|under the same (?:steady )?load))$/;
const runningLoad = /^all (?:three )?(?:readings|measurements) were (?:taken|recorded|captured) (?:together|simultaneously) (?:with|while) the (blower|motor|pump|fan|starter) (?:was )?(?:running|operating) steadily(?: on high)?$/;
function motorVoltage(statements: readonly string[], question: string): Finding | undefined {
  let loaded = false;
  let simultaneousLog = false, outsideLogReading = false, hasLog = false;
  const unspecified = new Set<"feed" | "return">();
  let fullPathsConfirmed = false, partialPaths = false;
  let operatingDevice: string | undefined;
  let runningDevice: string | undefined, device: string | undefined;
  const values: Partial<Record<"source" | "feed" | "return", number>> = {};
  const unitEvidence: NonNullable<ReturnType<typeof circuitUnitStatement>>[] = [];
  let noteDevice: string | undefined;
  let informal: ReturnType<typeof informalCircuitReadings>;
  for (const statement of statements.flatMap(s => s.split(/,? and (?=from )/))) {
    if (/^(?:a|the) (?:blower|motor|pump|fan|starter) runs (?:slowly|slow)(?: on high)?$/.test(statement)) continue;
    if (/^(?:yes,? )?(?:both (?:cable )?drops|the readings) (?:cover(?:ed)?|span(?:ned)?) (?:the )?(?:complete|full|entire) feed and return paths$/.test(statement)) {
      fullPathsConfirmed = true;
      continue;
    }
    if (/^(?:(?:no,? )?(?:only |just )?(?:one |a |the )?(?:connector|connection)(?: drop)?|no,? (?:they|the readings) covered only part of the paths)$/.test(statement)) {
      partialPaths = true;
      continue;
    }
    if (/\bbatt(?:ery)?\b/.test(statement) && /\/|, | and /.test(statement)) {
      const namedNote = /^(?:(?:my|the) )?(?:fuel )?(pump|fan|blower|motor|starter) (?:notes?|log|readings)(?: (?:says?|reads?) |:\s*)(.+)$/.exec(statement);
      const parsed = informalCircuitReadings(namedNote?.[2] ?? statement);
      if (parsed) {
        if (informal) return;
        informal = parsed;
        noteDevice = namedNote?.[1];
        continue;
      }
    }
    const operating = /^(?:(?:my|the) )?(?:fuel )?(blower|motor|pump|fan|starter) (?:is running(?: on high| steadily)?|on at steady speed|(?:running|buzzing) steadily)$/.exec(statement);
    if (operating) {
      if (operatingDevice && operatingDevice !== operating[1]) return;
      operatingDevice = operating[1];
      continue;
    }
    const running = runningLoad.exec(statement);
    if (running) {
      if (runningDevice && runningDevice !== running[1]) return;
      runningDevice = running[1];
      loaded = true;
      continue;
    }
    const unitReport = circuitUnitStatement(statement);
    if (unitReport || /^(?:all (?:in )?volts|they were volts|volts)$/.test(statement)) {
      unitEvidence.push(unitReport ?? { scope: "all", unit: "v" });
      continue;
    }
    if (matchedLoad.test(statement)) { loaded = true; continue; }
    const line = statement.replace(oneLoad, "");
    if (line !== statement) loaded = true;
    const log = meterLog(line);
    if (log) {
      if (hasLog) return;
      hasLog = true;
      simultaneousLog = log.simultaneous;
    } else outsideLogReading = true;
    for (const reading of log?.readings ?? [circuitReading(line)]) {
      if (!reading || values[reading.role] !== undefined) return;
      if (reading.role !== "source") {
        if (reading.device) {
          if (device && device !== reading.device) return;
          device = reading.device;
        } else unspecified.add(reading.role);
      }
      values[reading.role] = reading.volts;
    }
  }
  if (informal) {
    if (noteDevice && operatingDevice && noteDevice !== operatingDevice) return;
    const target = operatingDevice ?? noteDevice;
    if (!target || Object.keys(values).length || hasLog) return;
    if ([...question.matchAll(/\b(blower|pump|fan|starter|motor)\b/g)].some(hit => hit[1] !== target)) return;
    const resolved = resolveCircuitUnits(informal, unitEvidence);
    if (!resolved) return;
    const pending: CircuitEvidence[] = [];
    if (resolved.units.includes(undefined) || resolved.unresolved.size) pending.push("units");
    if (!loaded) pending.push("load");
    if (!fullPathsConfirmed && !partialPaths) pending.push("paths");
    if (pending.length) {
      const requested = {
        units: "the unlabeled numbers are in volts",
        load: "all readings came from the same loaded test",
        paths: "the losses span the complete feed and return paths",
      };
      if (resolved.unresolved.size) {
        const missing = informal.filter((r, i) => !resolved.units[i] || resolved.unresolved.has(r.role)).map(r => r.role);
        const requests = pending.filter(f => f !== "units").map(f => requested[f]);
        const which = "Did the shop record the " + new Intl.ListFormat("en").format(missing) + (missing.length === 1 ? " reading" : " readings") + " in volts or millivolts?";
        return { title: "Check the meter units with the shop", openUnitQuestion: true,
          detail: "The note records " + informal.map(r => r.role + " " + r.raw + (r.unit ? " " + r.unit : "")).join(", ") + ". "
            + (requests.length ? "Also check whether " + new Intl.ListFormat("en").format(requests) + "." : ""),
          question: which };
      }
      const observations = informal.map(r => r.role + " " + r.raw + (r.unit ? " " + r.unit : "")).join(", ");
      return { title: "Confirm the circuit readings", pendingEvidence: pending,
        detail: "The note records " + observations + ".",
        question: "Can you confirm " + new Intl.ListFormat("en").format(pending.map(fact => requested[fact])) + "?" };
    }
    for (const [i, reading] of informal.entries()) values[reading.role] = voltsFromReading(reading.raw + resolved.units[i]);
    if (Object.values(values).some(v => !Number.isFinite(v))) return;
    unspecified.add("feed");
    unspecified.add("return");
    device = target;
  }
  if (unitEvidence.length && !informal) return;
  if ((partialPaths || fullPathsConfirmed) && !unspecified.size) return;
  if (partialPaths && fullPathsConfirmed) return;
  if (operatingDevice && runningDevice && operatingDevice !== runningDevice) return;
  runningDevice ??= operatingDevice;
  if (operatingDevice && simultaneousLog && !outsideLogReading) loaded = true;
  if (unspecified.size) device ??= runningDevice;
  const { source, feed: positive, return: negative } = values;
  if (source === undefined || source <= 0 || !device) return;
  if (runningDevice && device !== "motor" && device !== runningDevice) return;
  const specific = device === "motor" ? runningDevice : device;
  if (specific && [...question.matchAll(/\b(blower|pump|fan|starter)\b/g)].some(hit => hit[1] !== specific)) return;
  if (positive === undefined || negative === undefined) {
    const known = positive ?? negative;
    if (!loaded || known === undefined) return;
    const side = positive === undefined ? "feed" : "return";
    const endpoints = side === "feed" ? `battery positive to ${device} positive` : `${device} ground to battery negative`;
    return { title: `Measure the ${side}-path drop`, detail: `The battery supplied ${source} V and the ${positive === undefined ? "return" : "feed"} lost ${known} V.`,
      question: `What was the voltage drop from ${endpoints} under that same load?` };
  }
  if (!loaded) return { title: "Confirm the loaded test", detail: unspecified.size ? "The source voltage and both cable losses are recorded." : "The meter locations and all three voltages are supplied.",
    question: "Were all three readings taken under the same steady load?" };
  if (partialPaths) return { title: "Measure across the full paths",
    detail: `The readings cover only part of the circuit. The voltage at the device remains unknown. Measure from battery positive to ${device} positive and from ${device} ground to battery negative under the same load.` };
  const available = format(source - format(positive + negative));
  if (available < 0) return { title: "Recheck the voltage readings",
    detail: "The two reported losses exceed the source voltage. Verify meter polarity, endpoints and operating conditions before interpreting the load voltage." };
  if (unspecified.size && !fullPathsConfirmed) {
    const spans = Array.from(unspecified, side => side === "feed" ? `battery positive to ${device} positive` : `${device} ground to battery negative`);
    return { pendingEvidence: ["paths"], title: "Confirm the cable measurement endpoints",
      detail: `If the losses cover the complete feed and return paths, ${source} V minus ${positive} V and ${negative} V would leave ${available} V at the ${device}. A measurement across just one connection cannot establish total path loss.`,
      question: `Did the cable measurements span ${spans.join(" and ")} under that load?` };
  }
  const comparison = positive === negative ? "The feed and return lose equal voltage."
    : positive > negative ? "The feed (positive) side loses more voltage." : "The return (ground) side loses more voltage.";
  return { title: `${available} V across the ${device}`,
    detail: `${comparison} The battery supplied ${source} V. Subtracting ${positive} V on the feed and ${negative} V on the return leaves ${available} V at the ${device} under this load. Compare the losses with the vehicle's limits before judging a connection or the ${device}.` };
}

export function workshopQuantityBalance(inquiry: string, updates: readonly string[] = []): ConsumerGuidance | undefined {
  if (!mayContainMeasurementRecord(inquiry)) return;
  const record = workshopReport(preserveMeterRecord(inquiry));
  const firstQuestion = record.findIndex(row => row.role === "question");
  if (firstQuestion <= 0 || record.slice(firstQuestion).some(row => row.role !== "question")) return;
  const facts = record.slice(0, firstQuestion);
  const ticket = recoveryHeader.test(facts[0].text);
  if (facts.some(row => row.role !== "observation" && row.role !== "specification"
    && !(row.role === "unconfirmed" && circuitUnitStatement(row.text))
    && !(ticket && row.role === "conclusion" && recoverySignoff.test(row.text)))) return;
  const question = record.slice(firstQuestion).map(row => row.text).join(" ");
  if (/\b(?:procedure|pinout|torque|part number|safe|safety|how (?:do|can|should) i|how much (?:to add|should i add))\b/.test(question)) return;
  const isCharge = ticket || facts.some(row => /\brefrigerant\b|\ba\/?c (?:decal|label|sticker)\b/.test(row.text));
  if (isCharge ? !/\b(?:charge|mass|label|shortfall|short|missing|leak\w*|compressor|grams (?:low|off|short|light))\b/.test(question)
    : !/\b(?:voltage|volts|loses more|what's left for|what (?:the |my )?(?:pump|fan|blower|motor|starter) got|which (?:cable )?side (?:ate|lost) more|larger (?:loss|drop))\b/.test(question)) return;
  // Keep the original measurements and fill only pending evidence.
  const compare = isCharge ? refrigerantCharge : motorVoltage;
  const statements = facts.map(row => row.text);
  let result: Finding | undefined = compare(statements, question);
  for (const update of updates) {
    if (!result?.question) return;
    let reply = update.trim().toLowerCase().replace(/[’]/g, "'").replace(/[.!]$/, "");
    if (result.openUnitQuestion && /^(?:yes|no)$/.test(reply)) continue;
    if (result.pendingEvidence && reply === "yes") {
      statements.push(...result.pendingEvidence.map(fact => circuitConfirmation[fact]));
      result = compare(statements, question);
      continue;
    }
    if (result.pendingEvidence?.length === 1 && result.pendingEvidence[0] === "paths" && reply === "no") reply = "no, the readings covered only part of the paths";
    if (!isCharge && !matchedLoad.test(reply) && !runningLoad.test(reply)) {
      if (oneLoad.test(reply) && !/^(?:under the same|in the same)/.test(reply)) return;
      const measurement = reply.replace(/^under that same load,? /, "").replace(/ under (?:that|the) same load$/, "");
      if (measurement !== reply) reply = "under the same load, " + measurement;
    }
    // Accept an explicit condition or a named missing reading. The same parser
    // checks endpoint, unit and device consistency across turns.
    statements.push(...(!isCharge ? reply.split(/\.\s+(?=[a-z])/) : [reply]));
    result = compare(statements, question);
  }
  if (!result) return;
  const source = isCharge ? hvacSources.hellaCoolingCapacity : loadedPathPrinciple.source;
  const { title, detail, question: pending } = result;
  return { title, detail, ...(pending && { question: pending }), topic: "MEASUREMENT", urgency: "UNDETERMINED", sources: [{ label: source.title, href: source.href }] };
}
