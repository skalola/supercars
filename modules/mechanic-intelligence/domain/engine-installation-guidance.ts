import type { ConsumerGuidance } from "./consumer-guidance";
import { engineInstallationEvidence as evidence } from "./engine-installation-evidence";
import { measurementQuestionStem } from "./measurement-report";

type Topic = keyof typeof evidence;
type Method = "external" | "distributor" | "crank";

const assembly = /\b(?:(?:replacement|rebuilt|crate|remanufactured|fresh(?:ly rebuilt)?) (?:engine|motor|long[- ]block)|engine (?:swap|installation|rebuild)|long[- ]block)\b/i;
const commissioning = /\b(?:first[- ](?:start|fire)|before (?:starting|startup)|install(?:ation|ing)?|prim(?:e|ing|ed)|pre[- ]?lub\w*|break[- ]?in)\b/i;
const oilPrime = /\b(?:prim(?:e|ing) (?:the |my |an? )?(?:engine )?oil (?:system|pump|circuit)|(?:engine )?oil (?:system |pump )?priming)\b/i;
const competingCircuit = /\b(?:fuel (?:pump|rail|system) priming|prim(?:e|ing) (?:the |my )?(?:fuel|coolant|transmission) (?:system|pump)|tire|brake fluid)\b/i;
const methods: Record<Method, RegExp> = {
  external: /\b(?:ls3|ls376(?:[- /](?:480|525))?|external preluber|pressure preluber)\b/i,
  distributor: /\b(?:ct[- ]?(?:350|400)|distributor[- ]driven (?:oil )?pump)\b/i,
  crank: /\b(?:crank(?:ing)? with (?:the )?(?:fuel|starting|injection) (?:disabled|inhibited)|start[- ]inhibited cranking)\b/i,
};
const uncertain = /\b(?:not|isn['’]t|maybe|possibly|unsure|whether|instead of|or)\b/i;
const gauge = /\b(?:gauge|indicator|engine port|pressure response)\b/i;
const noResponse = /\b(?:zero|no (?:movement|response|change|reading)|(?:hasn['’]t|didn['’]t|doesn['’]t|never|did not|has not) (?:moved?|change[ds]?|respond(?:ed)?|rise|risen)|(?:still|reads?|shows?) (?:at )?0(?:\.0+)?)\b/i;
const toolOnly = /\bonly (?:the )?(?:preluber|tool|tank)(?:['’]s)? (?:gauge|pressure)|\b(?:preluber|tool|tank) gauge only\b/i;
const responses: Record<Topic, [string, string]> = {
  level: ["Identify the pre-start oiling procedure", "Which engine or long block is installed, and how does its guide say to verify prime?"],
  external: ["Check delivery into the engine oil gallery", "Did oil enter the engine and did the engine gauge respond while the preluber was supplying oil?"],
  distributor: ["Identify the oil-pump drive and priming tool", "Which priming check does the manual specify for the installed pump drive?"],
  crank: ["Follow the engine’s start-inhibited priming check", "What result did the specified check produce before starting was enabled?"],
  verify: ["Hold the first start until lubrication is verified", "Where was pressure observed, and what did the engine-side indicator show during priming?"],
  debris: ["Trace debris through the retained oil circuit", "Which engine failed, and which cooler, lines or other oil-fed components would be reused?"],
  align: ["Resolve the bellhousing gap before tightening", "Which transmission is fitted, and which alignment and seating checks have been completed?"],
};

type Context = { topic: Topic; method?: Method };

function identify(text: string, previous?: Context): Context | undefined {
  if (competingCircuit.test(text)) return;
  const matched = (Object.keys(methods) as Method[]).filter(key => methods[key].test(text));
  const selecting = matched.length > 0;
  let method = previous?.method;
  if (selecting) method = matched.length === 1 && !uncertain.test(text) ? matched[0] : undefined;
  const introduced = (assembly.test(text) && commissioning.test(text)) || oilPrime.test(text) || (selecting && commissioning.test(text));
  if (!introduced && !previous) return;
  if (/\b(?:bell[- ]?housing|transmission (?:gap|will not seat))\b/i.test(text)) return { topic: "align", method };
  if (/\b(?:(?:spun|failed|damaged) (?:rod |main )?bearing|bearing (?:failure|debris)|metal (?:in|through) the oil cooler)\b/i.test(text)) return { topic: "debris", method };
  if (toolOnly.test(text) || (gauge.test(text) && noResponse.test(text))) return { topic: "verify", method };
  if (selecting) return { topic: method ?? "level", method };
  if (previous?.topic === "verify" && /\b(?:can i (?:start|fire)|try (?:starting|firing))\b/i.test(text)) return previous;
  if (method && /\b(?:priming|preluber|pump drive|gauge|engine port)\b/i.test(text)) return { topic: method, method };
  if (introduced || /\b(?:dipstick|oil level|sump (?:is )?full|oil fill)\b/i.test(text)) return { topic: "level", method };
}

export function engineInstallationGuidance(reports: readonly string[]): ConsumerGuidance | undefined {
  let context: Context | undefined;
  for (const report of reports) context = identify(measurementQuestionStem(report), context);
  if (!context) return;
  const { topic, method } = context;
  const [title, question] = responses[topic];
  const entries = topic === "verify" && method ? [evidence.verify, evidence[method]] : [evidence[topic]];
  return { urgency: "UNDETERMINED", title, question, detail: entries.map(entry => entry.relationship).join(" "),
    sources: [...new Set(entries.map(entry => entry.source))].map(source => ({ label: source.publisher + " — " + source.revision, href: source.url })) };
}
