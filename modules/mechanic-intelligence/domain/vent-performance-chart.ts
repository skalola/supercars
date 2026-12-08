import { labeledWorkshopReading } from "./labeled-workshop-reading";
import type { ConsumerGuidance } from "./consumer-guidance";

type Reply = Pick<ConsumerGuidance, "title" | "detail" | "question">;
const temperature = String.raw`([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*°?\s*([cf])`;
const chartRow = new RegExp(`^${temperature} at ${temperature} ambient$`);
const ambientFirstRow = new RegExp(`^(?:at )?${temperature} ambient[: ,]+(?:maximum |up to )?${temperature}$`);
const suppliedMaximum = new RegExp(`^(?:the )?(?:chart |service )?maximum (?:is )?${temperature} at ${temperature} ambient$`);
const observed = labeledWorkshopReading("ambient(?: air)?(?: temperature)?|outside(?: air)?(?: temperature)?|(?:cent(?:er|re)[ -])?vent(?: temperature)?", "°?\\s*[cf]");
const chart = /^(?:(?:the|an?|our) )?(?:(?:a\/c test|exercise|performance|service|supplied) )?chart (?:gives (?:a |the )?maximum cent(?:er|re)[ -]vent temperature of|allows (?:a |the )?maximum cent(?:er|re)[ -]vent (?:temperature|reading) of|permits up to|allows up to) (.+)$/;

export function ventPerformanceChart(report: string, question: string, updates: readonly string[]): Reply | undefined {
  if (!/\bchart\b/.test(report) || !/cent(?:er|re)[ -]vent/.test(report)
    || !/finding|limit|maximum|vent (?:temperature|reading)/.test(question)) return;
  const rows = new Map<number, number>();
  let units: string | undefined, ambient: number | undefined, vent: number | undefined;
  function consistent(value: string, unit: string) {
    if (!Number.isFinite(Number(value)) || (units && units !== unit)) return false;
    units = unit;
    return true;
  }
  // Carry a chart only for observations taken with its stated test setup.
  const setup = /^at the (?:specified|required) (?:a\/c|ac) test settings,? /;
  const confirmation = /(?:^|(?<=\. ))(?:i|we) (?:followed|used) the (?:specified |prescribed )?chart (?:setup|settings)(?:, |\. |$)/;
  if (!setup.test(report) && !confirmation.test(report)) return;
  for (const [index, entry] of [report.replace(setup, "").replace(confirmation, "").replace(/\. $/, ""), ...updates].entries()) {
    for (const sentence of entry.split(/\.\s+|;\s*/)) {
      const table = chart.exec(sentence);
      if (table) {
        if (rows.size) return;
        for (const text of table[1].split(/,\s*(?:(?:and|or) )?| (?:and|or) /)) {
          const rowText = text.replace(/\boutside(?: air)?\b/g, "ambient");
          const reversed = ambientFirstRow.exec(rowText);
          const row = reversed ? [text, reversed[3], reversed[4], reversed[1], reversed[2]] : chartRow.exec(rowText);
          if (!row || !consistent(row[1], row[2]) || !consistent(row[3], row[4]) || rows.has(Number(row[3]))) return;
          rows.set(Number(row[3]), Number(row[1]));
        }
        continue;
      }
      const extraRow = index > 0 && suppliedMaximum.exec(sentence);
      if (extraRow) {
        const key = Number(extraRow[3]);
        if (key !== ambient || rows.has(key) || !consistent(extraRow[1], extraRow[2]) || !consistent(extraRow[3], extraRow[4])) return;
        rows.set(key, Number(extraRow[1]));
        continue;
      }
      for (let clause of sentence.split(/ and |,\s*/)) {
        if (index && new RegExp(`^${temperature}$`).test(clause) && (ambient === undefined) !== (vent === undefined)) {
          clause = (ambient === undefined ? "ambient is " : "center vent is ") + clause;
        }
        const sample = observed(clause);
        if (!sample || !consistent(String(sample.value), sample.unit.trim().slice(-1))) return;
        const isAmbient = /^(?:ambient|outside)/.test(sample.label);
        if (isAmbient && ambient === undefined) ambient = sample.value;
        else if (!isAmbient && vent === undefined) vent = sample.value;
        else return;
      }
    }
  }
  if (!rows.size || !units) return;
  const unit = units.toUpperCase();
  if (ambient === undefined) return { title: "Select the applicable chart row", detail: "The allowed vent temperature depends on ambient conditions.",
    question: "What was the measured ambient air temperature during the vent test?" };
  const max = rows.get(ambient);
  if (max === undefined) return { title: "The chart has no row for this ambient temperature", detail: `The reported ambient air was ${ambient} °${unit}.`,
    question: "What maximum vent temperature does the applicable service chart specify at that ambient temperature?" };
  if (vent === undefined) return { title: "Measure the center vent", detail: `This chart row permits up to ${max} °${unit}.`,
    question: "What was the center-vent temperature at the specified settings?" };
  const margin = Number((max - vent).toPrecision(10));
  return { title: margin === 0 ? "At the applicable maximum" : `${margin > 0 ? "Meets" : "Misses"} the applicable maximum by ${Math.abs(margin)} ${unit}`,
    detail: `At ${ambient} °${unit} ambient, the chart permits up to ${max} °${unit}. The vent measured ${vent} °${unit}. This checks outlet temperature only. Refrigerant charge and component condition require separate evidence.` };
}
