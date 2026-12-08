import { commonSegment } from "./junction-current";

export const junctionDevice = "(?:blower(?: motor)?|headlamp|headlight|fuel pump|cooling fan|wiper motor|washer pump|starter|tail lamp|fog lamp|horn|radiator fan)";
export const junctionConductor = "(?:wire|strap|cable|path)";
export const commonConductor = `(?:shared|common) (?:ground|return|feed|supply)(?: ${junctionConductor})?`;
export const returnConductor = `(?:black|green|brown|white|blue|red|yellow|braided|auxiliary|primary|secondary|body|chassis|ground) ${junctionConductor}`;
export const nearSplice = `${junctionConductor} (?:at|beside|next to|near) (?:the |an unlabeled )?splice`;
const list = (item: string) => `(?:the )?${item}(?:(?:, (?:and )?| and )(?:the )?${item})+`;
const sharedLoads = new RegExp(`^(only )?(${list(junctionDevice)}) share (?:a|the|this|one) (ground|return|feed|supply) (${junctionConductor})$`);
const parallelReturns = new RegExp(`^(?:the )?(${junctionDevice}) has (only )?(two|three|2|3) (known )?(?:ground|return) paths?[:,] (${list(returnConductor)})$`);
const cardLayout = new RegExp(`^(?:(?:job card|shop note|work order): )?(?:the )?(${junctionDevice}) (?:returns|grounds) (?:via|through) (${list(returnConductor)})$`);
const sideOf = (label: string) => /\b(?:ground|return)\b/.test(label) ? "return" : "feed";
const namedCommon = new RegExp(`^${commonConductor}$`);
const ending = new RegExp(junctionConductor + "$");

export function readJunctionLayout(line: string) {
  const shared = sharedLoads.exec(line), returns = parallelReturns.exec(line);
  const card = cardLayout.exec(line);
  if (!shared && !returns && !card) return;
  const names = shared?.[2] ?? returns?.[5] ?? card![2];
  const branches = names.split(/, (?:and )?| and /).map(s => s.replace(/^the /, ""));
  if (new Set(branches).size !== branches.length) return;
  if (returns && (returns[3] === "two" || returns[3] === "2" ? 2 : 3) !== branches.length) return;
  const device = returns?.[1] ?? card?.[1];
  const exhaustive = shared ? Boolean(shared[1]) : Boolean(returns && !returns[4]);
  function segmentFor(label: string) {
    if (device) {
      if (label === device) return commonSegment;
      return branches.includes(label) ? label : undefined;
    }
    if (label === "common conductor") return commonSegment;
    if (namedCommon.test(label)) {
      if (sideOf(label) !== sideOf(shared![3]) || (ending.test(label) && !label.endsWith(" " + shared![4]))) return;
      return commonSegment;
    }
    const name = label.replace(/ branch(?: (?:wire|strap|cable|path))?$/, "");
    return branches.includes(name) ? name : undefined;
  }
  return { branches, exhaustive, device, segmentFor };
}
