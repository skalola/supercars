import { engineeringObservationState, isRatedObservation } from "./engineering-perception";
import { units } from "./engineering-units";
import { splitMeasurementInquiry } from "./measurement-report";

const grammar = new Set("what which was were did do i we the a an my our for on in at of to from it its is exactly previously earlier report reported record recorded measure measured read reading value readings measurement measurements".split(" "));

// Recall only an identified reported observation. An unmentioned qualifier, a
// second candidate or an ambiguous revision leaves this operation ineligible.
export function recallEngineeringObservation(turns:readonly string[]) {
  const last=turns.at(-1) ?? "";
  const question=splitMeasurementInquiry(last).at(-1)?.trim();
  if (!question || !/^\s*(?:what|which)\b/i.test(question) || !/\b(?:report(?:ed)?|record(?:ed)?|measur(?:e|ed))\b/i.test(question) ||
      !question.endsWith("?")) return;
  const terms=(question.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(word=>!grammar.has(word));
  if (!terms.length) return;
  const state=engineeringObservationState(turns);
  if (state.unresolved.size) return;
  const matches=state.active.flatMap(reading=>{
    const turn=turns[reading.turn];
    const end=turn.indexOf(question);
    if (reading.turn===turns.length-1 && end>=0 && reading.start>=end) return [];
    const prefix=turn.slice(0,reading.start).split(/[!?;\n]|\.(?!\d)/).at(-1) ?? "";
    const suffix=turn.slice(reading.end).split(/[!?;\n]|\.(?!\d)/)[0];
    const span=(prefix+reading.quote+suffix).trim();
    if (isRatedObservation(turns,reading) || /\b(?:specification|limit|should|expected|nominal|if|might|not measured)\b/i.test(span)) return [];
    const present=new Set((span.toLowerCase()+" "+units[reading.unit]).match(/[a-z0-9]+/g));
    return terms.every(term=>present.has(term)) ? [{reading,span}] : [];
  });
  if (matches.length!==1) return;
  const {reading,span}=matches[0];
  return {title:"Reported measurement: "+reading.quote, detail:span, status:"VALIDATED" as const,
    calculations:[],request:{kind:"REPORTED_OBSERVATION",turn:reading.turn,start:reading.start,end:reading.end}};
}
