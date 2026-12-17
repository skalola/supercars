import { asksForDiagnosticInterpretation } from "./engineering-question";
import { dropoutSamplingInquiry, isDropoutSamplingInquiry } from "./dropout-sampling-inquiry";
import { isPulsedLoadInquiry, pulsedLoadInquiry } from "./pulsed-load-inquiry";
import { isSharedCircuitInquiry, sharedCircuitDrop } from "./shared-circuit-drop";
import { isPairedCircuitInquiry, pairedCircuitDrop } from "./paired-circuit-drop";
import type { ConsumerGuidance } from "./consumer-guidance";
import { plannedFrontExchange, wheelPositionRecord } from "./front-wheel-positions";
import { hasIndividualFuelTrim, isFuelTrimDocument } from "./fuel-trim-channels";
import { workshopReport } from "./workshop-report";
import { frontTireExchange } from "./front-tire-exchange";
import { condenserAirflowComparison, missingAirflowReading } from "./condenser-airflow-comparison";
import { fuelTrimOperatingPoints } from "./fuel-trim-operating-points";

type WorkshopFinding = Pick<ConsumerGuidance, "title" | "detail" | "sources" | "question" | "testComparisonStatus"> & {
  pairReversed?: boolean;
  confirmation?: string;
  denial?: string;
};

// Only reported observations can supply the operands. A follow-up can complete
// a pending comparison, but cannot overwrite a finished test with a second job.
export function comparativeWorkshopInquiry(report: string, question: string, updates: readonly string[]): ConsumerGuidance | undefined {
  const circuitPair = isPairedCircuitInquiry(report, question);
  const sharedCircuit = isSharedCircuitInquiry(report, question);
  const pulsed = isPulsedLoadInquiry(report, question);
  const sampling = isDropoutSamplingInquiry(report, question);
  const diagnostic = asksForDiagnosticInterpretation(question);
  if (!sampling && !pulsed && !sharedCircuit && !circuitPair && (!/^(?:what|which|where|why|how|do|does|did|is|can|could|should|enough)\b/.test(question)
    || !diagnostic && !(wheelPositionRecord(report) && /\brule out (?:the )?(?:tires|tyres)\b/.test(question)) && !/\b(?:infer|indicate|suggest|mean|show|conclude|implicate|isolate\w*|cause|prioriti[sz]e|first|check|investigate|tell|follow|explain|narrow|blame|call|prove|compare|trust|pulling|support\w*)\b/.test(question)
    || /\b(?:torque|part number|how much refrigerant|how much does it cost)\b/.test(question))) return;
  const frontPair = /\bfront (?:wheels|tires|tyres|wheel assemblies|(?:wheel|tire|tyre) (?:swap|exchange))\b/.test(report);
  const abbreviatedPull = /\b(?:lf|fl|rf|fr)\b/.test(report) && (/\b(?:pull\w*|drift\w*|tug\w*|wander\w*)\b/.test(report) || /\b(?:before|after)[: ]+(?:l|r|left|right)\b/.test(report));
  const interpret = frontPair || abbreviatedPull || wheelPositionRecord(report) ? frontTireExchange
    : sampling ? (statements: string[], starts: ReadonlySet<number>) => dropoutSamplingInquiry(statements, question, starts)
    : pulsed ? (statements: string[], starts: ReadonlySet<number>) => pulsedLoadInquiry(statements, question, starts)
    : sharedCircuit ? (statements: string[], starts: ReadonlySet<number>) => sharedCircuitDrop(statements, starts, question)
    : circuitPair ? pairedCircuitDrop
    : /\bcondenser\b/.test(report) ? condenserAirflowComparison
    : (/\b(?:total|combined) (?:fuel )?(?:trim|correction)\b/.test(report) || hasIndividualFuelTrim(report) || isFuelTrimDocument(report)) ? (statements: string[], starts: ReadonlySet<number>) => fuelTrimOperatingPoints(statements, starts, diagnostic) : undefined;
  if (!interpret) return;
  const observations: string[] = [];
  const replyStarts = new Set<number>();
  const read = (text: string, isReply = false): WorkshopFinding | undefined => {
    const parts = workshopReport(text);
    if (!parts.length) return;
    const facts = [];
    let hasOpinion = false;
    let uncertainObservation = false;
    for (const part of parts) {
      // An explicitly labeled guess adds no test result. Keep the observed
      // facts available for a targeted clarification without adopting the guess.
      if (/^(?:(?:the )?(?:shop|technician|tech|customer|owner) (?:assumed|suspects|guesses)|(?:i|we) (?:suspect|guess)|(?:my|our) guess is|suspected cause:|working hypothesis:)\s+/.test(part.text)) {
        hasOpinion = true;
        // A suspected part can coexist with a complete test. Doubt about the
        // readings or the procedure itself must not produce a conclusive answer.
        if (!/\b(?:a|the) (?:faulty|bad|failed|worn|blocked|damaged) (?:fan|condenser|compressor|tire|tyre|wheel|sensor)$/.test(part.text)
          || /\b(?:and|but|if|because)\b/.test(part.text)) uncertainObservation = true;
      } else if (part.role === "planned") {
        if (interpret === frontTireExchange && plannedFrontExchange(part.text)) facts.push(part.text);
      } else if (part.role === "observation" || (interpret === condenserAirflowComparison && part.role === "unconfirmed" && missingAirflowReading(part.text))) {
        facts.push(part.text);
      } else return;
    }
    if (!facts.length) return;
    if (isReply) replyStarts.add(observations.length);
    observations.push(...facts);
    const compared: WorkshopFinding | undefined = interpret(observations, replyStarts);
    if (hasOpinion && compared?.question) {
      return { ...compared, detail: compared.detail + " The suggested cause still needs a confirming observation." };
    }
    if (uncertainObservation && !compared?.question) return;
    return compared;
  };
  let result = read(report);
  for (const update of updates) {
    if (!result?.question) return;
    const newRun = /^(?:retest|new test):\s*(.+)$/.exec(update);
    if (newRun) {
      observations.length = 0;
      replyStarts.clear();
      result = read(newRun[1]);
    } else {
      const { confirmation, denial } = result;
      const answer = confirmation && /^(?:yes|correct|confirmed)$/.test(update) ? confirmation
        : denial && update === "no" ? denial : update;
      result = read(answer, true);
    }
  }
  if (result) {
    if (result.pairReversed && /\b(?:which|individual|left|right)\b/.test(question)
      && /\b(?:tires?|tyres?|wheels?|assembly)\b/.test(question)) {
      return { title: "The exchange cannot isolate an individual tire", detail: result.detail + " Confirm both runs used the same level stretch before attributing the change to tire position.",
        sources: result.sources, informationalObjective: true as const, urgency: "UNDETERMINED" as const };
    }
    if (wheelPositionRecord(report) && result.question && /\brule out (?:the )?(?:tires|tyres)\b/.test(question)) {
      return { ...result, detail: "The available comparison cannot rule out a tire contribution. " + result.detail,
        testComparisonStatus: "INCOMPARABLE" as const, urgency: "UNDETERMINED" as const };
    }
    const { title, detail, question: nextQuestion, sources, testComparisonStatus } = result;
    return { title, detail, question: nextQuestion, sources, ...(testComparisonStatus && { testComparisonStatus }), urgency: "UNDETERMINED" as const };
  }
}
