import { hvacSources } from "./hvac-sources";

const publication = hvacSources.hellaCoolingCapacity;
const sources = [{ label: publication.title, href: publication.href }];
const asks = /^(?:how much did the air warm up|can (?:i|we) calculate how much the air warmed up|which statement follows directly from the air readings|what (?:do (?:the|these) (?:air )?readings show|does (?:this|that) (?:mean|show)|can (?:i|we) conclude)|did the air (?:gain heat|warm up))\?$/;
const inlet = "(?:inlet|incoming|entering|upstream)";
const outlet = "(?:outlet|outgoing|leaving|downstream)";
const plainLocation = /^(?:the )?air (going into|going in|coming into|coming out of|coming out|leaving|entering) (?:the (?:a\/c )?condenser )?(?:was|is|measured) (.+)$/;
const namedAirStream = /^(?:the )?air (?:going into|coming into|coming out of|entering|leaving) the (?:a\/c )?condenser /;
const measurement = new RegExp(String.raw`^(?:(?:the )?(${inlet}|${outlet}) air(?: temperature)?(?: was| is| measured| reads| at|:)?|(?:the )?(air )?(enters?|leaves?|entered|left|exits?|exited)(?: at)?)\s+([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*(?:degrees?\s*|°\s*)?(c(?:elsius)?|f(?:ahrenheit)?)$`);
function readAir(clause: string, airSubject = false) {
  const plain = plainLocation.exec(clause);
  if (plain) {
    const side = /^(?:coming out|leaving)/.test(plain[1]) ? "outlet" : "inlet";
    clause = `${side} air was ${plain[2]}`;
  }
  const hit = measurement.exec(clause);
  if (!hit || !(hit[1] || hit[2] || airSubject)) return;
  const incoming = /^(?:inlet|incoming|enter|upstream)/.test(hit[1] ?? hit[3]);
  const value = Number(hit[4]);
  const celsius = hit[5][0] === "f" ? (value - 32) * 5 / 9 : value;
  if (!Number.isFinite(celsius) || celsius < -273.15) return;
  return { side: incoming ? "inlet" : "outlet", celsius };
}

const prefix = /^(?:(?:at|across) (?:the |my )?(?:a\/c )?condenser|(?:in|during) (?:this|the|a) condenser test|(?:the )?condenser(?: air test)?:)[, ]+/;
export function condenserAir(report: string, question: string, followUp?: string) {
  if (!asks.test(question) || !(prefix.test(report) || namedAirStream.test(report))) return;
  const clauses = report.replace(prefix, "").split(/ and |; |, |\. /);
  if (clauses.length > 2) return;
  // An elided subject ("and leaves at ...") inherits air only from an air reading.
  let first = readAir(clauses[0]);
  let second = clauses.length === 2 ? readAir(clauses[1], Boolean(first)) : undefined;
  const lineTemperature = /^(?:the )?(?:inlet|outlet) refrigerant(?: line)?(?: temperature)? (?:was|is|reads|measured) [+-]?(?:\d+(?:\.\d+)?|\.\d+)\s*(?:degrees?\s*|°\s*)?[cf]$/;
  if (!first && second && lineTemperature.test(clauses[0])) {
    first = second;
    second = undefined;
  } else if (clauses.length === 2 && !second && !lineTemperature.test(clauses[1])) return;
  if (!first) return;
  if (followUp) {
    if (second) return;
    const sameTest = /^(?:during|in|for) (?:that|the) same (?:condenser )?test, (.+?)[.!]?$/.exec(followUp.trim().toLowerCase());
    if (!sameTest) return;
    second = readAir(sameTest[1]);
    if (!second) return;
  }
  if (!second) {
    const missing = first.side === "inlet" ? "outlet" : "inlet";
    const detail = clauses.length === 2
      ? `Only the ${first.side} reading measures air. The other probe measured refrigerant.`
      : `The ${first.side} air temperature is available.`;
    return { title: "Complete the condenser air comparison", detail,
      question: `What was the ${missing} air temperature during that same test?`, sources };
  }
  if (first.side === second.side) return;
  const difference = first.side === "inlet" ? second.celsius - first.celsius : first.celsius - second.celsius;
  const change = Number(difference.toFixed(6));
  const title = change > 0 ? "The air gained heat" : change < 0 ? "The air cooled" : "No measured air temperature change";
  const direction = change > 0 ? "warmer than" : "cooler than";
  const detail = change ? `Outlet air was ${Math.abs(change)} °C ${direction} inlet air.` : "The reported inlet and outlet air temperatures are equal.";
  return { title, detail: detail + " These air readings alone cannot establish refrigerant charge, heat-transfer rate or a component fault.", sources };
}
