import { cylinderLeakPaths } from "./cylinder-sealing-evidence";
import { workshopReport } from "./workshop-report";

type Path = typeof cylinderLeakPaths[number];
type Finding = { path: Path; present: boolean; observation: string };

const sound = /\b(?:air (?:was |is )?(?:(?:distinctly|clearly) )?(?:loudest (?=at\b|from\b)|audible|(?:comes?|came|flows?|flowed|emerges?|emerged) (?:out (?:of|through)|from)|coming|escaping|escapes?|escaped|leaks?|leaking|hisses?|heard|at|from)|(?:heard|hear|felt|feel) (?:the )?air|hiss(?:ed|ing)? (?:at|from)|bubbles? (?:appear\w* |seen |formed |were |are )?(?:in|at|from))\b/;
const heardAtOutlet = /\b(?:was|is|were) (?:clearly |distinctly )?(?:hissing|audibly leaking|bubbling)\b/;
const silent = /\b(?:quiet|silent|no (?:air|hiss(?:ing)?|bubbles?|audible leak)|(?:didn't|did not|couldn't|could not) (?:hear|feel|see) (?:any )?(?:air|a hiss|bubbles)|(?:no|not) (?:audible|bubbling|hissing|heard|seen|felt))\b/;
const negated = /\b(?:no|not|never|without|didn't|wasn't|weren't|isn't|couldn't|cannot|or)\b/;
const otherTime = /\b(?:while running|before the test|yesterday|another test|while idling|previous test)\b/;

export function cylinderLeakFindings(text: string) {
  const findings: Finding[] = [];
  for (const statement of workshopReport(text)) {
    if (statement.role !== "observation" || otherTime.test(statement.text)) continue;
    for (const clause of statement.text.split(/,\s*| and (?=(?:air |no |(?:the )?[^,;]{1,42} (?:was|were|is) |(?:we|i) (?:heard|felt) ))/)) {
      if (/\b(?:not|never|wasn't|isn't) (?:quiet|silent)\b|\bor\b|\b(?:no evidence|no report|no record)\b/.test(clause)) continue;
      const absent = silent.test(clause);
      if (negated.test(clause) && !absent) continue;
      const signal = sound.exec(clause);
      const outletFirst = heardAtOutlet.test(clause);
      if (!absent && !signal && !outletFirst) continue;
      const location = absent || outletFirst ? clause : clause.slice(signal!.index + signal![0].length);
      for (const path of cylinderLeakPaths) {
        if (path.outlet.test(location)) findings.push({ path, present: !absent, observation: clause });
      }
    }
  }
  return findings;
}
