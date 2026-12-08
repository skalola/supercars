import type { ConsumerGuidance } from "./consumer-guidance";
import { circuitTestPlan } from "./circuit-test-plan";
import { electricalCircuitSources } from "./electrical-circuit-sources";
import { voltagePattern, voltsFromReading } from "./voltage-reading";

const moduleName = "engine controller|engine control module|ecm|pcm|ecu";
const voltage = `(${voltagePattern.source})`;
const minimum = new RegExp(String.raw`^(?:(?:an?|the|my|our) )?(${moduleName}) (?:needs|requires) (?:at least|a minimum of) ${voltage} (?:during cranking|while cranking)(?: in this example)?$`, "i");
const namedMinimum = new RegExp(String.raw`^(?:(?:the|my|our) )?(${moduleName}) cranking (?:voltage )?minimum (?:is|was) ${voltage}$`, "i");
const crankingPrefix = /^(?:on (?:the|that) same crank|during (?:the |that )?(?:same )?(?:crank|cranking capture)|during cranking|while cranking|in (?:the|that) same cranking capture)[, ]+/;
const location = new RegExp(String.raw`^(?:the )?(battery posts|battery terminals|${moduleName}|controller|it) (?:records?|recorded|shows?|showed|reads?|measured|measures?|(?:remains?|stays?) at|was at|was|is at|is) ${voltage}(?: (during cranking|while cranking|at rest|before cranking|after cranking|yesterday))?$`, "i");
const asks = /^(?:what (?:should be locali[sz]ed first|should (?:i|we) (?:check|test|locali[sz]e) (?:first|next)|does (?:this|that) (?:show|suggest))|where should (?:i|we) (?:look|start))\?$/;
const { title: label, href } = electricalCircuitSources.flukeCircuitDrop;
const sources = [{ label, href }];

type Reading = { point: "battery" | "controller"; volts: number; event?: string; otherModule?: string };
function readPoint(text: string, controller: string): Reading | undefined {
  const hit = location.exec(text);
  if (!hit) return;
  const name = hit[1], volts = voltsFromReading(hit[2]);
  if (!Number.isFinite(volts) || volts < 0 || volts > 18) return;
  if (name.startsWith("battery")) return { point: "battery", volts, event: hit[3] };
  const otherModule = (name === controller || name === "it" || name === "controller") ? undefined : name;
  return { point: "controller", volts, event: hit[3], otherModule };
}

function capture(report: string) {
  const [requirement, ...statements] = report.split(/\.\s+|;\s*/);
  const spec = minimum.exec(requirement) ?? namedMinimum.exec(requirement);
  if (!spec || !statements.length || statements.length > 2) return;
  const limit = voltsFromReading(spec[2]);
  if (!(limit > 0 && limit <= 18)) return;
  const readings: Reading[] = [];
  let paired = false;
  for (const statement of statements) {
    const sharedEvent = crankingPrefix.test(statement);
    const fields = statement.replace(crankingPrefix, "").split(/ (?:while|and) (?!cranking\b)/);
    if (fields.length > 2) return;
    for (const field of fields) {
      const reading = readPoint(field, spec[1]);
      if (!reading || readings.some(prior => prior.point === reading.point)) return;
      reading.event ??= sharedEvent ? "during cranking" : undefined;
      readings.push(reading);
    }
    // Adjacent readings joined only by "and" do not establish a common load.
    paired ||= fields.length === 2 && (sharedEvent || / while (?!cranking\b)/.test(statement));
  }
  const battery = readings.find(r => r.point === "battery"), controller = readings.find(r => r.point === "controller");
  return { name: spec[1], limit, controller, battery, paired };
}

type Capture = NonNullable<ReturnType<typeof capture>>;
type Reply = Pick<ConsumerGuidance, "title" | "detail" | "sources" | "question" | "nextTest">;
const cranking = (r: Reading) => r.event === "during cranking" || r.event === "while cranking";
function evaluate({ name, limit, battery, controller, paired }: Capture): Reply {
  const nameForDisplay = name.length === 3 ? name.toUpperCase() : name;
  const sharedCrank = paired && [controller, battery].every(r => !r?.event || cranking(r));
  const matched = (r: Reading) => !r.otherModule && (cranking(r) || (!r.event && sharedCrank));
  const readings = [controller, battery].flatMap(r => r ? [`${r.point === "battery" ? "battery posts" : (r.otherModule?.toUpperCase() ?? "controller")} ${r.volts} V${r.event ? " " + r.event : ""}`] : []).join(", ");
  const implied = sharedCrank && !controller?.event && !battery?.event;
  const detail = `The stated controller minimum is ${limit} V during cranking. Reported readings: ${readings}.${implied ? " This comparison assumes those readings describe the stated cranking test." : ""}`;
  if (!controller || !matched(controller) || !battery || !matched(battery) || !paired) {
    const question = controller?.otherModule ? `What did the ${nameForDisplay} read in the capture from the battery posts?`
      : controller && matched(controller) && (!battery || !matched(battery)) ? "What did the battery posts read in that same cranking capture?"
      : battery && matched(battery) && (!controller || !matched(controller)) ? "What did the controller read in that same cranking capture?"
      : "Were both readings taken together during the same cranking attempt?";
    return { title: "Match the readings under cranking load", detail, question, sources };
  }
  if (controller.volts >= limit) return { title: "The controller met its stated minimum", detail: `${detail} This capture does not show controller undervoltage against that requirement.`, sources };
  if (battery.volts < limit) return { title: "Check the source voltage under cranking load", detail: `${detail} Even the posts were below the voltage required at the controller. Check the battery and cranking load; additional loss along the controller circuit is still possible.`, sources };
  const difference = Number((battery.volts - controller.volts).toPrecision(10));
  const plan = circuitTestPlan("capacityBoth");
  return { title: "Loss along the controller supply or return", nextTest: plan.nextTest, sources,
    detail: `${detail} The reported difference is ${difference} V. Confirm the voltage at the controller terminals during the same loaded event. ${plan.check} The two readings alone cannot distinguish feed loss, return loss, or a reporting discrepancy.` };
}

export function crankingControllerSupply(report: string, question: string) {
  if (!asks.test(question)) return;
  const test = capture(report);
  if (test) return evaluate(test);
}

export function completeCrankingSupply(report: string, question: string, message: string) {
  if (!asks.test(question)) return;
  const test = capture(report);
  if (!test || !evaluate(test).question) return;
  const update = message.toLowerCase().trim().replace(/[.!]$/, "");
  if (/^(?:yes,? )?both readings were (?:captured |taken )?together during the same cranking attempt$/.test(update)) {
    if (test.battery && test.controller && [test.battery, test.controller].every(r => !r.event || cranking(r))) return evaluate({ ...test, paired: true });
    return;
  }
  if (!/^(?:in|during) (?:that|the) same cranking capture, /.test(update)) return;
  const reading = readPoint(update.replace(crankingPrefix, ""), test.name);
  if (!reading || reading.otherModule || (reading.event && !cranking(reading))) return;
  const other = reading.point === "battery" ? test.controller : test.battery;
  if (other && cranking(other)) return evaluate({ ...test, [reading.point]: { ...reading, event: "during cranking" }, paired: true });
}
