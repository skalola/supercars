import { drivelineMotionSources } from "./driveline-motion-sources";
import { workshopReport } from "./workshop-report";

const stationary = /\b(?:while|when) (?:the (?:car|vehicle) is |it is |i am )?(?:parked|stopped|stationary)\b|\bat (?:a )?standstill\b/;
const tracksEngine = /\b(?:changes?|changed|rises?|rose|increases?|varies|varied|tracks?|follows?) (?:in pitch )?(?:(?:with|as) )?(?:the )?engine (?:speed|rpm|revs)\b/;
const symptom = /\b(?:whin(?:e|es|ing)|whirr?\w*|hum\w*|growl\w*|rattl\w*|vibrat\w*|noise|buzz\w*)\b/;
const exceptions = /\b(?:no|not|never|only when moving|stops? when|disappears?|goes away|used to|before|after|until|except|instead|although|whereas|but|or|didn't|doesn't|isn't|wasn't|dyno\w*|rollers?|lift(?:ed)?|stands?|wheels? (?:turning|rotating)|spinning|rolling|coasting|towed|driving|mph|km\/h)\b/;

export function stationaryRotation(report: string, question: string) {
  if (!/\b(?:wheel|hub) bearings?\b|\b(?:rotating|rotational) source\b/.test(question)
    || !/\b(?:cause|causing|explain|blame|suspect|source|implicate|indicate|prove|rule out|responsible|account for)\b/.test(question)
    || /\b(?:cost|replace|torque|safe|drive|if|roller|dyno|lift|spinning|speed limit)\b/.test(question)) return;
  const observations = workshopReport(report);
  if (observations.length !== 1 || observations[0].role !== "observation") return;
  const text = observations[0].text;
  if (!stationary.test(text) || !tracksEngine.test(text) || !symptom.test(text) || exceptions.test(text)) return;
  const source = drivelineMotionSources.gmVibrationOrders;
  return { title: "Localize the noise among the parts turning at a standstill",
    detail: "With the car stopped on the ground, its road wheels and hubs are stationary. Wheel-bearing rotation cannot explain that occurrence. The engine and its accessories can still turn, as can a transmission input depending on the transmission and clutch state. Have the shop reproduce the noise at the same engine rpm and localize it. On a manual in neutral, compare clutch engaged and disengaged at that rpm. A change narrows the search without identifying a failed part.",
    sources: [{ label: source.title, href: source.href }, { label: "GM manual transmission neutral noise and clutch state", href: "https://static.nhtsa.gov/odi/tsbs/2014/MC-10126251-9999.pdf" }],
    urgency: "UNDETERMINED" as const };
}
