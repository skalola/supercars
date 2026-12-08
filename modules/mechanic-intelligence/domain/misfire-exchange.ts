import { interventionResult } from "./intervention-result";
import type { ConsumerGuidance } from "./consumer-guidance";
import { misfireLocationEvidence } from "./powertrain-check-follow-up";

type Reply = Pick<ConsumerGuidance, "title" | "detail" | "question"> & Partial<Pick<ConsumerGuidance, "sources">>;
const words = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen"];
const number = `(1[0-6]|[1-9]|${words.join("|")})`;
const cylinder = String.raw`cyl(?:inder)?\s*#?\s*${number}`;
const otherCylinder = String.raw`(?:cyl(?:inder)?\s*)?#?\s*${number}`;
const component = "(?:ignition )?coils?|(?:spark )?plugs?";
const part = `(?:${component})(?: and (?:(?:the|its) )?(?:${component}))?`;
const cylinderNumber = (token: string) => /^\d+$/.test(token) ? Number(token) : words.indexOf(token) + 1;
const originalFirst = new RegExp(String.raw`^${cylinder} (?:is|was) (?:misfiring|missing)$`);
const misfireFirst = new RegExp(String.raw`^(?:(?:the|a) )?misfire (?:was |is )?on ${cylinder}$`);
const exchange = new RegExp(String.raw`^(?:i|we|the shop) (?:swapped|exchanged|moved|traded) (?:(?:only|both) )?(?:the )?(${part}) (?:between|from) cyl(?:inder)?s?\s*#?\s*${number} (?:and|to|with) ${otherCylinder}$`);
const relativeExchange = new RegExp(String.raw`^(?:i|we|the shop) (?:swapped|exchanged|traded) (?:both |only )?its (${part}) with ${cylinder}(?: (?:together|at the same time))?$`);
const proposedOrder = /^(?:the )?(?:parts desk|shop|mechanic) (?:wants|plans|offered) to order (?:a|an|the) (?:ignition coil|coil|spark plug|plug)$/;
const stayedAfterExchange = new RegExp(String.raw`^(?:a|the) misfire (?:stays|stayed|remains|remained) on ${cylinder} after its (${part}) (?:is|was|were) (?:swapped|exchanged) with ${cylinder}(?: and (?:the )?(?:complaint|symptom|misfire) (?:is|was) reproduced)?$`);
const reproduced = new RegExp(String.raw`^(?:(?:on (?:the )?retest|during the same test|under the same conditions)[, ]+)?(?:${cylinder} (?:misfired|misfires|is misfiring|was misfiring)|(?:the |the same )?misfire (?:then )?(?:is |was |stayed |remained |returned |moved |showed up )?(?:on|to) ${cylinder})$`);
const didNotRecur = /^(?:i haven['’]t retested it yet|(?:on retest,? )?(?:the )?(?:symptom|misfire|complaint) (?:did not recur|didn['’]t recur|was not reproduced|did not return))$/;
const asks = /^(?:which statement fits (?:that|this) experiment|what (?:should i look for|does (?:this|that|the swap|the retest) (?:show|mean|tell (?:me|us))|can (?:we|i) conclude)|did (?:the )?misfire follow the coil|(?:have (?:i|we) isolated|did (?:i|we) isolate) (?:it|(?:the )?(?:coil|plug))|which part should (?:i|we) replace)\?$/;

type Exchange = { original: number; other: number; parts: string; result?: number };
function readExchange(report: string): Exchange | undefined {
  const persisted = new RegExp(String.raw`^(?:after swapping (?:the )?(${part}) between cylinders? ${number} and ${otherCylinder}|(?:a|the) (${part}) moved from ${cylinder} to ${cylinder})[., ]+(?:under the same load )?(?:the )?misfire (?:remains|stayed|was still) on ${cylinder}(?: under the same (?:conditions|load))?$`).exec(report);
  if (persisted) {
    const result = cylinderNumber(persisted[7]);
    const from = cylinderNumber(persisted[2] ?? persisted[5]);
    const to = cylinderNumber(persisted[3] ?? persisted[6]);
    if (result === from || (!persisted[4] && result === to)) {
      return { original: result, other: result === from ? to : from, parts: persisted[1] ?? persisted[4], result };
    }
  }
  const short = stayedAfterExchange.exec(report);
  if (short) return { original: cylinderNumber(short[1]), other: cylinderNumber(short[3]), parts: short[2], result: cylinderNumber(short[1]) };
  const clauses = report.split(/\.\s+|;\s*/);
  if (proposedOrder.test(clauses.at(-1) ?? "")) clauses.pop();
  if (clauses.length !== 2 && clauses.length !== 3) return;
  const before = originalFirst.exec(clauses[0]) ?? misfireFirst.exec(clauses[0]);
  const swap = exchange.exec(clauses[1]);
  const relative = swap ? null : relativeExchange.exec(clauses[1]);
  if (!before || (!swap && !relative)) return;
  const original = cylinderNumber(before[1]);
  const from = swap ? cylinderNumber(swap[2]) : original;
  const to = cylinderNumber(swap ? swap[3] : relative![2]);
  const parts = (swap ? swap[1] : relative![1]).replace(/ and (?:the|its) /, " and ");
  if (original !== from && original !== to) return;
  if (parts.includes(" and ") && !(/coil/.test(parts) && /plug/.test(parts))) return;
  // "From A to B" only moves A's component. An exchange "between" two
  // cylinders can be described in either order.
  if (original !== from && / from /.test(clauses[1])) return;
  const after = clauses[2] && reproduced.exec(clauses[2]);
  if (clauses[2] && !after && !didNotRecur.test(clauses[2])) return;
  return { original, other: original === from ? to : from, parts, result: after ? cylinderNumber(after[1] ?? after[2]) : undefined };
}

