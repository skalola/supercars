import { workshopReport } from "./workshop-report";
import type { ConsumerGuidance } from "./consumer-guidance";
import { mechanicalMeasurements } from "./mechanical-measurement-evidence";
import { numeral } from "./measurement-quantity";

const evidence = mechanicalMeasurements.jointAngle;
const sources = [{ label: evidence.source.publisher + " operating-angle guide", href: evidence.source.url }];
const target = /^(?:what(?: is| was|['’]s)|(?:which|what) (?:other |additional |missing )?(?:signed )?(?:slope|inclination|reading) (?:do (?:you|we|i) need|is needed) to (?:calculate|determine)) (?:the |my )?(front|rear) (?:(?:u[- ]?joint|universal joint|joint) (?:operating |working )?angle|working angle)\?$/;
const memberNames = {
  output: "transmission output shaft", shaft: "driveshaft", pinion: "axle pinion shaft",
} as const;
type Member = keyof typeof memberNames;
type Facing = "front" | "rear";
type Slope = { magnitude: number; direction?: "up" | "down"; toward?: Facing; explicitSign?: boolean };
type Geometry = {
  slopes: Partial<Record<Member, Slope>>;
  plane?: "pair" | "all" | "requested";
  positive?: "up" | "down";
  toward?: Facing;
};
const positiveSign = /^(?:positive|positive (?:slope|inclination|readings?)) (?:is|means) (up|down)(?:wards?)? (?:to|toward) the (front|rear)$/;
const member = /^(?:the |my |our )?((?:transmission|gearbox) output(?: shaft)?|drive ?shaft|prop(?:eller)? shaft|(?:axle |differential )?pinion(?: shaft)?)\s*(?:slopes?|inclination|pitch|reads?|measures|is|was|:|=)\s*(.+)$/;
const measured = new RegExp(String.raw`^(${numeral})\s*(?:degrees?|°)(?: (up|down)(?:wards?)?)?(?: (?:to|towards?) (?:the )?(rear|front))?$`);
const viewing = /^(?:seen (?:from the side|in side view)|in side view), /;
const plane = /^(both|the two|all(?: three)?|the) (?:shaft )?(?:axes|shafts) (?:lie|are) in (?:the same|one|a common) vertical plane$/;
const orientation = /^(?:all )?(?:slopes|inclinations|readings) (?:were |are )?measured (?:from )?(front to rear|rear to front)$/;
const compound = /\b(?:compound (?:angle|offset)|(?:horizontal|lateral|sideways) offset|different vertical planes|(?:not|aren['’]t) (?:in |in the )?(?:the )?same vertical plane)\b/;

function readSlope(text: string): Slope | undefined {
  if (text === "level" || text === "horizontal") return { magnitude: 0 };
  // Normalize direction-before-magnitude wording through the same unit parser.
  const directed = /^(up|down) (.+?)( (?:to|towards?) (?:the )?(?:rear|front))?$/.exec(text);
  const hit = measured.exec(directed ? `${directed[2]} ${directed[1]}${directed[3] ?? ""}` : text);
  if (!hit || (/^[+-]/.test(hit[1]) && hit[2])) return;
  const magnitude = Number(hit[1].replaceAll(",", ""));
  if (!Number.isFinite(magnitude) || Math.abs(magnitude) >= 90) return;
  return { magnitude, explicitSign: /^[+-]/.test(hit[1]), direction: hit[2] as Slope["direction"], toward: hit[3] as Facing | undefined };
}

function readReport(text: string, facts: Geometry) {
  for (const clause of text.replace(viewing, "").split(/\.\s+|;\s*|,\s+| and /)) {
    const placement = plane.exec(clause), orientationMatch = orientation.exec(clause), convention = positiveSign.exec(clause);
    if (placement) {
      facts.plane = placement[1].startsWith("all") ? "all" : facts.plane ?? "pair";
    } else if (orientationMatch || convention) {
      const facing = convention ? convention[2] as Facing : orientationMatch![1] === "front to rear" ? "rear" : "front";
      if (convention) {
        const positive = convention[1] as "up" | "down";
        if (facts.positive && facts.positive !== positive) return false;
        facts.positive = positive;
      }
      if (facts.toward && facts.toward !== facing) return false;
      facts.toward = facing;
    } else {
      const hit = member.exec(clause);
      if (!hit) return false;
      const role: Member = hit[1].includes("output") ? "output" : hit[1].includes("pinion") ? "pinion" : "shaft";
      const slope = readSlope(hit[2]);
      if (!slope || facts.slopes[role]) return false;
      facts.slopes[role] = slope;
    }
  }
  return true;
}

function signed(slope: Slope, facts: Geometry) {
  if (slope.magnitude === 0) return 0;
  const facing = slope.toward ?? facts.toward;
  const direction = slope.direction ?? facts.positive;
  if (!facing || !direction || (slope.toward && facts.toward && slope.toward !== facts.toward)) return;
  return slope.magnitude * (direction === "up" ? 1 : -1) * (facing === "rear" ? 1 : -1);
}

function clarify(detail: string, question: string): ConsumerGuidance {
  return { urgency: "UNDETERMINED", title: "Confirm the driveline geometry", detail, question, sources };
}

// A side-view calculation can reject an assumed angle when a second
// projection shows a direction change. It cannot quantify the true angle.
const zeroClaim = /^is (?:zero|0)(?: degrees?|°)? (?:a (?:defensible|valid|supported) |the (?:actual |true )?)(front|rear) (?:u[- ]?joint|universal joint|joint) (?:operating |working )?angle(?: from (?:these|those) readings)?\?$/;
function differentHorizontalDirections(report: string, end: string) {
  const adjoining = end === "front" ? "(?:(?:gearbox|transmission) )?output(?: shaft)?" : "(?:(?:axle|differential) )?pinion(?: shaft)?";
  const shaft = "(?:drive ?shaft|prop(?:eller)?[ -]?shaft)";
  const turn = "(?:also )?(?:angles|points|slants) (?:to the )?(?:left|right) of (?:the )?";
  const observation = new RegExp(`^(?:looking from above|in (?:the )?(?:top|plan) view|viewed from above),? (?:the )?(?:${shaft} ${turn}${adjoining}|${adjoining} ${turn}${shaft})$`);
  const statements = workshopReport(report);
  return statements.some(s => s.role === "observation" && observation.test(s.text))
    && !statements.some(s => s.role === "unconfirmed" || /\b(?:parallel|different (?:capture|test)|no (?:horizontal|lateral) (?:angle|offset))\b/.test(s.text));
}

export function drivelineOperatingAngle(report: string, question: string, ...updates: string[]): ConsumerGuidance | undefined {
  const claim = zeroClaim.exec(question);
  if (claim && !updates.length && differentHorizontalDirections(report, claim[1])) return {
    urgency: "UNDETERMINED", title: "The top-view directions rule out a zero joint angle",
    detail: "The adjoining shafts point in different directions when viewed from above. Side-view slopes alone cannot establish their true operating angle. The horizontal directions or included angle and the vertical inclinations are needed to quantify it.", sources };
  const end = target.exec(question)?.[1];
  if (!end) return;
  const pair: [Member, Member] = end === "front" ? ["output", "shaft"] : ["shaft", "pinion"];
  const facts: Geometry = { slopes: {} };
  const planeQuestion = `Do the ${memberNames[pair[0]]} and ${memberNames[pair[1]]} lie in the same vertical plane?`;
  const needsPlane = () => !facts.plane || (facts.plane === "pair" && Object.keys(facts.slopes).length > 2);
  for (const [index, raw] of [report, ...updates].entries()) {
    const text = raw.toLowerCase().trim().replace(/[−–]/g, "-").replace(/[.!]$/, "");
    if (text.includes("?")) return;
    if (compound.test(text) && !/\b(?:no|without) (?:horizontal|lateral|sideways) offset\b/.test(text))
      return clarify("The side-view inclinations alone cannot establish this compound joint angle.", "What are the horizontal and vertical directions of both adjoining shafts?");
    const missing = pair.filter(role => !facts.slopes[role]);
    if (index && !missing.length && needsPlane() && text === "yes") {
      facts.plane = "requested";
      continue;
    }
    if (index) {
      const role = missing.length === 1 ? missing[0] : !missing.length && !needsPlane()
        ? pair.find(role => signed(facts.slopes[role]!, facts) === undefined) : undefined;
      if (role) {
        const prior = facts.slopes[role];
        const direct = readSlope(text);
        const direction = /^(?:it )?(rises?|falls?|up|down)(?: (?:to|towards?) the rear)?$/.exec(text);
        if (prior?.explicitSign && /^(up|down)(?: toward the rear)?$/.test(text) && !facts.positive) {
          const risesRearward = text.startsWith("up");
          facts.positive = (facts.toward === "front" ? !risesRearward : risesRearward) ? "up" : "down";
          facts.toward ??= "rear";
          continue;
        }
        if (prior && direction && !prior.explicitSign) {
          facts.slopes[role] = { magnitude: prior.magnitude, direction: /^(?:rise|up)/.test(direction[1]) ? "up" : "down", toward: "rear" };
          continue;
        }
        if (direct) {
          if (prior && Math.abs(direct.magnitude) !== Math.abs(prior.magnitude)) return;
          facts.slopes[role] = { ...direct, toward: direct.toward ?? (direct.direction ? "rear" : undefined) };
          continue;
        }
      } else if (!missing.length && !needsPlane()) return;
    }
    if (!readReport(text, facts)) return;
  }

  const missing = pair.filter(role => !facts.slopes[role]);
  if (missing.length) {
    const names = missing.map(role => memberNames[role]).join(" and ");
    return clarify(`The ${end} joint connects the ${memberNames[pair[0]]} and the ${memberNames[pair[1]]}.`,
      `What is the slope of the ${names}, in degrees up or down toward the rear?`);
  }
  if (needsPlane())
    return clarify("A side view can hide a horizontal offset.", planeQuestion);
  const [first, second] = pair.map(role => signed(facts.slopes[role]!, facts));
  if (first === undefined || second === undefined) {
    const role = first === undefined ? pair[0] : pair[1];
    if (facts.slopes[role]!.explicitSign) return clarify("The inclinometer sign depends on the measurement convention.",
      "Does positive mean up or down toward the rear?");
    return clarify("Each inclination needs a direction against the same horizontal reference.",
      `Does the ${memberNames[role]} rise or fall toward the rear for that ${facts.slopes[role]!.magnitude}° reading?`);
  }
  const angle = Number(Math.abs(first - second).toPrecision(12));
  const amount = `${angle} ${angle === 1 ? "degree" : "degrees"}`;
  return { urgency: "UNDETERMINED", title: `${end === "front" ? "Front" : "Rear"} U-joint operating angle: ${amount}`,
    equivalentAnswers: [amount, `${angle} degrees`, `${angle}°`],
    detail: `Measured toward the rear with upward positive, the ${memberNames[pair[0]]} is ${first}° and the ${memberNames[pair[1]]} is ${second}°. Their angular separation is ${amount}.`, sources };
}
