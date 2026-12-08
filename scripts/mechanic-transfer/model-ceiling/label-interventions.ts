// The model receives only the public bench report. The verifier receives the
// simulator's interventions, recorded responses and admissible hypotheses.
import { readFileSync } from "node:fs";
import {compareInterventionTrials, type InterventionTrial} from "../../../modules/mechanic-intelligence/domain/intervention-identifiability";
const cases = JSON.parse(readFileSync(0, "utf8")) as {factors:string[]; trials:InterventionTrial[]}[];
console.log(JSON.stringify(cases.map(item => {
  const verdict = compareInterventionTrials(item.factors,item.trials);
  if (!verdict) throw Error("Invalid synthetic design");
  return verdict;
})));
