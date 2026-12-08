import { hvacEvidence } from "./hvac-evidence";
import { hvacSources } from "./hvac-sources";
import { coolingEvidence } from "./cooling-evidence";
import { coolingSources } from "./cooling-sources";
import { workshopObservations } from "./workshop-observations";
import { workshopReport } from "./workshop-report";

const fan = "(?:(?:electric |cooling |radiator |condenser )*fan)";
const stopped = "(?:never (?:turns|spins|runs)|(?:does not|doesn't|did not|didn't) (?:turn|spin|run)|(?:stayed|remained) (?:still|stopped|stationary))";
const simultaneous = new RegExp("^(?:the )?" + fan + " " + stopped + " (?:when|while|despite being) commanded on$");
const thermalContext = /^(?:the )?(?:condenser|radiator) (?:inlet |outlet )?(?:air|temperature) (?:is|was) (?:hot|warm|high)$/;
const command = new RegExp("^(?:(?:i|we|the shop|the technician|the controller) commanded (?:the )?" + fan + " on|(?:the )?" + fan + " (?:is|was) commanded on)$");
const response = new RegExp("^(?:the )?(?:" + fan + "|blades|fan blades|it) " + stopped + "$");

export function coolingFanCommand(report: string, question: string) {
  if (/\b(?:confirm|prove|indicate|mean)\b/.test(question) && /\b(?:refrigerant|charge)\b/.test(question)
    && !/\b(?:how much|add|amount|pressure|specification)\b/.test(question)) {
    const parts = workshopReport(report);
    const moving = /^(?:the )?(?:electric )?condenser fan (?:is |was )?(?:running|spinning|turning|runs|turns)(?: (?:while|when) commanded(?: on)?)?$/;
    const warm = /^(?:the )?(?:vents|outlets|vent air) (?:still )?(?:blow|blew|stayed|remained|is) warm$/;
    if (parts.length === 2 && parts.every(p => p.role === "observation") && parts.some(p => moving.test(p.text)) && parts.some(p => warm.test(p.text))) {
      const check = hvacEvidence["both-sides-cooling-poorly"].checks[0];
      return { title: "Fan rotation and vent warmth do not establish refrigerant charge",
        detail: "Seeing the fan turn confirms motion. It does not measure airflow through the condenser or the quantity of refrigerant. " + check.action,
        sources: [{ label: hvacSources.hellaCoolingCapacity.title, href: hvacSources.hellaCoolingCapacity.href }], urgency: "UNDETERMINED" as const };
    }
  }
  const asksIfFailed = /^(?:does|would) (?:this|that|it) (?:tell (?:us|me)|show|prove|mean) (?:that )?(?:the )?(?:fan|motor|fan motor)(?: itself)? (?:failed|has failed|is bad)\?$/.test(question);
  if (!(asksIfFailed || /\b(?:prove|check|suggest|mean|diagnos\w*|condemn|replace)\b/.test(question))
    || /\b(?:price|cost|safe|drive|volts|amps|torque|pressure|charge|how to|should i replace the (?!fan|motor))\b/.test(question)
    || !/\b(?:electric|radiator|condenser|cooling)\b/.test(report)) return;
  if (!/\b(?:fan|motor|command)\b/.test(question) && !/^(?:what (?:should (?:we|i|the shop) check(?: next)?|does (?:this|that) (?:mean|prove|suggest)))\?$/.test(question)) return;
  const parts = workshopReport(report);
  if (!parts.length || parts.some(part => part.role !== "observation")) return;
  const signals = parts.flatMap(part => part.text.split(/ and (?=the (?:fan|blades) )/));
  if (thermalContext.test(signals[0])) signals.shift();
  const matched = signals.length === 1 && simultaneous.test(signals[0])
    || signals.length === 2 && command.test(signals[0]) && response.test(signals[1]);
  if (!matched) {
    if (parts.length !== 2) return;
    const [request, motion] = workshopObservations([report]).facts;
    if (request?.component !== "fan" || request.test !== "command" || request.response !== "on"
      || motion?.test !== "motion" || motion.response !== "stationary" || !["fan", "blades"].includes(motion.component)
      || request.position !== motion.position || (motion.assembly && motion.assembly !== request.assembly)) return;
  }
  const check = coolingEvidence["intermittent-cooling-fan"].checks[0];
  return { title: "Verify what reaches the fan while it is commanded on",
    detail: "The controller requested fan operation and the blades did not move. That observation alone cannot isolate the motor. Verify the fitted fan design. " + check.action
      + " Test the feed and ground under load and verify the applicable drive signal before choosing a motor or controller. Keep clear of blades that can start automatically.",
    sources: [coolingSources.hellaEngineCooling, coolingSources.gmFanControl].map(s => ({ label: s.title, href: s.href })),
    urgency: "UNDETERMINED" as const };
}
