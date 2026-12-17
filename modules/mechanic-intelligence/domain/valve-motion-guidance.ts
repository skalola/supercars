import type { ConsumerGuidance } from "./consumer-guidance";
import { measurementRevision, measurementStatements } from "./measurement-report";
import { valveMotionEvidence as evidence } from "./valve-motion-evidence";

const centerline = /\bintake (?:cam(?:shaft)? |lobe )?cent(?:er|re)line\b/;
const geometry = /\b(?:cam(?:shaft)? lobe|lobe height|base[- ]circle (?:diameter|radius))\b/;
const travel = /\b(?:(?:valve|rocker) (?:lift|travel|motion)|lift at the (?:valve|retainer)|(?:intake|exhaust) valve (?:barely (?:moves|opens)|has (?:low|reduced|less) lift))\b/;
// "Valve travel" is also used for electronic and pneumatic actuators.
const valvetrainContext = /\b(?:valvetrain|valve train|cam(?:shaft)?|lobes?|rockers?|lifters?|retainers?|followers?|pushrods?|(?:intake|exhaust|cylinder head) valves?|valve lift|lift at the valve)\b/;
const livePhase = /\b(?:vvt|cvvt|phaser|cam(?:shaft)? (?:timing|angle|position|phase))\b/;
const scan = /\b(?:scanner|scan[- ](?:data|tool)|pid|desired|commanded|requested|feedback)\b/;
const uncertain = /\b(?:no|not|never|without|unsure|unknown|maybe|possibly|either|instead|hypothetical|estimated|unconfirmed|earlier test|previous test|didn['’]t|wasn['’]t|different|another)\b/;
const value = String.raw`(\d+(?:\.\d+)?|\.\d+)`;
const length = String.raw`(mm|millimet(?:er|re)s?|inches|inch|in)\b`;
const angle = String.raw`(?:°|deg(?:ree)?s?\.?)\s*(atdc)\b`;

function reply(method: keyof typeof evidence, title: string, detail: string, question?: string): ConsumerGuidance {
  const { source } = evidence[method];
  return { urgency: "UNDETERMINED", title, detail, question, sources: [{ label: source.publisher + " " + (method === "control" ? "cam control reference" : "valvetrain reference"), href: source.url }] };
}

// A pair is usable only when both quantities have a single labeled reading.
// Reject a supplied range or alternatives instead of taking its first endpoint.
function reading(text: string, label: string, units: string) {
  const pattern = new RegExp(String.raw`\b(?:${label})\s*(?:(?:is|was|of|at|reads?)\s+|[:=]\s*)?${value}\s*${units}(?![/\w])`, "gi");
  const hits = [...text.matchAll(pattern)];
  if (hits.length !== 1) return undefined;
  const [hit] = hits;
  if (/^\s*(?:to|or|through|-|±)\s*[-+]?\d/.test(text.slice(hit.index + hit[0].length))) return undefined;
  const amount = Number(hit[1]);
  return Number.isFinite(amount) ? { amount, unit: hit[2].startsWith("m") ? "mm" : hit[2] === "atdc" ? "ATDC" : "in" } : undefined;
}

const magnitude = (n: number) => Number(Math.abs(n).toFixed(6));
function compareCenterline(text: string) {
  const ask = () => reply("phase", "Confirm the intake centerline reference", evidence.phase.relationship,
    "What were the measured and specified intake centerlines, both in crank degrees ATDC for the same cam in its prescribed base state?");
  const reported = measurementStatements(text);
  const measured = reading(reported, "(?:measured|actual)(?: intake)?(?: centerline)?", angle);
  const specified = reading(reported, "(?:specified|reference|target|cam card)(?: intake)?(?: centerline)?", angle);
  if (!measured || !specified || !/\b(?:crank(?:shaft)? degrees?|crank degree wheel|degree wheel)\b/.test(reported)
    || uncertain.test(text) || /\b(?:cam(?:shaft)? degrees?|btdc|abdc|bbdc|exhaust|bank 1.*bank 2|bank 2.*bank 1)\b/.test(text)
    || measured.amount > 180 || specified.amount > 180) return ask();
  const delta = measured.amount - specified.amount;
  const title = delta === 0 ? "The intake centerline matches its reference"
    : `The intake centerline is ${magnitude(delta)} crank degrees ${delta > 0 ? "later" : "earlier"}`;
  return reply("phase", title, `Measured ${measured.amount}° ATDC against ${specified.amount}° ATDC. Check the engine-specific tolerance and base timing setup. Peak valve travel needs a separate lift measurement.`);
}

