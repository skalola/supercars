import { canonicalUnit, measurementUnits, units } from "./engineering-units";

const decimal = String.raw`[+−-]?(?:\d+(?:\.\d+)?|\.\d+)`;
const separator = String.raw`(?:,\s+(?:and\s+)?|\s+and\s+)`;
const unitPattern = measurementUnits.map((u) => u.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
const group = new RegExp(
  String.raw`\b(?:readings|measurements|drops|temperatures|pressures|voltages|samples|measures|measured)\s*(?:(?:are|were|of)\s+|[:=]\s*)?((?:${decimal}${separator}){1,15}${decimal})\s*(${unitPattern})(?![\w²³])`,
  "gu",
);

export function orderedReadings(text: string) {
  const groups = [];
  for (const match of text.matchAll(group)) {
    // A trailing unit scopes only a complete, contiguous list in this clause.
    if (/^(?:,\s*(?:and\s+)?|\s+and\s+)[+−-]?\d/.test(text.slice(match.index + match[0].length))) continue;
    // Specifications, hypothetical inputs and rejected readings are not observations.
    const prefix = text.slice(0, match.index).split(/[;!?]|\.(?!\d)/).at(-1) ?? "";
    if (/\b(?:if|hypothetical|example|specified|permitted|allowable|target|specification|discarded)\b/i.test(prefix)) continue;
    const start = match.index + match[0].indexOf(match[1]);
    const unit = canonicalUnit(match[2])!;
    const values = Array.from(match[1].matchAll(new RegExp(decimal, "gu")), (part) => ({
      start: start + part.index, end: start + part.index + part[0].length,
      quote: part[0], value: Number(part[0].replace("−", "-")), unit,
    }));
    groups.push({ start, end: match.index + match[0].length, values, unit });
  }
  return groups;
}

const requestVocabulary = new Set(("what whats which is are the a an it and or of in this that these those " +
    "share shares jointly both all same also their reading readings sample samples measurement measurements position positions highest lowest largest smallest " +
    "average mean arithmetic maximum minimum hottest coolest warmest coldest spread range difference between " +
    "value values calculate compute find identify give me how much does do they meet meets exceed exceeds " +
    "within above below limit allowed permitted specified by tie tied for equal to high low").split(" "));

function requestedStatistics(question: string) {
  return {
    low: /\b(?:lowest|smallest|coolest|coldest|minimum|low)\b/i.test(question),
    high: /\b(?:highest|largest|hottest|warmest|maximum|high)\b/i.test(question),
    mean: /\b(?:mean|average)\b/i.test(question),
    spread: /\b(?:spread|range|difference between)\b/i.test(question),
    limit: /\b(?:limit|allowed|permitted|specified)\b/i.test(question),
  };
}

// A binary subtraction cannot answer a request about an entire labeled series.
export function asksAboutSeries(question: string) {
  return Object.values(requestedStatistics(question)).some(Boolean);
}

// This branch answers descriptive statistics for one ordered series. Restrict it
// to requests it can finish. Diagnostic and mixed-unit inquiries stay with the planner.
export function describeOrderedReadings(report: string, question: string) {
  const groups = orderedReadings(report);
  if (groups.length !== 1 || /\b(?:not|correction|ignore|invalid|wrong|instead)\b/i.test(report)) return;
  const [series] = groups;
  // A measurement noun in the request must agree with the reported dimension.
  // Keep unsupported statistics, units, diagnoses and follow-up actions with the planner.
  const [firstQuestion, ...remaining] = question.toLowerCase().split(/,?\s+and\s+(?=(?:what|does|can|is|should)\b)/);
  const serviceQuestion = remaining.length === 1 && /\b(?:service|replacement|repair|reuse)\b/.test(remaining[0]);
  const statisticQuestion = serviceQuestion ? firstQuestion : question.toLowerCase();
  const words = statisticQuestion.match(/[\p{L}%]+/gu) ?? [];
  if (words.some((word) => !requestVocabulary.has(word) && word !== units[series.unit]) || /[\d/]/.test(question)) return;
  const wants = requestedStatistics(statisticQuestion);
  if (!Object.values(wants).some(Boolean) || (wants.limit && !wants.spread)) return;
  const limitPattern = new RegExp(
    String.raw`\b(?:maximum (?:allowed |permitted )?spread|(?:allowed|permitted) spread|spread limit)\s*(?:is\s+|of\s+|[:=]\s*)?(${decimal})\s*(${unitPattern})(?![\w²³])`, "gu",
  );
  const limits = Array.from(report.matchAll(limitPattern));
  if (wants.limit && (limits.length !== 1 || canonicalUnit(limits[0][2]) !== series.unit)) return;
  const values = series.values.map((q) => q.value);
  const low = Math.min(...values), high = Math.max(...values);
  const round = (n: number) => Number(n.toPrecision(10));
  const spread = round(high - low);
  if (!Number.isFinite(spread)) return;
  const positions = (n: number) => {
    const matches = values.flatMap((v, i) => v === n ? [i + 1] : []);
    return (matches.length === 1 ? "reading " : "readings ") + matches.join(" and ");
  };
  const delta = series.unit === "%" ? "percentage points" : series.unit;
  const mean = round(values.reduce((sum, n) => sum + n / values.length, 0));
  if (wants.mean && !Number.isFinite(mean)) return;
  const title = wants.spread ? `Spread: ${spread} ${delta}.`
    : wants.mean ? `Mean: ${mean} ${series.unit}.` : wants.low ? `Lowest: ${low} ${series.unit}.` : `Highest: ${high} ${series.unit}.`;
  let detail = `Lowest: ${low} ${series.unit} (${positions(low)}). Highest: ${high} ${series.unit} (${positions(high)}). Positions follow the supplied order.`;
  if (wants.mean && wants.spread) detail += ` Mean: ${mean} ${series.unit}.`;
  if (wants.limit) {
    const limit = Number(limits[0][1].replace("−", "-"));
    if (!Number.isFinite(limit) || limit < 0) return;
    detail += spread > limit
      ? ` The spread exceeds the supplied maximum of ${limit} ${delta} by ${round(spread - limit)} ${delta}.`
      : ` The spread meets the supplied maximum of ${limit} ${delta}.`;
  }
  if (serviceQuestion) {
    detail += " These statistics describe the reported sample. A service decision also requires the applicable inspection procedure, service limits and component condition.";
    if (/\b(?:rotor|disc|disk)\b/i.test(report) && units[series.unit] === "length") {
      detail += " Confirm circumferential thickness measurements at a common radius, the permitted thickness variation and the minimum remaining thickness for this disc.";
    }
  }
  return { title, detail, equivalentAnswers: [title] };
}