function interpretSwap({ original, other, result, parts }: Exchange): Reply | undefined {
  if (original === other) return;
  const changes = parts.split(" and ");
  const comparison = interventionResult([original, other], changes, result === undefined ? undefined : { location: result, changed: result !== original });
  if (comparison === "missing") return { title: "Check where the misfire returns", detail: `The exchange involved cylinders ${original} and ${other}. There is no reproduced cylinder-specific result yet.`,
    question: "When the original symptom returned under comparable conditions, which cylinder misfired?" };
  if (comparison === "different-location") return { title: "Verify the retest cylinder", detail: `The misfire was reported on cylinder ${result}, outside the exchange between cylinders ${original} and ${other}.`,
    question: "Were the same symptom and the same two cylinders tracked on that retest?" };
  const moved = comparison !== "unchanged";
  const multiple = changes.length > 1;
  const item = parts.includes("coil") ? "coil" : "plug";
  const evidence = misfireLocationEvidence(moved, !multiple && item === "coil");
  const title = moved ? (multiple ? "The misfire moved with the exchanged parts" : `The misfire followed the ${item}`) : "The misfire stayed with the original cylinder";
  const interpretation = multiple && moved
    ? "This test cannot separate the coil from the plug. Have the shop change one at a time under comparable conditions and track which cylinder misfires before ordering either part."
    : evidence.detail + " The swap alone does not prove which part needs replacement.";
  return { title, sources: evidence.sources, detail: `The misfire started on cylinder ${original} and returned on cylinder ${result} after the ${parts} exchange. ${interpretation}` };
}

export function misfireExchange(report: string, question: string) {
  // A report can explicitly track the exchanged component without identifying
  // either cylinder by number. Preserve that relative observation as supplied.
  const tracked = /^(?:one|a) cylinder (?:misfires|is misfiring)\. after (?:swapping|exchanging) its ((?:ignition )?coil|(?:spark )?plug) with (?:a good|a known-good|another) cylinder,? the misfire (?:moves|moved|follows|followed)(?: with)? (?:that|the) ((?:ignition )?coil|(?:spark )?plug)$/.exec(report);
  if (tracked && tracked[1].split(" ").at(-1) === tracked[2].split(" ").at(-1) && /^(?:what does (?:the swap|the exchange|that|this) (?:support|show|suggest|indicate)|what can (?:i|we) conclude)\?$/.test(question)) {
    const item = tracked[1].endsWith("coil") ? "coil" : "plug";
    const evidence = misfireLocationEvidence(true, item === "coil");
    return { title: `The misfire followed the ${item}`, informationalObjective:true as const, sources:evidence.sources,
      detail: `The misfire moved with the exchanged ${item}, making that ${item} a stronger suspect. Verify the association on a repeat test under comparable conditions or confirm that the misfire no longer recurs after correction.` };
  }
  if (!asks.test(question) && !/^(?:what does this tell us about the swapped (?:coil|plug)|does that isolate the moved (?:coil|plug) as the cause)\?$/.test(question)) return;
  const swap = readExchange(report);
  if (swap) return interpretSwap(swap);
}

export function completeMisfireExchange(report: string, question: string, message: string) {
  if (!asks.test(question)) return;
  const swap = readExchange(report);
  const after = reproduced.exec(message.trim().toLowerCase().replace(/[.!]$/, ""));
  if (!swap || !after) return;
  const unmatched = swap.result !== undefined && ![swap.original, swap.other].includes(swap.result);
  if (swap.result === undefined || (unmatched && /^(?:on retest|on the retest|under the same conditions|during the same test)\b/i.test(message.trim()))) {
    return interpretSwap({ ...swap, result: cylinderNumber(after[1] ?? after[2]) });
  }
}
