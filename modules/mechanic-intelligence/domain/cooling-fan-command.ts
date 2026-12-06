import { coolingEvidence } from "./cooling-evidence";
import { coolingSources } from "./cooling-sources";
import { workshopReport } from "./workshop-report";

const fan = "(?:(?:electric |cooling |radiator |condenser )*fan)";
const stopped = "(?:never (?:turns|spins|runs)|(?:does not|doesn't|did not|didn't) (?:turn|spin|run)|(?:stayed|remained) (?:still|stopped|stationary))";
const simultaneous = new RegExp("^(?:the )?" + fan + " " + stopped + " (?:when|while|despite being) commanded on$");
const thermalContext = /^(?:the )?(?:condenser|radiator) (?:inlet |outlet )?(?:air|temperature) (?:is|was) (?:hot|warm|high)$/;
const command = new RegExp("^(?:(?:i|we|the shop|the technician|the controller) commanded (?:the )?" + fan + " on|(?:the )?" + fan + " (?:is|was) commanded on)$");
const response = new RegExp("^(?:the )?(?:" + fan + "|blades|fan blades|it) " + stopped + "$");

export function coolingFanCommand(report: string, question: string) {
  if (!/\b(?:prove|check|suggest|mean|diagnos\w*|condemn|replace)\b/.test(question)
    || /\b(?:price|cost|safe|drive|volts|amps|torque|pressure|charge|how to|should i replace the (?!fan|motor))\b/.test(question)
    || !/\b(?:electric|radiator|condenser|cooling)\b/.test(report)) return;
  if (!/\b(?:fan|motor|command)\b/.test(question) && !/^(?:what (?:should (?:we|i|the shop) check(?: next)?|does (?:this|that) (?:mean|prove|suggest)))\?$/.test(question)) return;
  const parts = workshopReport(report);
  if (!parts.length || parts.some(part => part.role !== "observation")) return;
  const signals = parts.flatMap(part => part.text.split(/ and (?=the (?:fan|blades) )/));
  if (thermalContext.test(signals[0])) signals.shift();
  const matched = signals.length === 1 && simultaneous.test(signals[0])
    || signals.length === 2 && command.test(signals[0]) && response.test(signals[1]);
  if (!matched) return;
  const check = coolingEvidence["intermittent-cooling-fan"].checks[0];
  return { title: "Verify what reaches the fan while it is commanded on",
    detail: "The controller requested fan operation and the blades did not move. That observation alone cannot isolate the motor. Verify the fitted fan design. " + check.action
      + " Test the feed and ground under load and verify the applicable drive signal before choosing a motor or controller. Keep clear of blades that can start automatically.",
    sources: [coolingSources.hellaEngineCooling, coolingSources.gmFanControl].map(s => ({ label: s.title, href: s.href })),
    urgency: "UNDETERMINED" as const };
}
