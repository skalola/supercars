import { fuelTrimChannelComparison, hasIndividualFuelTrim, incompleteFuelTrimRecord } from "./fuel-trim-channels";
import type { ConsumerGuidance } from "./consumer-guidance";
import { mechanic100Sources } from "./mechanic-100-sources";

import { workshopReport } from "./workshop-report";

const source = mechanic100Sources.fordIdleTrim;
const sources = [{ label: source.title, href: source.href }];
const metricName = /\b(?:total|combined) (?:fuel )?(?:trim|correction)\b/g;
const bankName = /\b(?:(?:on|from|for) (?:the )?)?bank (one|two|1|2)\b/g;
const percent = "([+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+))\\s*%";
const operatingPoint = "(idle|(?:a steady |steady )?(\\d+(?:,\\d{3})*)\\s*rpm)";
const valueFirst = new RegExp("^" + percent + " at " + operatingPoint + "$");
const pointFirst = new RegExp("^at " + operatingPoint + "[,:]? +(?:(?:it|correction|trim) (?:is|was|reads) |i (?:recorded|measured|wrote down) )?" + percent + "$");
type Sample = { value: number; resolution: number; rpm?: number; steady: boolean; unitKnown: boolean; bank?: string };

export function qualitativeIdleTrimInquiry(inquiry: string): ConsumerGuidance | undefined {
  if (/\b(?:safe|drive home|smoke from|fire|overheat\w*)\b/i.test(inquiry)) return;
  const report = workshopReport(inquiry);
  const objective = report.filter(row => row.role === "question").map(row => row.text).join(" ");
  if (!/\b(?:vacuum leak|intake[- ](?:side|leak|fault|hypothesis)|unmetered air)\b/.test(objective)) return;
  const evidence = report.filter(row => row.role !== "question");
  if (!evidence.length || evidence.some(row => row.role !== "observation")) return;
  const text = evidence.map(row => row.text).join(" ");
  if (/\b(?:not|never|no|unchanged|smoke|repaired|replaced)\b|n't|%/.test(text)) return;
  const idle = /\b(?:lean|positive (?:fuel )?trims?|(?:fuel )?trims? (?:is|was|are|were) positive)\b[^.!?]{0,45}\bidle\b/.exec(text);
  if (!idle) return;
  const afterIdle = text.slice(idle.index + idle[0].length);
  // Bind both the direction of correction and the change in engine speed.
  // A second bank, another sensor or an opposite trend breaks that inference.
  if (/\b(?:bank|sensor|pressure|voltage|temperature|flow|throttle|negative|worse|worsens|unchanged|rich)\b/.test(afterIdle)) return;
  const improvement = /\b(?:improves?|improved|drops?|dropped|returns? to normal|normalizes?|(?:approach(?:es)?|falls? (?:toward|towards)|moves? (?:toward|towards)) zero)\s+(?:at|with|as) (?:a )?(?:(?:raised|higher|increased|elevated) (?:rpm|revs|engine speed)|(?:rpm|engine speed|revs) (?:increases?|rises?))\b/;
  if (!improvement.test(afterIdle)) return;
  return {
    urgency: "UNDETERMINED", informationalObjective: true,
    title: "Test the intake for unmetered air",
    detail: "Positive fuel trim means fuel is being added. An idle lean condition that improves at higher RPM is consistent with unmetered intake air. A leak can account for a larger share of intake airflow at idle. The pattern alone cannot confirm a leak or identify a failed injector. Use the manufacturer’s intake smoke-test procedure and inspect for smoke escaping at a point that should be sealed. After correcting a verified leak, compare same-bank fuel trims again under the original conditions.",
    sources
  };
}

function parsePoint(field: string, bank?: string): Sample | undefined {
  const ids = [...field.matchAll(bankName)];
  if (ids.length > 1) return;
  if (ids.length) bank = /^(?:one|1)$/.test(ids[0][1]) ? "1" : "2";
  const text = field.replace(bankName, "").replace(metricName, "").replace(/\s+/g, " ").trim()
    .replace(/^(?:is|was|reads|measured) /, "").replace(/ instead$/, "");
  // Compact logs often omit "at" and the unit on a speed. Keep a bare
  // number available for bank comparison without promoting it to verified RPM.
  const compact = /^(?:at )?(idle|(?:steady )?\d+(?:,\d{3})*(?: *rpm)?)[,:=]? +([+-]?(?:\d+(?:\.\d+)?|\.\d+) *%)$/.exec(text);
  const unitKnown = !compact || compact[1] === "idle" || /rpm$/.test(compact[1]);
  const expanded = compact ? compact[2] + " at " + compact[1] + (unitKnown ? "" : " rpm") : text;
  const first = valueFirst.exec(expanded);
  const second = pointFirst.exec(text);
  if (!first && !second) return;
  const raw = first?.[1] ?? second![3];
  const rpm = first ? first[3] : second![2];
  const value = Number(raw);
  const speed = rpm ? Number(rpm.replaceAll(",", "")) : undefined;
  if (!Number.isFinite(value) || value <= -100 || (speed !== undefined && (!Number.isFinite(speed) || speed <= 0))) return;
  return { value, rpm: speed, bank, unitKnown, steady: /\bsteady\b/.test(text), resolution: 10 ** -(raw.split(".")[1]?.length ?? 0) };
}

export function fuelTrimOperatingPoints(statements: string[], replyStarts: ReadonlySet<number>, diagnostic = false): (Pick<ConsumerGuidance, "title" | "detail" | "sources" | "question" | "testComparisonStatus"> & { confirmation?: string }) | undefined {
  const starts = [...replyStarts];
  const initial = starts.length ? statements.slice(0, starts[0]) : statements;
  const incomplete = incompleteFuelTrimRecord(initial, starts.length ? statements.slice(starts[0]) : []);
  // A labeled resubmission is a fresh set of samples. Never assign an RPM
  // or bank from a later reply to an old, unidentified percentage.
  if (incomplete && starts.length) {
    const start = starts.find((offset, i) => statements.slice(offset, starts[i + 1])
      .some(line => /%/.test(line) && [...line.matchAll(metricName)].length));
    if (start !== undefined) {
      return fuelTrimOperatingPoints(statements.slice(start), new Set(starts.filter(offset => offset > start).map(offset => offset - start)), diagnostic);
    }
  }
  if (statements.some(hasIndividualFuelTrim)) {
    // A complete follow-up report about total correction can answer a prior
    // channel clarification. Individual PIDs do not contribute to its operands.
    const lastIndividual = statements.reduce((last, line, i) => hasIndividualFuelTrim(line) ? i : last, -1);
    const replacement = starts.find((start, i) => start > lastIndividual
      && statements.slice(start, starts[i + 1]).some(line => [...line.matchAll(metricName)].length));
    if (replacement !== undefined) {
      const subsequent = starts.filter(n => n > replacement).map(n => n - replacement);
      return fuelTrimOperatingPoints(statements.slice(replacement), new Set(subsequent), diagnostic);
    }
    const comparison = fuelTrimChannelComparison(statements);
    if (comparison) return { ...comparison, sources };
    return incomplete && { ...incomplete, sources };
  }
  if (incomplete && (!initial.some(line => [...line.matchAll(metricName)].length)
    || initial.some(line => /\b(?:cut off|cropped|missing|unreadable|illegible|unlabeled)\b/.test(line)))) {
    return { ...incomplete, sources };
  }
  let warmClosedLoop = false, operatingTemperature = false;
  let sameBank = false, comparable = false, total = false;
  const samples: Sample[] = [];
  for (const [index, statement] of statements.entries()) {
    let line = statement.replace(/^(?:scan(?:ner)? log|scan tool data|scan data|fuel trim log):\s*/, "")
      .replace(/\bb([12])\b/g, "bank $1")
      .replace(/^(bank (?:one|two|1|2)) ((?:total|combined) (?:fuel )?(?:trim|correction))\b/, "$2 on $1");
    if (/^at operating temperature(?:,? |$)/.test(line)) {
      operatingTemperature = true;
      line = line.replace(/^at operating temperature,? */, "");
      if (!line) continue;
    }
    const knownSetup = /^(?:a )?warm (?:gasoline|gas|petrol) engine, (?:in )?closed[- ]loop:\s*/.exec(line);
    if (knownSetup) {
      warmClosedLoop = true;
      line = line.slice(knownSetup[0].length);
    }
    if (warmClosedLoop && replyStarts.has(index) && /^(?:yes,? )?(?:it (?:uses|has) (?:a )?maf(?: sensor)?|maf[- ](?:equipped|metered))$/.test(line)) {
      comparable = true;
      continue;
    }
    if (line === "no parts have been changed") continue;
    const setup = /^(?:on a |the |a )?warm maf[- ](?:equipped|metered) (?:gas|gasoline|petrol) engine (?:running )?in closed[- ]loop(?:, |$)/.exec(line);
    if (setup) {
      comparable = true;
      line = line.slice(setup[0].length);
      if (!line) continue;
    }
    if (/^(?:both (?:readings|samples) (?:were|are) (?:from|on) |on )(?:the )?same bank$/.test(line)) {
      sameBank = true;
      continue;
    }
    line = line.replace(/^(?:(?:the )?scan(?:ner| tool) (?:shows|showed|reads)|i (?:recorded|measured)) /, "");
    const heading = /^(?:the )?(?:total|combined) (?:fuel )?(?:trim|correction)(?: (?:on|for) (?:the )?(same bank|bank (?:one|two|1|2)))?(?: is| was| reads| measured)?[:,]?\s*/.exec(line);
    let headingBank: string | undefined;
    if (heading) {
      if (heading[1] === "same bank") sameBank = true;
      else if (heading[1]) headingBank = /(?:1|one)$/.test(heading[1]) ? "1" : "2";
      total = true;
      line = line.slice(heading[0].length);
    }
    if (!line && heading) continue;
    const pendingBank = replyStarts.has(index) && comparable && samples.length
      && samples.every(point => point.bank === samples[0].bank) ? samples[0].bank : undefined;
    const fields = line.split(/\s+and\s+|,? then |,\s*(?=bank [12]\b)/);
    // A metric can be printed at either end of a log row. Every field still
    // has to parse in full, so STFT or a sensor PID cannot become total trim.
    if (fields.some(field => [...field.matchAll(metricName)].length)) total = true;
    for (const field of fields) {
      const names = [...field.matchAll(metricName)];
      if (names.length > 1) return;
      const point = parsePoint(field, headingBank ?? pendingBank);
      if (!point || !total || (headingBank && point.bank !== headingBank)) return;
      samples.push(point);
    }
  }

  if (!samples.length) return;
  const idles = samples.filter(s => s.rpm === undefined);
  const raisedPoints = samples.filter(s => s.rpm !== undefined);
  // Find a unique matched pair. A new reading from the requested bank can
  // complete the pair without relabeling or discarding the other bank's reading.
  const namedBanks = new Set(samples.map(s => s.bank).filter(Boolean));
  const matched = idles.flatMap(idle => raisedPoints
    .filter(raised => (idle.bank && idle.bank === raised.bank) || (sameBank && namedBanks.size <= 1))
    .map(raised => ({ idle, raised })));
  const steadyPairs = matched.filter(pair => pair.raised.steady && pair.raised.unitKnown);
  const pairs = steadyPairs.length ? steadyPairs : matched;
  if (pairs.length > 1) return;
  const idle = pairs[0]?.idle ?? idles[0];
  const raised = pairs[0]?.raised ?? raisedPoints[0];
  if (!pairs.length && idle && raised) {
    const different = idle.bank && raised.bank && idle.bank !== raised.bank;
    if (diagnostic && operatingTemperature && samples.length === 2 && !idle.bank && !raised.bank
      && raised.unitKnown && raised.steady && raised.value >= 0 && idle.value - raised.value > Math.max(idle.resolution, raised.resolution)) {
      return { title: "Check the conditions behind the higher idle correction",
        detail: `The reported correction is ${idle.value}% at idle and ${raised.value}% at ${raised.rpm} RPM. First verify that both are the same bank and trim metric on a warm MAF-equipped engine in closed loop. If that pattern repeats under those conditions, check for unmetered intake air downstream of the MAF using the vehicle’s intake leak test. A leak can have a larger proportional effect at idle. These readings alone do not locate a leak.`, sources };
    }
    return { title: "Compare fuel correction on one bank",
      ...(different ? { testComparisonStatus: "INCOMPARABLE" as const } : {}),
      detail: different ? `The idle reading (${idle.value}%) was from bank ${idle.bank}. The ${raised.rpm}${raised.unitKnown ? " RPM" : " (unit unspecified)"} reading (${raised.value}%) was from bank ${raised.bank}. Changing banks prevents attributing the difference to engine speed.`
        : "The readings do not identify a common bank. Confirm which bank supplied each reading before comparing fuel correction.",
      question: different ? `What was the total correction at steady raised RPM on the same bank as idle (bank ${idle.bank})?`
        : "Were both readings taken on the same bank?", confirmation: different ? undefined : "both readings were on the same bank", sources };
  }
  if (idles.length + raisedPoints.length > 1 && !pairs.length) return;
  if (raised && !raised.unitKnown) return { title: "Confirm the operating point",
    detail: `The scan log gives ${raised.value}% at ${raised.rpm} without a speed unit.`,
    question: "What was the total fuel correction at steady raised engine speed, with the RPM and bank identified?", sources };
  if (!comparable && warmClosedLoop && idle && raised?.steady) {
    const falls = idle.value > 0 && raised.value >= 0 && idle.value - raised.value > Math.max(idle.resolution, raised.resolution);
    return { title: "Confirm how this engine meters intake air",
      detail: `Combined correction on the same bank was ${idle.value}% at idle and ${raised.value}% at ${raised.rpm} RPM.` +
        (falls ? " If it uses a MAF sensor, prioritize checking for an intake or vacuum leak downstream of it. The same leak accounts for a larger share of the airflow at idle. Confirm with the applicable intake leak test." : ""),
      question: "Does this engine use a MAF sensor?", confirmation: "it uses a maf sensor", sources };
  }
  if (!comparable) return { title: "Confirm the fuel-control conditions", detail: "Operating mode affects how the fuel correction should be interpreted.", question: "Were both measurements from the warm MAF-equipped gas engine in closed loop?", confirmation: "a warm maf-equipped gas engine in closed loop", sources };
  if (!idle || !raised || !raised.steady) {
    const point = idle ?? raised!;
    const detail = `Total correction was ${point.value}% at ${point.rpm ? point.rpm + " RPM" : "idle"}${point.bank ? " on bank " + point.bank : ""}.`;
    return { title: "Complete the operating-point comparison", detail,
      question: idle ? "What was the total correction at steady raised RPM on the same bank?" : "What was the total correction at idle on the same bank?", sources };
  }
  const drop = Number((idle.value - raised.value).toFixed(6));
  const detail = `Total correction was ${idle.value}% at idle and ${raised.value}% at ${raised.rpm} RPM.`;
  // A change of one display increment can be rounding. This is not an OEM fault threshold.
  if (idle.value <= 0 || raised.value < 0 || drop <= Math.max(idle.resolution, raised.resolution))
    return { title: "The comparison does not establish an idle air leak", detail: detail + " Verify repeatability and the applicable fuel-control data before selecting a cause.", sources };
  return { title: "Investigate unmetered intake air at idle", detail: detail + ` Correction fell by ${drop} percentage points. If the difference exceeds normal variation for this vehicle, a vacuum leak downstream of the MAF can admit air that makes up a greater share of total airflow at idle. Confirm the change is repeatable and inspect or leak-test the intake using the vehicle procedure before selecting a part.`, sources };
}
