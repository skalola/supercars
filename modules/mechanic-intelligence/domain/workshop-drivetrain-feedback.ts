import { bindWorkshopFields } from "./workshop-evidence-fields";
import { brakeSources } from "./brake-sources";
import { mechanic100Sources } from "./mechanic-100-sources";
import { transmissionServiceEvidence } from "./mechanical-measurement-evidence";

const inspection = /^(?:(?:what|where|which (?:signal|channel|system)) (?:would|should) (?:you|we|i) (?:check|inspect|investigate)(?: first| before opening the gearbox)?)[?]$/;
const wheel = "(left front|right front|left rear|right rear|front left|front right|rear left|rear right)";
const wheelEvent = /^(?:the )?abs (?:intervenes|activates|cuts in) (?:just )?(?:before (?:the car|the vehicle|it) stops|at low speed)(?: on dry pavement)?$/;
const wheelTrace = new RegExp(`^(?:at that instant|during (?:that|the) event)[, ]+only (?:the )?${wheel} (?:wheel[- ]speed|speed) (?:trace|signal|channel) (?:drops|falls|dropped|fell) to (?:zero|0) while the other three (?:still )?(?:read|show) (\\d+(?:\\.\\d+)?) (km/h|mph)$`);
const engineOff = /^(?:the |my )?manual (?:gearbox|transmission) (?:selects|engages) (?:every|each|all) gears? (?:with the engine off|with the engine stopped)$/;
const release = /^(?:with (?:it|the engine) idling|at idle),? (?:reverse|first gear) grinds and (?:the car|the vehicle|it) creeps with (?:the )?clutch pedal (?:fully down|fully depressed|on the floor)$/;
const request = /^(?:the )?(?:scan log|scanner|trace) (?:shows|records|recorded) (?:the )?(\d)[- ](?:to[- ])?(\d) shift command$/;
const noFeedback = /^(?:contains|has|shows|records) no (?:turbine|input(?: shaft)?) (?:or|and) output[- ]speed data$/;
const complaint = /^(?:customer says (?:the )?)?(\d)[- ](?:to[- ])?(\d) shift flares$/;
const reading = (pattern: RegExp) => ({ pattern, source: "reading" as const });

export function workshopDrivetrainFeedback(report: string, question: string) {
  if (/^does (?:that|the|this) command alone (?:verify|prove|confirm) (?:that )?(?:the transmission|it) (?:actually )?(?:reached|engaged) \w+ gear\?$/.test(question)) {
    const rows = bindWorkshopFields(report, [reading(request), reading(noFeedback)])
      ?? bindWorkshopFields(report, [reading(request), reading(noFeedback), reading(complaint)]);
    if (!rows) return;
    const [command, , symptom] = rows;
    if (symptom && (symptom[1] !== command[1] || symptom[2] !== command[2])) return;
    const evidence = transmissionServiceEvidence.shaftRatio;
    return { title: "The shift command establishes the request only",
      detail: `The controller requested the ${command[1]}–${command[2]} shift. ${evidence.relationship}`,
      question: "What did the turbine/input and output speeds show at the same instant after the shift settled?",
      sources: [{ label: evidence.source.publisher + " shaft-speed reference", href: evidence.source.url }] };
  }
  if (!inspection.test(question)) return;
  if (bindWorkshopFields(report, [reading(engineOff), reading(release)])) {
    const source = mechanic100Sources.sachsClutchRelease;
    return { title: "Check for incomplete clutch release",
      detail: "Gear selection is free with the engine stopped. Grinding and creep with the pedal down at idle suggest clutch drag. Have the shop verify release travel against the specification for the fitted actuation system before opening the gearbox.",
      sources: [{ label: source.title, href: source.href }] };
  }
  const rows = bindWorkshopFields(report, [reading(wheelEvent), reading(wheelTrace)]);
  if (!rows) return;
  const [, location, speed, unit] = rows[1];
  if (!(Number(speed) > 0 && Number.isFinite(Number(speed)))) return;
  const source = brakeSources.hellaAbsSignal;
  return { title: `Check the ${location} wheel-speed signal path`,
    detail: `Only that channel reached zero while the other three showed ${speed} ${unit}. First establish whether that wheel actually stopped or slipped. If it kept rolling, compare the signal at the sensor and ABS module during the dropout, then inspect the encoder and wiring to localize the fault.`,
    sources: [{ label: source.title, href: source.href }] };
}
