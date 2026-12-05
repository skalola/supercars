import { circuitTestPlan, pathComparisonPlan } from "./circuit-test-plan";
import { electricalCircuitSources } from "./electrical-circuit-sources";
import { hvacSources } from "./hvac-sources";
import { startingChargingSources } from "./starting-charging-sources";

// One relationship, with distinct public references and a versioned internal review locator.
export const loadedPathPrinciple = {
  id: "resistive-loaded-voltage-drop",
  reviewClaim: { sourceCode: "chapter-bc-basic-motor-control-meters", revision: "1.00-adaptation-1", key: "drop-across-current-path" },
  source: electricalCircuitSources.flukeCircuitDrop,
  hypothesis: "Excess resistance in a supply or return connection can leave too little voltage at the load.",
  supports: "Loss above the vehicle’s specified limit under the specified load points toward resistance on the measured path.",
  weakens: "A drop within the limit weakens that explanation for the tested path during that measurement.",
} as const;

const applications = {
  starter: {
    component: "starter", taskId: "A6.B.11", aliases: /\bstarter(?: motor)?\b/i,
    operation: "during cranking", response: "cranking speed", alternative: "the start command, starter draw and mechanical load",
    source: startingChargingSources.densoStarter,
  },
  blower: {
    component: "cabin blower", taskId: "A7.C.2", aliases: /\b(?:(?:cabin|heater|hvac) fan|blower(?: motor)?)\b/i,
    operation: "at the affected fan setting", response: "blower speed", alternative: "the speed-control signal and the blower wheel",
    source: hvacSources.vwBlowerDiagnosis,
  },
  fuelPump: {
    component: "electric fuel pump", taskId: "A8.C.5", aliases: /\b(?:(?:electric |in[- ]tank |lift )?fuel[- ]pump|(?:fuel |in[- ]tank )lift (?:unit|pump)|in[- ]tank pump)\b/i,
    operation: "while the pump is commanded on", response: "fuel pressure and flow", alternative: "the pump command and measured fuel delivery",
    source: { title: "Delphi fuel pump circuit testing", href: "https://www.delphiautoparts.com/en-us/resource-center/article/how-to-perform-a-voltage-drop-test" },
  },
} as const;

export type CircuitApplication = keyof typeof applications;
export type CircuitTestState = "UNLOADED" | "UNDER_LOAD" | "UNKNOWN";

export function retrieveCircuitPrinciple(id: CircuitApplication) {
  return { application: applications[id], principle: loadedPathPrinciple };
}

export const otherCircuit = /\b(?:high[- ]voltage|traction|starter[- ]generator|jump[- ]starter|starter (?:battery|fluid)|hybrid starter|mechanical (?:fuel )?pump|high[- ]pressure (?:fuel )?pump|hpfp|blower (?:door|resistor)|airbag|pyrotechnic|(?<![\d.,])(?:24|48|400|800)[- ]?(?:v|volts?))\b/i;

export function matchCircuitApplication(text: string) {
  const matches = (Object.keys(applications) as CircuitApplication[]).filter(id => applications[id].aliases.test(text));
  return matches.length === 1 ? matches[0] : undefined;
}

export type ReportedPathComparison = { side: "feed" | "return"; result: "ABOVE_LIMIT" | "WITHIN_LIMIT" };

export function reasonAboutCircuit(id: CircuitApplication, state: CircuitTestState, comparison?: ReportedPathComparison) {
  const { application, principle } = retrieveCircuitPrinciple(id);
  const { component, operation, response, alternative } = application;
  const context = {
    UNLOADED: "With the load disconnected or off, a meter can show supply voltage even through a poor connection. That reading alone cannot establish current-carrying ability.",
    UNDER_LOAD: "Voltage measured across a feed or ground connection is the loss along that path. Voltage measured across the motor is the voltage available to drive it.",
    UNKNOWN: "The meaning depends on where the meter leads were placed and whether current was flowing. A voltage at one terminal alone cannot locate a loss.",
  };
  const applicable = state === "UNDER_LOAD" ? comparison : undefined;
  let interpretation = context[state] + " " + principle.hypothesis;
  const plan = state === "UNLOADED" ? circuitTestPlan("capacityBoth") : applicable ? circuitTestPlan(pathComparisonPlan(applicable.side, applicable.result)) : undefined;
  if (applicable) {
    interpretation = applicable.result === "ABOVE_LIMIT"
      ? `The reported loaded loss exceeds the specified limit on the ${applicable.side} side of the ${component}. That makes the measured cable or its connections a stronger suspect.`
      : `The reported ${applicable.side} loss is within the specified limit under load. That weakens the case against this section of the ${component} circuit. The other side and the motor still need separate evidence.`;
  }
  return {
    principleId: principle.id, taskId: application.taskId, state, component,
    detail: interpretation,
    ...(plan ? { nextTest: plan.nextTest } : {}),
    nextChecks: [
      plan?.check ?? `Ask the shop to compare feed and return losses ${operation} with the service limits for this vehicle and the fitted circuit. ${principle.supports}`,
      `${principle.weakens} If both paths pass and ${response} is still low, check ${alternative}.`,
    ],
    question: state === "UNLOADED"
      ? `What feed or return voltage drop did the shop record with the ${component} operating?`
      : applicable?.result === "ABOVE_LIMIT"
      ? `Which section accounts for the excess drop ${operation}?`
      : applicable
      ? `How did the other side measure under the same load, and what happened to ${response}?`
      : state === "UNDER_LOAD"
      ? "Which two points were measured, and what limit does the service procedure give for that path and load?"
      : `Was the ${component} connected and drawing current, and where were the meter leads?`,
    sources: [principle.source, application.source].map(source => ({ label: source.title, href: source.href })),
  };
}
