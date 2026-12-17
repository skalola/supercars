import { workshopReport } from "./workshop-report";
import { lengthUnit, reading } from "./measurement-quantity";
import type { ConsumerGuidance } from "./consumer-guidance";

type SeriesReply = Pick<ConsumerGuidance, "title" | "detail" | "question">;
const corners: Record<string, string> = {
  fl: "Front left", lf: "Front left", fr: "Front right", rf: "Front right",
  rl: "Rear left", lr: "Rear left", rr: "Rear right",
};
const sample = new RegExp(String.raw`^(?:(fl|lf|fr|rf|rl|lr|rr|(?:front|rear)[ -](?:left|right))\s*(?:[:=]\s*|\s+))?(\d+(?:\.\d+)?|\.\d+)\s*(${lengthUnit}|in|km\/h|kph|kmh|mph)?$`, "i");
const ordinal = ["First", "Second", "Third", "Fourth"];

function unitName(raw: string) {
  if (/^(?:km\/h|kmh|kph)$/.test(raw)) return "km/h";
  if (raw === "mph") return raw;
  return reading("0", raw).unit;
}

// Accept one trailing shared unit or a unit on every sample. Consume every
// list element so missing channels and extra observations cannot shift indexes.
function readSeries(text: string) {
  // "4,5 and 4,6" can be two decimal-comma readings. Do not silently
  // reinterpret ambiguous adjacent whole numbers as extra positions.
  if (/(?:^|[\s,])\d+,\d+(?=\s*(?:[a-z]|,|$))/i.test(text)) return;
  const tokens = text.trim().split(/\s*,\s*(?:and\s+)?|\s+and\s+/);
  if (tokens.length < 2 || tokens.length > 16) return;
  const samples = [];
  for (const token of tokens) {
    const hit = sample.exec(token);
    if (!hit || !Number.isFinite(Number(hit[2]))) return;
    const name = hit[1]?.replace("-", " ");
    const label = name && (corners[name] ?? name[0].toUpperCase() + name.slice(1));
    samples.push({ value: Number(hit[2]), label, unit: hit[3] && unitName(hit[3]) });
  }
  const unit = samples.at(-1)?.unit;
  const units = samples.map(s => s.unit).filter(Boolean);
  if (!unit || (units.length !== 1 && units.length !== samples.length) || units.some(u => u !== unit)) return;
  const labels = samples.map(s => s.label).filter(Boolean);
  if (labels.length && (labels.length !== samples.length || new Set(labels).size !== labels.length)) return;
  return { samples, unit };
}

