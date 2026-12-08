import type { ConsumerGuidance } from "./consumer-guidance";
import { numeral } from "./measurement-quantity";
import { wheelGeometryEvidence } from "./wheel-geometry-evidence";

type Guidance = Pick<ConsumerGuidance, "title" | "detail" | "question" | "sources">;
type Evidence = (typeof wheelGeometryEvidence)[keyof typeof wheelGeometryEvidence];
const cite = ({ source }: Evidence) => [{ label: source.publisher + " — " + source.revision, href: source.url }];
const unit = "mm|millimet(?:er|re)s?|cm|centimet(?:er|re)s?|m|met(?:er|re)s?|in|inch(?:es)?";
const distance = String.raw`(${numeral})\s*(${unit})`;
const perTurn = "(?:per|each) (?:turn|rotation|revolution)";
const axle = "(?:(?:the|my|our) )?(front|rear)(?:s| (?:tires?|tyres?|wheels?))?";
const travels = new RegExp(String.raw`^${axle} (?:travels?|covers?|rolls?) ${distance}(?: (${perTurn}))?$`);
const circumference = new RegExp(String.raw`^${axle} rolling circumference (?:is|measures) ${distance}$`);

function rollingDistance(clause: string) {
  const named = circumference.exec(clause);
  const hit = named ?? travels.exec(clause);
  if (!hit) return;
  const [, position, value, units] = hit;
  const factor = /^(mm|milli)/.test(units) ? 1 : /^(cm|centi)/.test(units) ? 10 : units.startsWith("in") ? 25.4 : 1000;
  const mm = Number(value.replaceAll(",", "")) * factor;
  if (Number.isFinite(mm) && mm > 0) return { position, mm, perTurn: Boolean(named || hit[4]) };
}

const equalTravel = "(?:(?:over|for) (?:the same distance|equal distances?)|(?:both (?:axles|wheels) (?:covered|traveled|travelled) the same distance))";
const noSlip = "(?:with(?:out slip(?:ping)?| no (?:wheel ?|tire )?slip)|without wheelspin)";
const travelConditions = new RegExp(`^(?:${equalTravel} (?:and )?${noSlip}|${noSlip} (?:and )?${equalTravel})$`);
const distanceOnly = new RegExp(`^${equalTravel}$`);
const tractionOnly = new RegExp(`^${noSlip}$`);
const unequalTravel = /^(?:over|for) different distances(?: without slipping| with no slip)?$/;
const slipping = /^(?:over the same distance )?with (?:wheelspin|(?:one axle|the tires) slipping)$/;
const turnQuestion = /^which (?:axle|end) (?:makes|completes|takes|will make) (more|fewer) (?:turns|revolutions|rotations)\?$|^which (?:axle|end) (?:turns|will turn) (more|less)(?: times)?\?$/;
const titleCase = (word: string) => word[0].toUpperCase() + word.slice(1);

const counted = new RegExp(String.raw`^${axle} (?:made|completed) (${numeral}) (?:turns?|revolutions?)$`);

function compareObservedTurns(message: string, fewer: boolean, sources: Guidance["sources"]): Guidance | undefined {
  const sameInterval = /^(?:over|during) (?:that|the) same interval, (.+)$/.exec(message.replace(/[.!]$/, ""));
  if (!sameInterval) return;
  const fields = sameInterval[1].split(" and ");
  if (fields.length !== 2) return;
  const first = counted.exec(fields[0]), second = counted.exec(fields[1]);
  if (!first || !second || first[1] === second[1]) return;
  const turns = [first, second].map(hit => Number(hit[2].replaceAll(",", "")));
  if (turns.some(n => !Number.isFinite(n) || n < 0)) return;
  const winner = (fewer ? turns[0] < turns[1] : turns[0] > turns[1]) ? first : second;
  return { title: turns[0] === turns[1] ? "Both make the same number" : titleCase(winner[1]),
    detail: `During the same interval the ${first[1]} completed ${turns[0]} turns and the ${second[1]} completed ${turns[1]}. The measured counts give the comparison directly.`, sources };
}

