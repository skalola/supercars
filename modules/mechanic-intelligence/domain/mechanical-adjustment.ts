import { lengthUnit, numeral, reading } from "./measurement-quantity";

const degrees = String.raw`(?:degrees?|°)`;
const joint = String.raw`(?:(?:universal|u)[ -])?joint operating angles`;
const measuredAngles = new RegExp(String.raw`^(?:the |my |our )?(?:measured )?(?:${joint}|angles) (?:are|were|measure|read) (${numeral})\s*(?:${degrees})? (?:and|&) (${numeral})\s*${degrees}$`, "i");
const endAngle = String.raw`(?:the )?(front|rear) (?:joint operating angle|working angle) (?:is|was|measures|reads) (${numeral})\s*${degrees}`;
const labeledAngles = new RegExp(String.raw`^${endAngle} and ${endAngle}$`, "i");
const allowedDifference = new RegExp(String.raw`^(?:(?:a|the) (?:service (?:chart|manual)|specification) (?:permits|allows) at most (${numeral})\s*${degrees} difference between (?:the |two )?${joint}|(?:the )?(?:maximum|permitted|allowed) (?:joint )?angle difference is (${numeral})\s*${degrees})$`, "i");
const distance = String.raw`(${numeral})\s*(${lengthUnit}|in)`;
const clearance = String.raw`(?:end[ -]?(?:float|play)|axial clearance)`;
const actualFloat = new RegExp(String.raw`^(?:(?:a|the) )?(?:(?:gearbox|transmission) )?(?:shaft has ${distance} ${clearance}|(?:shaft )?${clearance} (?:is|measures|reads) ${distance})$`, "i");
const desiredFloat = new RegExp(String.raw`^(?:the )?target(?: ${clearance})? is ${distance}$`, "i");
const shimEffect = new RegExp(String.raw`^(?:in this design,? )?(?:each|every) ${distance} of (added|removed) shim (removes|reduces|adds|increases) ${distance} (?:of )?(?:float|play|clearance|end[ -]?(?:float|play))$`, "i");

const jointScope = new RegExp(joint, "i");
const number = (token: string) => Number(token.replaceAll(",", ""));
const round = (value: number) => Number(value.toPrecision(12));

function angleDifference(statements: string[], question: string) {
  const differenceAsked = /^(?:what(?: is|'s) (?:their|the|the angle) difference|how far apart are (?:they|the angles))\?$/.test(question);
  const limitAsked = /^(?:are (?:they|the angles) within (?:the )?(?:limit|spec)|does (?:the|that) difference (?:meet|exceed) the limit)\?$/.test(question);
  if (!differenceAsked && !limitAsked) return;
  const pair = statements.map(text => measuredAngles.exec(text)).find(Boolean);
  const labeled = statements.map(text => labeledAngles.exec(text)).find(Boolean);
  const limit = statements.map(text => allowedDifference.exec(text)).find(Boolean);
  const operands = labeled ? [labeled[2], labeled[4]] : pair?.slice(1);
  if (!operands || (labeled && labeled[1] === labeled[3])
    || (!labeled && !statements.some(text => jointScope.test(text)))
    || statements.length !== (limit ? 2 : 1) || (limitAsked && !limit)) return;
  const [a, b] = operands.map(number);
  const max = limit ? number(limit[1] ?? limit[2]) : undefined;
  if (![a, b, ...(max === undefined ? [] : [max])].every(value => Number.isFinite(value) && value >= 0 && value <= 180)) return;
  const delta = round(Math.abs(a - b));
  const amount = `${delta} ${delta === 1 ? "degree" : "degrees"}`;
  const verdict = max !== undefined && delta > max ? "Exceeds the limit" : "Within the limit";
  return { title: differenceAsked ? amount : verdict,
    detail: `The absolute difference between ${a}° and ${b}° is ${delta}°.` +
      (max === undefined ? "" : ` This ${delta > max ? "exceeds" : "meets"} the supplied maximum of ${max}°.`) };
}

function shimAdjustment(statements: string[], question: string) {
  if (statements.length !== 3 || !/^(?:what (?:change|shim adjustment|shim change) is (?:required|needed)|how much shim (?:should (?:i|we) (?:add or remove|remove or add|add|remove)|needs to be added or removed))\?$/.test(question)) return;
  const actual = statements.map(text => actualFloat.exec(text)).find(Boolean);
  const target = statements.map(text => desiredFloat.exec(text)).find(Boolean);
  const effect = statements.map(text => shimEffect.exec(text)).find(Boolean);
  if (!actual || !target || !effect) return;
  const measured = reading(actual[1] ?? actual[3], actual[2] ?? actual[4]);
  const desired = reading(target[1], target[2]);
  const shim = reading(effect[1], effect[2]), change = reading(effect[5], effect[6]);
  if (![desired, shim, change].every(value => value.unit === measured.unit)
    || ![measured, desired, shim, change].every(value => Number.isFinite(value.value) && value.value >= 0)
    || shim.value === 0 || change.value === 0) return;
  const increasingFloat = /^(adds|increases)$/.test(effect[4]);
  const gain = (increasingFloat === (effect[3] === "added") ? 1 : -1) * change.value / shim.value;
  if (!Number.isFinite(gain) || gain === 0) return;
  const adjustment = round((desired.value - measured.value) / gain);
  if (!Number.isFinite(adjustment)) return;
  return { title: adjustment === 0 ? "No shim change" : `${adjustment > 0 ? "Add" : "Remove"} ${Math.abs(adjustment)} ${measured.unit}`,
    detail: `The measured clearance is ${measured.value} ${measured.unit} and the supplied target is ${desired.value} ${desired.unit}. For this design, ${effect[3] === "added" ? "adding" : "removing"} ${shim.value} ${shim.unit} of shim ${increasingFloat ? "increases" : "reduces"} clearance by ${change.value} ${change.unit}.` };
}

export function mechanicalAdjustment(report: string, question: string) {
  const statements = report.split(/\.\s+/);
  return angleDifference(statements, question) ?? shimAdjustment(statements, question);
}