const pointCount: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
const radialPosition = /\b(?:at|on) (?:the |a )?same radius(?: of (?:one|the same) (?:brake )?(?:rotor|disc|disk))?\b|\bat (?:the )?same distance from (?:the )?(?:center|centre|edge)\b/;
const locations = /\bat (\d+|two|three|four|five|six|seven|eight|several|multiple) (?:equally spaced |evenly spaced )?(?:points|spots|locations)\b/;
const disc = "(?:brake )?(?:rotor|disc|disk)";
const rotorSubject = new RegExp(String.raw`(on (?:one|the same) ${disc})\s*,\s*(?=i )`);
const rotorSuffix = new RegExp(String.raw` (?:on|around) (?:one|the same) ${disc}$`);
const rotorList = new RegExp(String.raw`^(?:(?:(?:the|my|one) )?${disc} thickness(?: (?:readings|measurements))?\s*(?:are|were|reads?|measures?|:|=)|(?:(?:on (?:one|the same) ${disc} )?i (?:measured|got|recorded)(?: (?:the )?(?:thickness of (?:one|the) ${disc}|(?:one|the) ${disc}(?: thickness)?))?\s*:?))\s*(.+)$`);
const asksSpread = /^(?:what(?: is|['’]s) (?:the |my |its )?(?:(?:measured|observed) )?(?:(?:rotor|disc|disk) )?(?:thickness variation|variation|spread|dtv)|how much (?:thickness )?variation (?:is there|did i measure))\?$/;
const clarifyRotor = { title: "Check the rotor measurements", detail: "Thickness variation compares the highest and lowest thickness around one rotor at a common radius.",
  question: "What were the thickness readings and units at separate points on the same radius of one rotor?" };

function rotorSpread(report: string, question: string): SeriesReply {
  const points = locations.exec(report);
  // Preserve the scope (one disc, common radius) while separating the
  // sampling description from the list. The list parser consumes every value.
  const angularPositions = /\bat (?:equal angular intervals|(?:evenly|equally) spaced (?:points|locations|intervals))\b/;
  const scopedSeries = new RegExp("^on (?:one|the same) "+disc+",?\\s+(?=thickness (?:readings|measurements))");
  const cleaned = report.replace(scopedSeries, "rotor ").replace(angularPositions, "")
    .replace(radialPosition, "").replace(locations, "")
    .replace(rotorSubject, "$1 ").replace(/^[\s,.]+/, "").replace(/\s+/g, " ").trim();
  const match = rotorList.exec(cleaned.replace(rotorSuffix, ""));
  const plain = /^(?:i have (?:brake )?rotor thickness readings of|a (?:brake )?rotor measures) (.+)$/.exec(cleaned);
  const list = match ?? plain;
  const values = list && readSeries(list[1]);
  if (!values || !["mm", "in"].includes(values.unit) || values.samples.some(s => s.label || s.value <= 0)) return clarifyRotor;
  const count = points && (pointCount[points[1]] ?? Number(points[1]));
  if (count !== null && Number.isFinite(count) && count !== values.samples.length) return clarifyRotor;
  if (!radialPosition.test(report)) return { ...clarifyRotor, question: "Were those readings taken at the same radius on one rotor?" };
  const thickness = values.samples.map(s => s.value);
  const high = Math.max(...thickness), low = Math.min(...thickness);
  const spread = Number((high - low).toPrecision(10));
  const thicknessKnown = /\b(?:thickness|dtv)\b/.test(`${report} ${question}`);
  return { title: `${spread} ${values.unit}`,
    detail: `Across the ${thickness.length} reported points, the highest reading was ${high} ${values.unit} and the lowest was ${low} ${values.unit}. Their difference is ${spread} ${values.unit}.${thicknessKnown ? " Compare it with the applicable rotor thickness-variation specification before deciding on service." : ""}` };
}

const straightTravel = /\b(?:during (?:straight[, ]+steady|steady[, ]+straight) travel|(?:while )?(?:driving|travelling|traveling|rolling) straight (?:and steady|at (?:a )?(?:steady|constant) speed))\b/;
const allRolling = /\b(?:(?:while|with|and) )?all (?:four |4 )?wheels (?:are |were )?(?:(?:seen|observed|visibly) )?(?:rolling|turning)\b/;
const speedList = /^(?:(?:a|the|my) )?(?:(?:abs |scan tool )?wheel[ -]speeds?(?: (?:trace|signals|readings|snapshot|data))?|abs live data)\s*(?:shows?|reads?|were|are|:|=)\s*:?\s*(.+)$/;
const asksSignal = /^(?:which (?:wheel(?:[ -]speed)? |abs )?(?:signal|channel|reading|wheel) (?:needs (?:confirmation|checking)|(?:should (?:i|we) (?:check|confirm)(?: first)?)|(?:is|looks) (?:the outlier|different|off))|which (?:one|wheel) (?:stands out|should (?:i|we) check(?: first)?)|what(?: is|['’]s) the outlier)\?$/;
const clarifySpeeds = { title: "Compare the four wheel-speed signals", detail: "A useful comparison needs four channels from the same straight, steady capture and an observation of wheel motion.",
  question: "What did each channel read at the same instant, in which units, and were all four wheels rolling?" };

function wheelOutlier(report: string): SeriesReply {
  const cleaned = report.replace(straightTravel, "").replace(allRolling, "").trim().replace(/^[,.\s]+|[,.\s]+$/g, "").trim();
  const match = speedList.exec(cleaned.replace(/\s+/g, " "));
  const series = match && readSeries(match[1]);
  if (!series || !["mph", "km/h"].includes(series.unit) || series.samples.length !== 4) return clarifySpeeds;
  if (!straightTravel.test(report)) return { ...clarifySpeeds, question: "Were all four wheels rolling during the same straight, steady capture?" };
  if (!allRolling.test(report)) return { ...clarifySpeeds, question: "Were all four wheels observed rolling during that capture?" };
  const { samples, unit } = series;
  const speeds = samples.map(s => s.value);
  const stopped = speeds.filter(v => v === 0).length;
  if (stopped > 1) return { title: "Multiple channels report zero", detail: `${stopped} channels show zero despite all four wheels being observed rolling. Confirm the capture and those channels together.` };
  if (speeds.every(v => v === speeds[0])) return { title: "All four readings agree", detail: `Every channel reports ${speeds[0]} ${unit} in this capture.` };
  // Only flag a nonzero extreme when its gap to the nearest peer exceeds
  // the entire spread of the other three. This ranks this capture only.
  const [lowest, second, third, highest] = [...speeds].sort((a, b) => a - b);
  const gap = (high: number, low: number) => Number((high - low).toPrecision(10));
  let index = speeds.indexOf(0);
  if (index < 0 && gap(second, lowest) > gap(highest, second)) index = speeds.indexOf(lowest);
  if (index < 0 && gap(highest, third) > gap(third, lowest)) index = speeds.indexOf(highest);
  if (index < 0) return { title: "No unique wheel-speed outlier", detail: "Neither extreme is separated from its nearest peer by more than the spread of the other three readings. Compare the labeled traces over the same interval." };
  const { label, value } = samples[index];
  const peers = speeds.filter((_, i) => i !== index).join(", ");
  const comparison = value === 0 ? "It reads zero despite observed wheel motion." : "Its gap to the nearest peer exceeds the spread of the other three in this capture.";
  return { title: label ?? ordinal[index], detail: `The ${label?.toLowerCase() ?? ordinal[index].toLowerCase()} channel reports ${value} ${unit}. The other channels report ${peers} ${unit} while all four wheels are rolling. ${comparison} ${label ? "Confirm that channel on the trace." : "Match that list position to its scan-tool wheel label."} A single capture cannot identify the failed component.` };
}

export function interpretMeasurementSeries(report: string, question: string): SeriesReply | undefined {
  const spreadQuestion = question.replace(/,? and (?:does (?:it|this|that)(?: alone)? (?:warrant replacement|prove the rotor must be replaced)|is replacement justified)\?$/, "?");
  if ((asksSpread.test(spreadQuestion) || /^(?:what thickness variation did i measure|how much thickness variation is present)\?$/.test(spreadQuestion)) && /\b(?:rotor|disc|disk)\b/.test(report)) return rotorSpread(report, question);
  if (asksSignal.test(question) && /\b(?:wheel[ -]speeds?|abs live data)\b/.test(report)) return wheelOutlier(report);
}

// Only explicit setup confirmations can supplement the preceding series.
// A fresh capture, a bare "yes", or new values must stand on their own.
function confirmedCondition(message: string) {
  const text = message.trim().toLowerCase().replace(/[.!]$/, "");
  if (/^(?:yes,? )?(?:all (?:the )?(?:points|readings) (?:were|are) |i measured )?(?:at|on) the same radius (?:on|of) (?:one|the same) (?:rotor|disc|disk)$/.test(text)) return "at the same radius";
  if (/^(?:yes,? )?all (?:four|4) wheels were (?:visibly )?rolling$/.test(text)) return "all four wheels were rolling";
  if (/^(?:yes,? )?all (?:four|4) wheels were rolling (?:while driving straight at a steady speed|during straight steady travel)$/.test(text)) return "during straight steady travel all four wheels were rolling";
}

export function isSeriesConditionReply(message: string) {
  return confirmedCondition(message) !== undefined;
}

export function completeMeasurementSeries(report: string, question: string, message: string) {
  const condition = confirmedCondition(message);
  if (!condition || !interpretMeasurementSeries(report, question)?.question) return;
  return interpretMeasurementSeries(`${report} ${condition}`, question);
}

const thicknessLimit = new RegExp(String.raw`^(?:(?:a|the|this) ${disc} (?:is stamped |has (?:a )?)?)?(?:min(?:imum)? th(?:ickness)?|discard thickness|wear limit)\s*(?:(?:is|of)\s+|[:=]\s*)?(\d+(?:\.\d+)?|\.\d+)\s*(mm|in(?:ches)?)$`);
const thicknessSamples = new RegExp(String.raw`^(?:(\d+|two|three|four|five|six|seven|eight) )?(?:valid )?(?:${disc} )?thickness (?:readings|measurements)(?: on (?:one|a|the) ${disc})? (?:are|were) (.+)$`);

const stampedMinimum = new RegExp(String.raw`^(?:(?:i|we) have |(?:i|we) measured )?(?:a |the |this )?${disc} (?:is )?(?:stamped|marked) (\d*\.?\d+)\s*(mm|in(?:ches)?) (?:min(?:imum)?(?: thickness)?|discard thickness)$`);
const sweptReadings = /^(?:my |our |the )?(?:(\d+|two|three|four|five|six|seven|eight) )?(?:valid )?(?:thickness )?(?:readings|measurements) (?:from|on|around) the swept surface (?:are|were) (.+)$/;
const drumLimit = /^(?:(?:the )?service (?:sheet|manual) (?:allows|lists|specifies) (?:a )?)?(?:max(?:imum)? (?:brake )?drum inside diameter|maximum inside diameter of (?:this|the) drum) (?:is |of )?(\d*\.?\d+)\s*(mm|in(?:ches)?)$/;
const drumSamples = /^(?:the )?(?:(\d+|two|three|four|five|six|seven|eight) )?(?:valid )?(?:inside )?diameters on (?:this|one|the) (?:brake )?drum (?:are|were) (.+)$/;

export function brakeWearLimit(report: string, question: string, updates: readonly string[]): SeriesReply | undefined {
  const drum = /\bdrum\b/.test(report);
  const machining = !drum && /\b(?:resurfacing|resurface|machining|machine|refinishing|refinish)\b/.test(question)
    && !/\b(?:another|other|front|rear|left|right|different|pad|caliper|drum)\b/.test(question);
  if (drum ? !/size limit|diameter limit|maximum diameter/.test(question)
    : !/\b(?:disc|disk|rotor)\b/.test(report) || !machining && !/thickness check|wear limit|minimum thickness|discard thickness|thickness limit/.test(question)) return;
  const limitPattern = drum ? drumLimit : thicknessLimit;
  const samplesPattern = drum ? drumSamples : thicknessSamples;
  let limit: { value: number; unit: string } | undefined;
  let series: { unit: string; samples: { value: number; label?: string }[] } | undefined;
  for (const [index, observation] of [report, ...updates].entries()) {
    for (const statement of workshopReport(observation)) {
      if (statement.role === "planned") continue;
      const clause = statement.text;
      if (statement.role === "conclusion" && /^(?:the |my |our )?average (?:looks|seems) (?:good|okay|fine|normal|acceptable)$/.test(clause)) continue;
      const spec = limitPattern.exec(clause) ?? (!drum ? stampedMinimum.exec(clause) : null) ?? (index > 0 && series && !limit ? limitPattern.exec((drum ? "maximum drum inside diameter " : "min th ") + clause) : null);
      if (spec && !limit && Number(spec[1]) > 0 && Number.isFinite(Number(spec[1]))) {
        limit = { value: Number(spec[1]), unit: unitName(spec[2]) };
        continue;
      }
      const lowest = !drum && /^(?:my|our|the) (?:smallest|lowest|thinnest) (?:valid |measured )?(?:thickness |rotor thickness )?(?:reading|measurement) (?:is|was) (\d*\.?\d+)\s*(mm|in(?:ches)?)$/.exec(clause);
      if (lowest && !series && Number(lowest[1]) > 0 && Number.isFinite(Number(lowest[1]))) {
        const unit = unitName(lowest[2]);
        series = { samples: [{ value: Number(lowest[1]) }], unit };
        continue;
      }
      const match = samplesPattern.exec(clause) ?? (!drum ? sweptReadings.exec(clause) : null);
      if (!match || series) return;
      series = readSeries(match[2]);
      if (!series || !["mm", "in"].includes(series.unit) || series.samples.some(s => s.label || s.value <= 0)
        || (match[1] && (pointCount[match[1]] ?? Number(match[1])) !== series.samples.length)) return;
    }
  }
  if (!series) return;
  const bound = drum ? "maximum" : "minimum";
  const point = drum ? "largest" : "thinnest";
  const observed = (drum ? Math.max : Math.min)(...series.samples.map(s => s.value));
  if (!limit || limit.unit !== series.unit) return { title: `Confirm the ${drum ? "drum" : "disc"} wear specification`,
    detail: `The ${point} reported point measures ${observed} ${series.unit}.`,
    question: `What ${drum ? "maximum inside diameter" : "minimum thickness"} in ${series.unit === "in" ? "inches" : series.unit} is specified for this ${drum ? "drum" : "disc"}?` };
  const margin = Number((observed - limit.value).toPrecision(10));
  const title = margin === 0 ? `At the ${bound}` : `${margin < 0 ? "Below" : "Above"} ${bound} by ${Math.abs(margin)} ${series.unit}`;
  if (machining) {
    const decision = margin <= 0
      ? "Resurfacing removes material. It cannot restore thickness or leave this rotor at or above the minimum after a cut."
      : "The reported thickness exceeds the discard limit. Before authorizing resurfacing, verify the fitted rotor’s machining procedure and required finished thickness.";
    return { title, detail: `The thinnest measured point is ${observed} ${series.unit} against a minimum of ${limit.value} ${series.unit}. ${decision}` };
  }
  return { title, detail: `The ${point} measured point is ${observed} ${series.unit} against a ${bound} of ${limit.value} ${series.unit}. This comparison covers the sampled points only.` };
}