function lobeLift(text: string) {
  const reported = measurementStatements(text);
  const height = reading(reported, "(?:(?:overall|maximum) )?(?:cam )?lobe height|heel[- ]to[- ](?:nose|toe) height", length);
  const base = reading(reported, "base[- ]circle diameter", length);
  if (!height || !base || height.unit !== base.unit || height.amount < base.amount || base.amount <= 0
    || uncertain.test(text) || /\b(?:radius|journal|two lobes|other lobe|exhaust.*intake|intake.*exhaust)\b/.test(text)
    || new Set([...text.matchAll(/\b(?:cylinder|lobe)\s*#?\s*(\d+)\b/g)].map(hit => hit[1])).size > 1)
    return reply("geometry", "Confirm the two cam lobe dimensions", evidence.geometry.relationship,
      "What are the overall lobe height and base-circle diameter for the same lobe, in the same units?");
  return reply("geometry", `Cam lobe lift is ${magnitude(height.amount - base.amount)} ${height.unit}`,
    `Subtract the base-circle diameter (${base.amount} ${base.unit}) from the heel-to-nose height (${height.amount} ${height.unit}). To evaluate lost motion, compare travel at the specified valve or follower measurement point.`);
}

function valveTravel(text: string) {
  const common = () => reply("travel", "Trace valve travel from the lobe to the valve", evidence.travel.relationship,
    "How does the affected valve compare with a matching valve at the same measurement point and lift setting, and how does travel compare at the follower?");
  const reported = measurementStatements(text);
  const ids = [...reported.matchAll(/\bcyl(?:inder)?\s*#?\s*(\d+)\b/g)].map(hit => hit[1]);
  const sameSetup = /\b(?:same|matched) (?:profile|lift (?:mode|setting))\b/.test(reported)
    && /\b(?:retainers?|same (?:measurement |measuring )?point)\b/.test(reported);
  if (!sameSetup || uncertain.test(text) || ids.length !== 2
    || (/\bintake\b/.test(text) === /\bexhaust\b/.test(text))
    || /\b(?:lobe height|pushrod|push rod|follower|rocker side|deactivated|disabled)\b/.test(text)) return common();
  const [first, second] = ids.map(id => reading(reported, String.raw`cyl(?:inder)?\s*#?\s*${id}`, length));
  if (!first || !second || first.unit !== second.unit || ids.some(id => Number(id) < 1)
    || Number(ids[0]) === Number(ids[1])) return common();
  const delta = first.amount - second.amount;
  const title = delta === 0 ? "Both valves have the same reported travel"
    : `Cylinder ${delta < 0 ? ids[0] : ids[1]} has ${magnitude(delta)} ${first.unit} less valve travel`;
  const detail = `Cylinder ${ids[0]} measured ${first.amount} ${first.unit} and cylinder ${ids[1]} measured ${second.amount} ${second.unit}. Compare both with the service limits for this lift setting.`;
  return reply("travel", title, detail, delta === 0 ? "Does the intake or exhaust event occur at the specified crank angle?"
    : "Does the difference also appear at the corresponding follower or lobe?");
}

export function intakeClosingExplanation(inquiry: string): ConsumerGuidance | undefined {
  if (!/\b(?:why|explain|how (?:can|could|does|would)|what (?:happens|effect))\b/i.test(inquiry) ||
      !/\b(?:cranking (?:pressure|compression)|(?:pressure|compression) (?:while|during) cranking)\b/i.test(inquiry)) return;
  const delayedEvent = /\b(?:late (?:intake|inlet)[ -]valve (?:closure|closing)|(?:intake|inlet) valve (?:clos(?:es|ing) (?:too |very )?late(?:r)?|(?:remains|stays) open (?:as|while|after|into)))\b/i;
  if (!delayedEvent.test(inquiry) || /\b(?:how (?:much|many)|calculate|specification|safe to|should I (?:drive|replace))\b/i.test(inquiry)) return;
  return { ...reply("phase", "Later intake closing shortens the effective compression stroke", evidence.phase.intakeClosing),
    informationalObjective: true };
}

export function valveMotionGuidance(stem: string, earlier?: string): ConsumerGuidance | undefined {
  const prior = earlier?.split(/(?:^|\s)A[.)]\s+/i)[0].toLowerCase() ?? "";
  // Only the topic can carry over. Both dimensions or both angles must come
  // from the current record, including after a correction or new test.
  const record = measurementRevision(stem)?.text ?? stem;
  const asksPhase = centerline.test(stem) || (centerline.test(prior) && /\batdc\b/.test(record));
  const asksGeometry = geometry.test(stem) || (geometry.test(prior) && /\b(?:base[- ]circle|lobe height)\b/.test(record));
  const electronicReading = /\b(?:scanner|scan[- ](?:tool|data)|pid)\b/.test(record)
    || (scan.test(record) && !/\bdegree wheel\b/.test(record));
  if ((livePhase.test(stem) || asksPhase) && electronicReading) return reply("control", "Compare cam command and feedback", evidence.control.relationship,
    "Does the same cam follow its target as load changes, and have its mechanical timing and position reference been verified?");
  if (asksPhase) return compareCenterline(record);
  if (asksGeometry && /\b(?:height|diameter|radius|heel|base[- ]circle)\b/.test(record)) return lobeLift(record);
  if ((travel.test(stem) && valvetrainContext.test(record))
    || (travel.test(prior) && /\bretainers?\b/.test(record))) return valveTravel(record);
  if (/\b(?:cam|valve) timing\b/.test(stem) && /\b(?:compression|cranking|intake closing)\b/.test(stem))
    return reply("phase", "Check when the intake valve closes", evidence.phase.intakeClosing,
      "Does the event occur at the specified crank angle, and does the valve reach its specified lift?");
  return undefined;
}
