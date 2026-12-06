import type { ConsumerGuidance } from "./consumer-guidance";
import { transmissionServiceEvidence } from "./mechanical-measurement-evidence";
import { voltagePattern, voltsFromReading } from "./voltage-reading";

type Path = "feed" | "ground" | "supply";
type Reading = { value: number; limit?: number };
type Report = Partial<Record<Path, Reading>>;
const controller = /^(?:(?:my|the) )?(?:TCM|TECU|transmission (?:control module|controller))\b[:,]?\s*/i;
const loaded = /^(?:(?:(?:during|on) (?:the |that )?)?same loaded test|under (?:the |its )?(?:specified |operating )?load|with the controller under load)\b[:,]?\s*/i;
const staticReading = /\b(?:unplugged|unloaded|at rest|disconnected|key off|no load|continuity)\b/i;
const target = /^(?:(?:the |its )?(feed|positive|power|return|ground)(?:[- ](?:side|path))? (?:voltage )?(?:dropped|drops?|loss)|(?:controller |module )?(pin-to-pin voltage))\s*(?:(?:is|was|reads?|measures?|measured)\s*|[:=]\s*)?/i;
const sources = [{ label: "Eaton transmission controller power supply diagnosis", href: transmissionServiceEvidence.controllerSupply.source.url }];

function validVoltage(raw: string) {
  return !/^[+-]|M[Vv]$/.test(raw) && Number.isFinite(voltsFromReading(raw));
}

const sameLoadedTest = /^(?:(?:during|on) (?:the |that )?)?same loaded test\b/i;

function parseReadings(text: string, report: Report) {
  for (const clause of text.trim().replace(/[.!]$/, "").split(/\s*(?:;|,(?!\d)|\.\s+|\band\b)\s*/i)) {
    const limitOnly = /^(?:the )?(feed|ground) (?:max(?:imum)?|limit) (?:is )?(.+)$/i.exec(clause)
      ?? /^(?:the )?(supply) min(?:imum)? (?:is )?(.+)$/i.exec(clause);
    if (limitOnly) {
      const reading = report[limitOnly[1].toLowerCase() as Path];
      const raw = limitOnly[2];
      if (!reading || reading.limit !== undefined || raw.replace(voltagePattern, "#") !== "#" || !validVoltage(raw)) return false;
      reading.limit = voltsFromReading(raw);
      continue;
    }
    const label = target.exec(clause);
    if (!label) return false;
    const path: Path = label[2] ? "supply" : /return|ground/i.test(label[1]) ? "ground" : "feed";
    if (report[path]) return false;
    const data = clause.slice(label[0].length);
    const readings = [...data.matchAll(voltagePattern)];
    if (!readings.length || readings.some(([raw]) => !validVoltage(raw))) return false;
    const form = data.replace(voltagePattern, "#").trim();
    const limit = path === "supply" ? "(?:min(?:imum)?|lower limit)" : "(?:max(?:imum)?|upper limit)";
    if (form !== "#" && !new RegExp(`^#\\s*(?:\\(${limit}\\s*[:=]?\\s*#\\)|(?:vs\\.?\\s+)?${limit}\\s*[:=]?\\s*#)$`, "i").test(form)) return false;
    report[path] = { value: voltsFromReading(readings[0][0]), limit: readings[1] && voltsFromReading(readings[1][0]) };
  }
  return true;
}

const requests = /^(?:(?:are|were) (?:both|the|these) (?:paths|drops|power and ground) (?:ok(?:ay)?|good|in spec|within (?:their )?limits)|is (?:the |my )?(?:power supply|controller supply) (?:good|ok(?:ay)?|in spec)|what (?:does (?:this|that) (?:show|mean)|should I check))\?$/i;

export function controllerSupplyInquiry(inquiry: string, updates: readonly string[] = []): ConsumerGuidance | undefined {
  const initial = inquiry.trim();
  const loadFirst = loaded.exec(initial);
  const subject = loadFirst ? initial.slice(loadFirst[0].length) : initial;
  if (!controller.test(subject)) return;
  const text = (loadFirst ? "under load: " : "") + subject.replace(controller, "");
  const sentences = text.split(/[.!]\s+(?=[^?!.]+\?$)/);
  if (text.includes("?") && (sentences.length !== 2 || !requests.test(sentences[1]))) return;
  const findings = sentences[0];
  const report: Report = {};
  const supplyQuestion = /is (?:the |my )?(?:power|controller) supply/i.test(sentences[1] ?? "");
  const base = { topic: "MEASUREMENT", urgency: "UNDETERMINED", sources } as const;
  if (!loaded.test(findings)) {
    if (!staticReading.test(findings) && !/^drops (?:offline|out)[.!]?$/i.test(findings)) return;
    if (!updates.length) return { ...base, title: "Check controller voltage while the fault occurs",
      detail: "A controller can show battery voltage with the connector unplugged and still lose power when it draws current. Use the fitted transmission’s procedure and approved test points.",
      question: "During the specified load, what voltage is lost on the controller feed and ground, and what maximum does the manual give for each?" };
  } else if (!parseReadings(findings.replace(loaded, ""), report)) return;

  for (const update of updates) {
    const continuesTest = Object.keys(report).length > 0;
    if (!(continuesTest ? sameLoadedTest : loaded).test(update) || !parseReadings(update.replace(loaded, ""), report)) return;
  }

  const details: string[] = [];
  const missing: string[] = [];
  const excessive: string[] = [];
  for (const path of ["feed", "ground"] as const) {
    const reading = report[path];
    if (!reading || reading.limit === undefined) {
      missing.push(reading ? `the permitted maximum for the ${path} drop of ${reading.value} V` : `the ${path} drop and its permitted maximum`);
      continue;
    }
    const high = reading.value > reading.limit;
    if (high) excessive.push(path);
    details.push(`The ${path} lost ${reading.value} V, ${high ? "above" : "within"} its ${reading.limit} V maximum.`);
  }
  const supply = report.supply;
  const low = supply?.limit !== undefined && supply.value < supply.limit;
  if (supply?.limit !== undefined) details.push(`The controller received ${supply.value} V across its pins, ${low ? "below" : "meeting"} the stated ${supply.limit} V minimum.`);
  if (supplyQuestion && supply?.limit === undefined) missing.push(supply ? "the controller’s minimum operating voltage" : "the loaded pin-to-pin voltage and its specified minimum");
  if (missing.length) return { ...base, title: "Complete the loaded controller check", detail: details.join(" ") || "Each measured path needs its own applicable limit.",
    question: `For this same loaded test, can you supply ${missing.join(" and ")}?` };
  if (excessive.length) details.push("Localize the excess loss along each affected path using the fitted wiring diagram before considering a controller replacement.");
  else if (low) details.push("Check the source voltage under the same load.");
  else if (supply?.limit === undefined) details.push("To verify available supply voltage, compare the voltage across the controller power and ground pins during the fault with the fitted unit’s minimum.");
  return { ...base, title: excessive.length ? `Excess voltage loss on the ${excessive.join(" and ")} path${excessive.length > 1 ? "s" : ""}`
    : low ? "Controller voltage is low despite acceptable path drops" : "Both controller paths meet their drop limits", detail: details.join(" ") };
}
