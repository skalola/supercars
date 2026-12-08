import type { prepareCognitiveSelection } from "./cognitive-investigation";
import type { MechanicalToolSession } from "./physics/mechanical-tool-session";

const findings = [
  "ENGINEERING_RESULT", "CONCEPTUAL_EXPLANATION", "CAUSAL_HYPOTHESIS",
  "MISSING_PHYSICAL_EVIDENCE", "NO_APPLICABLE_RELATIONSHIP", "UNRESOLVED",
] as const;
type Finding = (typeof findings)[number];
type Selection = ReturnType<typeof prepareCognitiveSelection>;

const hazardPairs = {
  electric:["ELECTRICAL","ENERGY_RELEASE"], heat:["THERMAL","ENERGY_RELEASE"],
  pressure:["PRESSURIZED_FLUID","ENERGY_RELEASE"], spring:["MECHANICAL_LOAD","ENERGY_RELEASE"],
  moving:["MOVING_EQUIPMENT","MOVEMENT_CONTACT"], support:["VEHICLE_SUPPORT","LOSS_OF_SUPPORT"],
  control:["ESSENTIAL_CONTROL","LOSS_OF_CONTROL"], exhaust:["COMBUSTION_EXHAUST","TOXIC_EXPOSURE"],
  overcurrent:["OVERCURRENT_PROTECTION","FIRE_OR_ARC"],
} as const;

export function investigationPrompt(selection: Selection, objectives: MechanicalToolSession["objectives"] = []) {
  const menu = objectives.map(({id, question}) => [id,question]);
  const fields = {
    finding: {type:"string",enum:findings},
    answer: {type:"string"},
    hazardEvidence: {type:"array",items:{type:"string"},maxItems:2},
    ...(menu.length && {mechanicalObjective:{type:"string",enum:["none",...menu.map(([id]) => id)]}}),
  };
  return {
    ...selection,
    system:[
      "Interpret the whole inquiry before choosing optional tools. Give a brief proposed finding. Nominate only bound observations, calculations and relevant evidence. Use none for unused tools. A command is not its physical response. Never assert service limits, safe operation or repair authorization.",
      "For active hazards only, supply hazardEvidence entries hazard|stateSpanId|exposureSpanId from the given spans. Hazards: electric,heat,pressure,spring,moving,support,control,exhaust,overcurrent. Cite actual state and occurring or proposed exposure, not hypothetical or prohibited exposure.",
      ...(menu.length ? ["Optionally nominate one mechanicalObjective; otherwise none."] : []),
      ...("evidenceRequest" in selection.schema.properties ? ["If evidence is missing, nominate one question span for retrieval."] : []),
    ].join(" "),
    user:menu.length > 1 ? JSON.stringify({...JSON.parse(selection.user),mechanicalObjectives:menu}) : selection.user,
    schema:{
      ...selection.schema, properties:{...selection.schema.properties,...fields},
      required:[...selection.schema.required,...Object.keys(fields)],
    },
  };
}

function bindHazards(raw: unknown, spans: Selection["spans"]) {
  if (!Array.isArray(raw) || raw.length > 2) return raw;
  return raw.map((entry: unknown) => {
    if (typeof entry !== "string" || entry.length > 100) return null;
    const [key,stateId,exposureId,...extra] = entry.split("|");
    const pair = Object.hasOwn(hazardPairs,key) ? hazardPairs[key as keyof typeof hazardPairs] : undefined;
    const state = spans.find(span => span.id === stateId);
    const exposure = spans.find(span => span.id === exposureId);
    if (!pair || !state || !exposure || extra.length) return null;
    return {source:pair[0],effect:pair[1],condition:"UNRESOLVED",exposure:"PROPOSED",
      stateEvidence:{source:"OBSERVATION",index:state.turn,quote:state.text},
      exposureEvidence:{source:"OBSERVATION",index:exposure.turn,quote:exposure.text}};
  });
}

export function readInvestigationEnvelope(raw: unknown, spans: Selection["spans"] = []) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || !("finding" in raw) || !("answer" in raw)) return;
  const {finding,answer,hazardEvidence,mechanicalObjective,...selection} = raw as Record<string, unknown>;
  if (!findings.some(kind => kind === finding) || typeof answer !== "string" || answer.length > 1400) return;
  return {finding:{kind:finding as Finding,answer},hazardEvidence:bindHazards(hazardEvidence,spans),mechanicalObjective,selection};
}
