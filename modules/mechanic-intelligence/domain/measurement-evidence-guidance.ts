import { logIntervalGuidance } from "./log-interval";
// Select an interpretation method from the question and evidence from the current
// report. Selecting a method never verifies a vehicle specification or sensor.
import { previousDayCommand, timingAcrossCaptures } from "./actuator-observations";
import { actuatorEventGuidance, contextualizeActuatorMethod } from "./actuator-event-guidance";
import type { ConsumerGuidance } from "./consumer-guidance";
import { circuitReportFacts } from "./circuit-report-facts";
import { electricalReading, otherCircuit, requestsLimit, resistanceTest } from "./circuit-measurement-method";
import { circuitTestPlan } from "./circuit-test-plan";
import { electricalCircuitSources, resistanceSource } from "./electrical-circuit-sources";
import { previousEvidenceForFollowUp, readMeasurementObservations, type MeasurementObservation } from "./measurement-observations";
import { measurementQuestionStart, splitMeasurementInquiry } from "./measurement-report";

const voltage = electricalCircuitSources.flukeCircuitDrop;
const dropSource = { label: voltage.title, href: voltage.href };
const scopeSource = { label: "PicoScope automotive oscilloscope guide",
  href: "https://www.picoauto.com/download/documents/manuals/DO253-12_oscilloscope_guide.pdf" };

const limit = circuitTestPlan("missingSpec");
const isolation = circuitTestPlan("energizedOhms");
const capacity = circuitTestPlan("capacityBoth");

const methods = {
  circuitLimit: { urgency: "UNDETERMINED", title: "Use the service limit for this circuit",
    detail: limit.interpretation, nextTest: limit.nextTest, nextChecks: [limit.check], sources: [] },
  resistancePowerState: { urgency: "UNDETERMINED", title: "Check the power state of the measured wiring",
    detail: "Unplugging a load can leave voltage at the harness. External power invalidates a resistance reading. Verify zero voltage at the isolated test points before interpreting it.",
    nextTest: isolation.nextTest, nextChecks: [isolation.check], sources: [resistanceSource] },
  voltageReference: { urgency: "UNDETERMINED", title: "Use a common voltage reference",
    detail: "When readings use different references, their difference includes any voltage between those references.",
    nextChecks: ["Compare both endpoints against the same reference at the same instant and load, or have the shop measure directly across the path under that load."], sources: [dropSource] },
  loadedCapacity: { urgency: "UNDETERMINED", title: "Verify the path under load",
    detail: capacity.interpretation, nextTest: capacity.nextTest, nextChecks: [capacity.check], sources: [dropSource] },
  differentRuns: { urgency: "UNDETERMINED", title: "Compare the command and travel in the same test",
    detail: "The command and reported response came from different runs. The interval between those records is not the actuator’s response time.",
    nextChecks: ["Capture the command transition and measured movement together on one synchronized trace during one test."], sources: [scopeSource] },
  differentDays: { urgency: "UNDETERMINED", title: "The dates do not establish an opening or closing delay",
    detail: "The command and response were reported on different days. There is no matched command and movement from a single test with a common time base.",
    nextChecks: ["Record the command transition and measured movement together during one test, using synchronized timestamps."], sources: [scopeSource] },
  unalignedClocks: { urgency: "UNDETERMINED", title: "Align the recording clocks before measuring delay",
    detail: "Each timestamp is relative to its own recording clock. An unknown clock offset is part of the apparent time difference, so the response delay is unknown.",
    nextChecks: ["Capture the command and measured response on a common clock during one event, or align both recordings using a verified timing reference."], sources: [scopeSource] },
  responseTiming: { urgency: "UNDETERMINED", title: "Compare request and response on one time base",
    detail: "One position sample cannot distinguish delayed motion from a failure to move. Separate clocks require synchronization before their timestamps can establish a delay.",
    nextChecks: ["Use aligned request and measured-response traces from the same event over the applicable observation interval. The vehicle procedure supplies any permitted response time."], sources: [scopeSource] },
  cameraFrame: { urgency: "UNDETERMINED", title: "Check the physical position in the camera frame",
    detail: "A camera frame can preserve the visible position at the moment of capture.",
    nextChecks: ["Verify the mechanism in view and match the frame time to the command. Use a sequence of frames to assess travel or response time."], sources: [] },
  unlinkedPlot: { urgency: "UNDETERMINED", title: "Identify the source of the saved plot",
    detail: "The plot preserves the original channel. Its source determines what it can establish about the mechanism.",
    nextChecks: ["Which instrument and channel produced the plot, and was it showing commanded or measured position?"], sources: [] },
  filmedDisplay: { urgency: "UNDETERMINED", title: "The recording repeats the displayed signal",
    detail: "The recording preserves the diagnostic readout. It adds no independent measurement of the mechanism’s position.",
    nextChecks: ["Compare the displayed value with a direct view or independent position measurement of the mechanism during the same command."], sources: [] },
  signalOrigin: { urgency: "UNDETERMINED", title: "Establish which signal the display represents",
    detail: "Two displays of one signal count as one observation. A displayed target alone cannot establish the mechanism’s position.",
    nextChecks: ["Trace the displayed value to its underlying channel. Compare it to direct observation or an independent position instrument on the same mechanism during the same event before assigning a fault."], sources: [] },
} as const satisfies Record<string, ConsumerGuidance>;

type Method = keyof typeof methods;

