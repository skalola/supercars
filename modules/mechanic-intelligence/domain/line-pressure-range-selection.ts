import { separateReadingContext, comparisonRequest } from "./workshop-reading-context";
import { asPressure, pressureAmount, pressureUnit, pressureUnitLabels } from "./line-pressure-observations";

// Chart rows and selector observations have separate lifetimes. The pressure
// itself cannot identify which range was selected, even if it fits one row.
const ranges: Record<string, string> = { d: "drive", r: "reverse", p: "park", n: "neutral" };
const rangeName = "(drive|reverse|park|neutral|[drpn])";
const gear = (name: string) => ranges[name] ?? name;
const observedGear = new RegExp(`^(?:(?:(?:the )?(?:selector|shifter|gearbox|transmission)|it) (?:is|was) |measured )?(?:in )?${rangeName}$`);
const unknownGear = /^(?:(?:my|the) (?:note|log) (?:doesn['’]t|does not) (?:say|show) (?:where the shifter was|which (?:gear|range) was selected)|(?:the )?(?:gear|range|selector position) (?:was |is )?(?:unknown|unrecorded|missing)|i (?:forgot|didn['’]t remember) to (?:record|write down) the (?:gear|range))$/;
const rowPattern = new RegExp(String.raw`^${pressureAmount}\s*(?:-|to|through)\s*${pressureAmount}\s*${pressureUnit} (?:for|in) ${rangeName}$`);
const table = /^(?:(?:at|for) that temperature[, ]+)?(?:(?:my|our|the) )?(?:(?:gearbox|transmission|service) )?(?:chart|table|manual)(?: for that temperature)? (?:says|gives|lists|shows|specifies) (.+?)(?: at that temperature)?$/;
const temperature = /^(?:with )?(?:the )?(?:oil|fluid|atf)(?: temperature)? (?:was |is )?(?:at )?(-?\d+(?:\.\d+)?)\s*°?([cf])$/;
const pressure = new RegExp(String.raw`^(?:(?:a|the) (?:shop )?note (?:just )?says )?(?:(?:the )?(?:(?:transmission|trans) gauge|(?:line|main line) pressure) (?:was|is|read|reads)|(?:i|we) (?:wrote down|recorded|measured|got)) ${pressureAmount}\s*${pressureUnit}$`);
const lineGauge = new RegExp(String.raw`^(?:the )?(?:line pressure(?: (?:gauge|gage))?|transmission gauge) (?:reads?|shows?|registered|measured|was|is) ${pressureAmount}\s*${pressureUnit}$`);
const hotIdleChart = /^(?:the )?(?:service sheet|chart|manual)(?: for this transmission)? (?:says|lists|specifies|gives) (.+) at hot idle$/;
function hotIdleReading(text: string) {
  const scoped = separateReadingContext(text, { gear: /\bin (drive|reverse|park|neutral|[drpn])\b/, operating: /\bat hot idle\b/ });
  if (!scoped?.values.has("operating")) return;
  const value = lineGauge.exec(scoped.body);
  if (!value) return;
  const pressure = asPressure(value[1], value[2]);
  if (!Number.isFinite(pressure.kPa)) return;
  const selected = scoped.values.get("gear");
  return { pressure, selected: selected && gear(selected) };
}
const temperatureLink = /\b(?:for|at) that temperature\b/;
type Pressure = ReturnType<typeof asPressure>;
type Row = { low: Pressure; high: Pressure };

export function linePressureRangeSelection(report: string, question: string, updates: readonly string[]) {
  if (!/\b(?:line pressure|gearbox|trans gauge|transmission|atf)\b/.test(report) || !/\b(?:pressure|reading|detail|information|range|gear)\b/.test(question)) return;
  const requested = /^does (?:the |this )?(?:gauge )?reading pass the (drive|reverse|park|neutral) check\?$/.exec(question);
  if (!requested && !comparisonRequest.test(question) && !/^(?:what (?:detail|information|else)|which (?:range|gear)|(?:can (?:i|we|you)|how (?:do|can) (?:i|we)) (?:grade|interpret|call|sign off)|is (?:this|the) (?:reading|pressure))\b/.test(question)) return;
  const rows = new Map<string, Row>();
  let measured: Pressure | undefined, atIdle = false, fluidTemp: string | undefined, selected: string | undefined;
  let reportedUnknown = false, tableAtHotIdle = false;
  for (const sentence of report.split(/\.\s+|;\s*/)) {
    const hot = hotIdleReading(sentence);
    if (hot) {
      if (measured || selected || fluidTemp || atIdle) return;
      measured = hot.pressure;
      selected = hot.selected;
      fluidTemp = "hot idle";
      atIdle = true;
      continue;
    }
    const hotRows = hotIdleChart.exec(sentence);
    const matches = hotRows ?? table.exec(sentence);
    if (matches) {
      tableAtHotIdle = Boolean(hotRows);
      if (rows.size || (!hotRows && !temperatureLink.test(sentence))) return;
      for (const text of matches[1].split(/,? and |, /)) {
        const row = rowPattern.exec(text);
        if (!row || rows.has(gear(row[4]))) return;
        const low = asPressure(row[1], row[3]), high = asPressure(row[2], row[3]);
        if (!Number.isFinite(high.kPa) || low.kPa > high.kPa) return;
        rows.set(gear(row[4]), { low, high });
      }
      continue;
    }
    for (const part of sentence.split(/ and | with /)) {
      const idle = /^at idle,? | at idle$/;
      const clause = part.replace(idle, "");
      const sample = pressure.exec(clause);
      if (sample && !measured) {
        measured = asPressure(sample[1], sample[2]);
        if (!Number.isFinite(measured.kPa)) return;
        atIdle = idle.test(part);
        continue;
      }
      const temp = temperature.exec(part), actual = observedGear.exec(part);
      if (temp && !fluidTemp) fluidTemp = temp[1] + " °" + temp[2].toUpperCase();
      else if (actual && !selected && !reportedUnknown) selected = gear(actual[1]);
      else if (unknownGear.test(part) && !selected && !reportedUnknown) reportedUnknown = true;
      else return;
    }
  }
  if ((fluidTemp === "hot idle") !== tableAtHotIdle) return;
  if (rows.size < 2 || !measured || !atIdle || !fluidTemp) return;
  if (updates.length) {
    const update = updates.length === 1 && observedGear.exec(updates[0]);
    if (!update || selected) return;
    selected = gear(update[1]);
  }
  const selectors = [...rows.keys()].join(" or ");
  if (!selected) return { title: "Confirm the selected transmission range",
    detail: `The service chart gives separate rows for ${selectors} at ${fluidTemp}.`,
    question: `Which range was selected (${selectors}) when the pressure was measured at idle?` };
  if (requested && requested[1] !== selected) return;
  const row = rows.get(selected);
  if (!row) return { title: "Confirm the applicable pressure limits", detail: `The capture identifies ${selected}, and the table only covers ${selectors}.`,
    question: `What pressure range does the service table specify in ${selected} at ${fluidTemp} and idle?` };
  const relation = measured.kPa < row.low.kPa ? "below" : measured.kPa > row.high.kPa ? "above" : "within";
  return { title: `Line pressure is ${relation} the supplied ${selected} range`,
    detail: `The idle reading was ${measured.value} ${pressureUnitLabels[measured.unit]}. At ${fluidTemp}, the supplied ${selected} row spans ${row.low.value} to ${row.high.value} ${pressureUnitLabels[row.low.unit]}. ${tableAtHotIdle ? "This grades the selected range at hot idle only." : "Confirm that the service procedure specifies idle for this comparison."}` };
}