function axleTurns(report: string, question: string, followUp?: string): Guidance | undefined {
  const pieces = question.split(/, (?=which )/);
  if (pieces.length > 2) return;
  const ask = pieces.at(-1)!;
  const qualifier = pieces.length === 2 ? pieces[0] : "";
  const request = turnQuestion.exec(ask);
  if (!request) return;
  const fewer = ["fewer", "less"].includes(request[1] ?? request[2]);
  const clauses = report.replace(/^on an? (?:awd|4wd|all[ -]wheel[ -]drive) vehicle,? /, "").split(/\. /);
  if (clauses.length > 2) return;
  const comma = clauses[0].indexOf(", ");
  const prefix = comma < 0 ? "" : clauses[0].slice(0, comma);
  const hasPrefix = travelConditions.test(prefix) || distanceOnly.test(prefix) || tractionOnly.test(prefix);
  const readings = hasPrefix ? clauses[0].slice(comma + 2) : clauses[0];
  const conditions = [qualifier, clauses[1], hasPrefix ? prefix : ""].filter(Boolean);
  if (conditions.length > 1) return;
  const fields = readings.split(/ (?:and|versus) |; |, /);
  if (fields.length !== 2) return;
  const first = rollingDistance(fields[0]), second = rollingDistance(fields[1]);
  if (!first?.perTurn || !second || first.position === second.position) return;
  const condition = conditions[0] ?? "";
  const bothKnown = travelConditions.test(condition);
  const hasDistance = distanceOnly.test(condition);
  const hasTraction = tractionOnly.test(condition);
  const sources = cite(wheelGeometryEvidence.travel);
  if (unequalTravel.test(condition) || slipping.test(condition)) {
    if (followUp) return compareObservedTurns(followUp, fewer, sources);
    return { title: "The rolling comparison needs more evidence",
      detail: "The stated travel or traction conditions prevent circumference alone from establishing which axle turned more.",
      question: "Do you have measured turn counts for the same interval?", sources };
  }
  if (condition && !bothKnown && !hasDistance && !hasTraction) return;
  if (!bothKnown) {
    const confirmation = (followUp ?? "").replace(/[.!]$/, "").replace(/^yes, /, "");
    const complete = confirmation === "yes" || travelConditions.test(confirmation)
      || (hasDistance && tractionOnly.test(confirmation)) || (hasTraction && distanceOnly.test(confirmation));
    if (!complete) {
      if (followUp) return;
      return { title: "Check the rolling conditions", detail: "Circumference gives the distance covered by one turn when a tire rolls freely.",
        question: hasDistance ? "Did both axles roll without slipping?" : hasTraction ? "Did both axles cover the same distance?"
          : "Did both axles cover the same distance without slipping?", sources };
    }
  } else if (followUp) return;
  const difference = first.mm - second.mm;
  const same = Math.abs(difference) <= Number.EPSILON * Math.max(first.mm, second.mm);
  const winner = (fewer ? difference > 0 : difference < 0) ? first : second;
  const detail = `The ${first.position} tires cover ${Number(first.mm.toPrecision(12))} mm per turn and the ${second.position} tires cover ${Number(second.mm.toPrecision(12))} mm. ${wheelGeometryEvidence.travel.relationship}`;
  return { title: same ? "Both make the same number" : titleCase(winner.position), detail, sources };
}

const runoutQuestion = /^(?:which quantity is being (?:observed|measured)|what (?:kind|type) of runout is (?:this|that)|is (?:this|that) radial or lateral(?: runout)?|what (?:does|is) the indicator (?:measure|measuring))\?$/;
const instrument = "(?:a |the |my )?(?:dial )?(?:indicator|gauge)";
const rim = "(?:(?:the |my )?(?:rim|wheel rim)(?: edge| lip| flange| face)?|its outer edge)";
const rotation = "(?:as (?:the |my )?(?:wheel|rim) (?:rotates|turns|spins)|during (?:wheel |rim )?rotation)";
const indicatorTravel = new RegExp(`^(?:(${rotation}), |(?:a|the) rim is balanced on the machine (?:yet|but) )?${instrument} (?:shows|tracks) ${rim} (?:moving|moves|traveling|travelling) (.+?)(?: (once per (?:turn|revolution)|${rotation}))?$`);
const rotationSetup = /^(?:i|we) (?:spun|rotated|turned) (?:the|my|our) (?:wheel|rim)(?: on (?:the|a) (?:wheel )?balancer)?$/;
const radial = /^(?:towards? and away from (?:the )?(?:axle|hub|wheel|spindle) (?:center(?:line)?|centre(?:line)?|axis)|radially)$/;
const lateral = /^(?:(?:(?:side[ -]to[ -]side|back and forth) )?(?:along|parallel to) (?:the )?(?:axle|spindle|wheel)(?: axis| centerline| centreline)?|side[ -]to[ -]side|axially)$/;
const unspecified = /^(?:back and forth|in and out|up and down)$/;

function rimRunout(report: string, question: string, followUp?: string): Guidance | undefined {
  if (!runoutQuestion.test(question)) return;
  const clauses = report.split(". ");
  if (clauses.length > 2) return;
  const priorRotation = clauses.length === 2 && rotationSetup.test(clauses[0]);
  if (clauses.length === 2 && !priorRotation) return;
  const observed = indicatorTravel.exec(clauses.at(-1)!);
  if (!observed || !(priorRotation || observed[1] || observed[3])) return;
  let direction = observed[2];
  const sources = cite(wheelGeometryEvidence.rim);
  if (unspecified.test(direction)) {
    if (!followUp) return { title: "Check the indicator direction", detail: "The indicator picked up rim movement during rotation.",
      question: "Did the rim move toward and away from the axle centerline, or side to side along the axle?", sources };
    direction = followUp.replace(/[.!]$/, "").replace(/^(?:(?:the rim|it) (?:moved|moves) )/, "");
  } else if (followUp) return;
  const title = radial.test(direction) ? "Radial runout" : lateral.test(direction) ? "Lateral runout" : undefined;
  if (title) return { title, detail: wheelGeometryEvidence.rim.relationship + " A service decision also needs the measured amount, mounting setup and applicable limit.", sources };
}

export function wheelGeometry(report: string, question: string, followUp?: string) {
  const observation = followUp?.toLowerCase().trim();
  return axleTurns(report, question, observation) ?? rimRunout(report, question, observation);
}