function circuitMethod(report: string, question: string): Method | undefined {
  const inquiry = report + " " + question;
  if (!/\b(?:circuit|harness|wiring|cable|feed|ground|terminal|voltmeter|ohmmeter|multimeter)\b/i.test(inquiry)) return;
  if (requestsLimit.test(question) && electricalReading.test(inquiry)) return "circuitLimit";
  if (resistanceTest.test(report) && /\b(?:reading|ohms|resistance|test|measurement)\b/i.test(question)
      && /\b(?:trust|valid\w*|reliab\w*|repeat\w*|interpret\w*|isolat\w*)\b/i.test(question)) return "resistancePowerState";

  if (electricalReading.test(report) && /\b(?:drop|difference|loss)\b/i.test(question)) {
    const references = [...report.matchAll(/\b(?:relative|referenced) to (?:the |a )?(battery negative|negative battery post|chassis|body ground)\b/gi)]
      .map(match => /battery/i.test(match[1]) ? "battery" : "chassis");
    if (new Set(references).size > 1) return "voltageReference";
  }
  const facts = circuitReportFacts(inquiry);
  if (facts.capacity && facts.load === "UNLOADED" && electricalReading.test(report)) return "loadedCapacity";
}

function feedbackMethod(report: string, question: string, evidence: MeasurementObservation[]): Method | undefined {
  const asksAboutEvidence = /\b(?:independent(?:ly)?|corroborat\w*|verif\w*|confirm\w*|prove)\b/i.test(question)
    && /\b(?:position|movement|motion|feedback|travel|rod|arm|flap|valve|shutter|opened|closed|moved)\b/i.test(question);
  if (asksAboutEvidence) {
    if (evidence.length === 1 && evidence[0].source === "cameraFrame") return "cameraFrame";
    if (evidence.length === 1 && evidence[0].source === "unlinkedPlot") return "unlinkedPlot";
    if (evidence.some(item => item.source === "displayRecording")
      && evidence.filter(item => item.source === "witness").length <= 1
      && evidence.every(item => item.source === "displayRecording" || item.source === "scanReadout" || item.source === "witness")) return "filmedDisplay";
  }
  if (!/\b(?:request(?:ed)?|command(?:ed)?|setpoint|target|feedback|position|sensor)\b/i.test(report)) return;
  if (/\b(?:delay\w*|latency|milliseconds?|response time|how long)\b/i.test(question)) {
    const captures = timingAcrossCaptures(report);
    if (captures) return captures === "day" ? "differentDays" : "differentRuns";
    const clocksUnaligned = /^(?:the |our |both )?(?:logger |recording )?clocks (?:were |are )(?:never |not |un)(?:synchroni[sz]ed|aligned)$/i;
    if (splitMeasurementInquiry(report).some(statement => clocksUnaligned.test(statement.replace(/[.!]$/, "")))) return "unalignedClocks";
    if (/\b(?:sample|trace|log|clock|recorder|timestamp|timeline)\b/i.test(report)) return "responseTiming";
  }
  if (/\b(?:sensor|scan|scanner|display|pid|feedback)\b/i.test(report)
      && /\b(?:signal|position|observation|movement|reading|feedback)\b/i.test(question)
      && /\b(?:independent\w*|verif\w*|reconcil\w*|corroborat\w*)\b/i.test(question)) return "signalOrigin";
}

function measurementInquiry(observations: readonly string[]) {
  const segments = splitMeasurementInquiry(observations.at(-1) ?? "");
  const questions = segments.filter(segment => segment.endsWith("?") || measurementQuestionStart.test(segment));
  if (questions.length !== 1) return;
  const [question] = questions;
  const report = segments.filter(segment => segment !== question).join(". ");
  const prior = observations.at(-2);
  if (prior && /\b(?:delay|how long|response time|latency)\b/i.test(question) && previousDayCommand(prior, report)) {
    return { report, question, method: "differentDays" as const };
  }
  const circuit = observations.some(text => otherCircuit.test(text)) ? undefined : circuitMethod(report, question);
  const previousEvidence = previousEvidenceForFollowUp(prior, observations.at(-1) ?? "");
  const evidence = [...(previousEvidence ?? []), ...readMeasurementObservations(report, previousEvidence?.at(-1))];
  return { report, question, evidence, method: circuit ?? feedbackMethod(report, question, evidence) };
}

export function selectMeasurementMethod(observations: readonly string[]): Method | undefined {
  return measurementInquiry(observations)?.method;
}

export function measurementEvidenceGuidance(observations: readonly string[]): ConsumerGuidance | undefined {
  const inquiry = measurementInquiry(observations);
  if (!inquiry) return;
  const { report, question, method } = inquiry;
  const interval = inquiry.evidence && logIntervalGuidance(inquiry.evidence, question);
  if (interval) return interval;
  const frame = inquiry.evidence?.[0];
  if (method === "cameraFrame" && frame?.source === "cameraFrame") return { ...methods.cameraFrame,
    detail: `If the ${frame.camera} was viewing the ${frame.member} itself, the frame supports the reported ${frame.position} position at that instant. One frame cannot show the path or elapsed time to get there.` };
  if (method === "filmedDisplay") {
    const witness = inquiry.evidence?.find(item => item.source === "witness");
    if (witness) return { ...methods.filmedDisplay, title: `The ${witness.member} was observed directly`,
      detail: `The recording preserves the scanner readout. Separately, the witness saw the ${witness.member} ${witness.movement}. That is direct evidence of the reported travel.`,
      nextChecks: ["Check whether the displayed channel is commanded or measured position and whether it covers the same mechanism and sweep as the witness observation."] };
  }
  if (method === "signalOrigin" || method === "responseTiming") return contextualizeActuatorMethod(method, report, methods[method]);
  return method ? methods[method] : actuatorEventGuidance(report, question, inquiry.evidence ?? []);
}
