// A pedal reaching the floor and a vehicle failing to decelerate are independent
// observations. Neither requires a fluid leak, a warning light, or a fault code.
const brakeContext = /\b(?:brakes?|braking|abs)\b/i;
const pedalSystem = /\b(?:brakes?|braking|abs|clutch|accelerator|throttle|gas pedal)\b/gi;
const lossOfBrakes = /\b(?:brakes? (?:failed|stopped working|won't work|don't work|barely work|gave out)|(?:have|had|got) no brakes|(?:lost|loss of) (?:my |the )?brakes|(?:lost|loss of|no) braking(?![- ](?:power |force |response )?(?:issues?|problems?|warnings?|noise|required|needed)\b)(?: power| force| response)?\b)/i;
const noPedalResistance = /\bno resistance (?:in|at|from) (?:the |my )?(?:brake )?pedal\b/i;
// Hydraulic pressure loss can occur before the pedal reaches the floor.
const breachedHydraulicLine = /\b(?:hydraulic brake|brake) (?:metal |flexible |steel |rubber |hydraulic )*(?:lines?|pipes?|hoses?) (?:has |have |is |was |just |completely )*(?:split|burst|torn|tore|ruptured|cracked open|broken open|severed)\b/i;
const pressureLoss = /\b(?:pedal|brakes?)\s+(?:(?:will|would|can|could|does|did) not|won't|wouldn't|can't|cannot|couldn't|doesn't|didn't|fails? to)\s+(?:build|hold|maintain) (?:any |hydraulic |brake )?pressure\b/i;
const fluidEscape = /\bbrake fluid (?:is |was |keeps )?(?:pouring|streaming|gushing|pours|streams|gushes|leaking|leaks) (?:out of|out at|out from|out by|from|at|by)\b/i;
const pedalTravel = /\b(?:pedal|foot)\s+(?:(?:just|suddenly|now|go|went|goes|sink|sank|sinks|drop|dropped|drops|fall|fell|falls|straight|right|all the way)\s+)*(?:to (?:the )?(?:floor(?:board)?|carpet)|bottom(?:s|ed)? out)\b/i;
const weakStop = /\b(?:barely|hardly) (?:managed to |able to )?(?:stop(?:ped)?|slow(?:ed)?(?: down)?|bring (?:the |my |our )?(?:car|vehicle|truck|van) to a stop)\b/i;
const pedalCommand = /\b(?:stood on|stomped (?:on|down on)|pushed|pressed|held|had|put|jammed) (?:both feet on |my foot on )?(?:the |my )?(?:service |brake )?(?:brakes?|pedal)\b|\b(?:pedal|foot) (?:was |is )?(?:all the way )?(?:on|against|at) (?:the )?(?:floor(?:board)?|carpet)\b/i;
const negligibleDeceleration = /\b(?:barely|hardly|only just) (?:slows?|slowed|stops?|stopped|shed|loses?|lost|drops?|dropped|reduces?|reduced) (?:down|any speed|speed|at all)\b|\b(?:would(?:n't| not)|did(?:n't| not)|does(?:n't| not)|won't|failed to) (?:slow(?: down)?|decelerate|lose speed|come to a stop)\b|\b(?:almost no|little to no|next to no) (?:deceleration|stopping (?:force|power)|braking)\b/i;
const currentBrakeCommand = /\b(?:service |brake )?brake pedal (?:is |was )?(?:held down|pressed hard|fully applied|on the (?:floor|carpet))\b/i;
const motionContext = /\b(?:car|van|vehicle|truck|suv|bus|trailer|coupe|driving|traffic|road|brakes?|braking)\b/i;
const sustainedBrakeCommand = /\b(?:hold(?:ing)?|kept|keep(?:ing)?|held|maintain(?:ing)?) (?:steady |constant |firm |continuous |the |my |foot |brake )*(?:pressure|pedal|applied)\b/i;
const collapsingBrake = /\b(?:pedal|it) (?:keeps? |just |slowly |gradually |still )*(?:sink(?:s|ing)?|sank|creep(?:s|ing)?|drop(?:s|ping)?|travels? farther|goes lower)\b/i;
const repeatedBrakeApplications = /\b(?:pump(?:ing|ed)?|press(?:ing|ed)?|apply(?:ing)?|applied) (?:the |my )?(?:brake )?pedal (?:twice|repeatedly|(?:two|three|several) times)\b/i;
const temporaryBrakeRecovery = /\b(?:only (?:then )?(?:gets?|got|regains?|regained|returns?|returned)|(?:gets?|got|returns?|returned|firms? up) (?:back |briefly|for a moment|for a second)|before (?:it |i |we )?(?:bites?|can stop|can slow down|feel(?:s)? firm|builds? pressure))\b/i;
const vehicleObject = /^\s+(?:the|my|our) (?:car|vehicle|truck|van|suv)\b/i;
const stopCircumstance = /^(?:\s*$|\s+(?:at|before|even|despite|in time|when|with|until|this morning|today|yesterday)\b)/i;
const brakePerformance = /\b(?:takes? longer to stop|braking is weaker|(?:stopping|braking) distance (?:has )?increased|(?:cannot|can't|could not|couldn't) stop (?:the car|the vehicle)|(?:car|vehicle) (?:will not|won't) stop|(?:hard|difficult) to (?:stop|keep (?:it|the car) straight)|(?:cannot|can't) (?:keep (?:it|the car) straight|stop (?:safely|normally)))\b/i;
// A vehicle moving against a fully applied service brake is a failed hold.
const movingVehicle = /\b(?:car|truck|van|vehicle|suv) (?:still |keeps |continues to |is still |is )?(?:rolls?|rolling|creeps?|creeping|moves?|moving)\b/i;
const appliedPedal = /\b(?:brake pedal (?:held |pressed |pushed )?(?:against|to|on) (?:the )?(?:floor|carpet)|brakes? (?:(?:are|were|is|was) )?(?:firmly |fully |hard )?(?:applied|pressed) (?:fully|firmly|hard)|brakes? (?:(?:are|were|is|was) )?(?:fully|firmly) applied)\b/i;
const unreported = /\b(?:is|does|did|would|could)\s+(?:this|that|it)\s+(?:prove|mean|imply|indicate|confirm|establish|suggest|(?:proof|evidence) (?:of|that))\b|\b(?:if|unless|suppose|supposing|hypothetical\w*|whether|imagine|used to|would happen|might|could theoretically)\b|\b(?:what|why|how) (?:would|could)\b/i;

function affirmed(clause: string, match: RegExpExecArray | null) {
  if (!match) return false;
  const before = clause.slice(0, match.index);
  const after = clause.slice(match.index + match[0].length);
  return !/\b(?:no evidence of|no sign of|no longer|no|did not|never|not|didn't|doesn't|without)\s+(?:(?:a|any|the|my|our|actual) )*$/i.test(before)
    && !/^\s+(?:(?:is|was|has been) )?(?:ruled out|resolved|absent)\b/i.test(after);
}

// Link a reported brake command to the same vehicle's contrary response.
function reportsFailedHold(sentence: string) {
  const clauses = sentence.split(/,?\s+\b(?:but|yet|however)\b[:,]?\s*/i);
  return clauses.some((motion, index) => {
    if (!index) return false;
    const command = clauses[index - 1];
    const movement = movingVehicle.exec(motion);
    if (!movement || !affirmed(command, appliedPedal.exec(command))) return false;
    if (unreported.test(command) || unreported.test(motion.slice(0, movement.index))) return false;
    if (/\b(?:released?|before|after|without|not|never|parking|another|other)\b/i.test(command + " " + motion)) return false;
    return /^\s*(?:(?:my|our|the)\s+)?$/i.test(motion.slice(0, movement.index));
  });
}

const brakeHoseContext = /\b(?:brake (?:flex(?:ible)? )?(?:hose|line)|(?:flex(?:ible)? |rubber )?(?:hose|line) (?:going |running )?(?:to|at|by|feeding|on) (?:the |my |a |front |rear |left |right )*(?:caliper|wheel cylinder)|caliper (?:flex(?:ible)? )?hose)\b/i;
const seriousHoseDamage = /\b(?:bulg(?:e|es|ed|ing)|blister(?:s|ed|ing)?|balloon(?:s|ed|ing)?|(?:bubble|lump|swelling) (?:that )?(?:gets bigger|grows|forms|expands|appears) (?:when|under|with)\b|exposed (?:reinforcement|braid|cords|fabric)|(?:reinforc(?:ement|ing)|braid|cords|fabric) (?:is |are )?(?:exposed|showing|visible)|(?:chafed|rubbed|worn) (?:through|down to) (?:the )?(?:braid|cords|reinforcement)|split(?:s|ting)?|ruptur(?:ed|es)|(?:leak(?:s|ing)?|weep(?:s|ing)?|drip(?:s|ping)?) (?:brake fluid|at|under|when|from))\b/i;
const hoseReference = /^\s*(?:it|its|the (?:hose|line|braid|reinforcement|rubber))\b/i;

function reportsCompromisedBrakeHose(report: string, previous: string) {
  const preceding = previous.split(/[.!?;\n]/).filter(clause => clause.trim()).at(-1) ?? "";
  let brakeHose = !unreported.test(preceding) && affirmed(preceding, brakeHoseContext.exec(preceding));
  for (const clause of report.split(/[.!?;\n,]|\b(?:but|however|and)\b/i)) {
    if (!clause.trim()) continue;
    const bound = !unreported.test(clause) && (affirmed(clause, brakeHoseContext.exec(clause)) ||
      (brakeHose && hoseReference.test(clause) && !/\b(?:fuel|coolant|steering|clutch|refrigerant)\b/i.test(clause)));
    if (bound && affirmed(clause, seriousHoseDamage.exec(clause)) &&
        !/\b(?:no longer|not currently|not actually|used to|since (?:replaced|fixed))\b/i.test(clause)) return true;
    brakeHose = bound;
  }
  return false;
}

function brakePedalContext(text: string, previous: boolean) {
  const last = [...text.matchAll(pedalSystem)].at(-1);
  return last ? brakeContext.test(last[0]) : previous;
}

export function reportsBrakeLoss(report: string, priorBrakeContext = "") {
  report = report.toLowerCase().replaceAll("’", "'");
  if (reportsCompromisedBrakeHose(report, priorBrakeContext) || report.split(/[.!?;\n]/).some(reportsFailedHold)) return true;
  const earlierCommand = priorBrakeContext.split(/[.!?;\n]/).filter(clause => clause.trim()).at(-1) ?? "";
  for (const sentence of report.split(/[.!?;\n]/)) {
    if (unreported.test(sentence) || /\b(?:clutch|accelerator|throttle|gas pedal|parking brake)\b/i.test(sentence)) continue;
    if (brakeContext.test(sentence) && (
        (affirmed(sentence, sustainedBrakeCommand.exec(sentence)) && affirmed(sentence, collapsingBrake.exec(sentence))) ||
        (affirmed(sentence, repeatedBrakeApplications.exec(sentence)) && affirmed(sentence, temporaryBrakeRecovery.exec(sentence)))
      )) return true;
    const command = affirmed(sentence, pedalCommand.exec(sentence)) ||
      (!unreported.test(earlierCommand) && affirmed(earlierCommand, currentBrakeCommand.exec(earlierCommand)) &&
        !/\b(?:released|let off|before pressing)\b/i.test(sentence));
    if (command && affirmed(sentence, negligibleDeceleration.exec(sentence)) && motionContext.test(sentence)) return true;
  }
  let braking = brakePedalContext(priorBrakeContext, false);
  // A contrast can introduce a real observation after a hypothetical or denial.
  for (const statement of report.split(/[.!?;\n]|\b(?:but|however)\b/i)) {
    const conditional = statement.search(unreported);
    const observed = conditional < 0 ? statement : statement.slice(0, conditional);
    if (affirmed(observed, movingVehicle.exec(observed)) && affirmed(observed, appliedPedal.exec(observed)) &&
        /\b(?:despite|even with|although|while|with)\b/i.test(observed) &&
        !/\b(?:without|before|released|not|never)\b/i.test(observed)) return true;
    for (const clause of observed.split(/,|\band\b/i)) {
      if (affirmed(clause, lossOfBrakes.exec(clause))) return true;
      if (affirmed(clause, breachedHydraulicLine.exec(clause))) return true;
      const pedal = pedalTravel.exec(clause);
      if (pedal && affirmed(clause, pedal) && brakePedalContext(clause.slice(0, pedal.index), braking)) return true;
      braking = brakePedalContext(clause, braking);
      if (affirmed(clause, fluidEscape.exec(clause))) return true;
      if (braking && (affirmed(clause, noPedalResistance.exec(clause)) ||
        affirmed(clause, pressureLoss.exec(clause)))) return true;
      const weak = weakStop.exec(clause);
      if (weak && affirmed(clause, weak)) {
        const after = clause.slice(weak.index + weak[0].length);
        const driver = /\b(?:i|we) (?:could|was|were)\s*$/i.test(clause.slice(0, weak.index));
        if (vehicleObject.test(after) || weak[0].endsWith("to a stop") ||
          ((braking || driver) && stopCircumstance.test(after))) return true;
      }
      const impaired = brakePerformance.exec(clause);
      if (braking && impaired && affirmed(clause, impaired) &&
        !/^\s+\w+ing\b/i.test(clause.slice(impaired.index + impaired[0].length))) return true;
    }
  }
  return false;
}
