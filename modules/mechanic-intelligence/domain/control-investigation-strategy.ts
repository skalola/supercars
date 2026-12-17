// A bounded single-path control experiment. Labels refer to observed signal
// stages, never to a failed part. An inferred location is a hypothesis only.
export const stages = ["drive","response","feedback"] as const;
type Stage = typeof stages[number];
export type Signals = Partial<Record<Stage,boolean>>;
const hypotheses = ["drive","response","feedback","none"] as const;
type Hypothesis = typeof hypotheses[number];
type Episode = {label:Hypothesis;values:Record<Stage,boolean>};
export type ControlProgram = {stop:Hypothesis} | {measure:Stage;present:ControlProgram;absent:ControlProgram};

function investigate(rows:Episode[], remaining:readonly Stage[]):ControlProgram {
  if (rows.every(row=>row.label===rows[0].label)) return {stop:rows[0].label};
  // Select the observation that minimizes the largest remaining hypothesis set.
  const choices=remaining.map(measure=>{
    const present=rows.filter(row=>row.values[measure]);
    const absent=rows.filter(row=>!row.values[measure]);
    return {measure,present,absent};
  }).filter(choice=>choice.present.length && choice.absent.length)
    .sort((a,b)=>Math.max(a.present.length,a.absent.length)-Math.max(b.present.length,b.absent.length));
  if (!choices.length) throw Error("Indistinguishable diagnostic experiences");
  const best=choices[0],next=remaining.filter(stage=>stage!==best.measure);
  return {measure:best.measure,present:investigate(best.present,next),absent:investigate(best.absent,next)};
}

export function followControlProgram(program:ControlProgram, signals:Signals, evaluated: Stage[] = []) {
  // A downstream positive with a preceding negative contradicts this model.
  if(stages.some((stage,i)=>signals[stage]===false && stages.slice(i+1).some(later=>signals[later]===true))) return {status:"CONFLICT"} as const;
  let node=program;
  for(let depth=0;depth<=stages.length;depth++) {
    if("stop" in node) return {status:"HYPOTHESIS",stage:node.stop} as const;
    const stageIndex = stages.indexOf(node.measure);
    const impliedPresent = stages.slice(stageIndex + 1).some(stage => signals[stage] === true);
    const impliedAbsent = stages.slice(0, stageIndex).some(stage => signals[stage] === false);
    const value = signals[node.measure] ?? (impliedPresent ? true : impliedAbsent ? false : undefined);
    if(value===undefined)return {status:"MISSING_EVIDENCE",stage:node.measure} as const;
    evaluated.push(node.measure);
    node=value ? node.present : node.absent;
  }
  return {status:"CONFLICT"} as const;
}

// Check a stored program against the current observations independently of how
// its tree was learned. Each possible interruption implies a unique prefix of
// positive measurements in this bounded model.
export function verifyControlExecution(program: ControlProgram, signals: Signals) {
  const evaluated: Stage[] = [];
  const result = followControlProgram(program, signals, evaluated);
  const supported = hypotheses.filter(hypothesis => {
    const threshold = hypothesis === "none" ? stages.length : stages.indexOf(hypothesis);
    return stages.every((stage, index) => signals[stage] === undefined || signals[stage] === (index < threshold));
  });
  if (result.status === "CONFLICT") {
    if (supported.length !== 0) return;
  } else if (result.status === "HYPOTHESIS") {
    if (supported.length !== 1 || supported[0] !== result.stage) return;
  } else {
    const stageIndex = stages.indexOf(result.stage);
    const predictsPresent = supported.filter(hypothesis =>
      hypothesis === "none" || stages.indexOf(hypothesis) > stageIndex);
    if (signals[result.stage] !== undefined || !predictsPresent.length ||
        predictsPresent.length === supported.length) return;
  }
  return {
    result,
    evaluated,
    findings: evaluated.map(stage => ({
      stage,
      observed: signals[stage],
    })),
    hypotheses: supported,
    objective: "LOCALIZE_DISCREPANCY_OR_REQUEST_DISCRIMINATING_EVIDENCE" as const,
    completion: result.status === "HYPOTHESIS" ? "MODEL_RESULT" as const : "EVIDENCE_REQUIRED" as const,
  };
}

export function acquireControlExperience() {
  const rows = hypotheses.map(label => {
    let signal = true;
    const values = {} as Record<Stage, boolean>;
    for (const stage of stages) {
      if (stage === label) signal = false;
      values[stage] = signal;
    }
    return {label, values};
  });
  const program = investigate(rows, stages);
  // Independently validate all possible subsets, including contradictory
  // observations, before allowing any stored branch into the publication.
  const values = [undefined, false, true] as const;
  let verifiedCases = 0;
  for (const drive of values) for (const response of values) for (const feedback of values) {
    if (!verifyControlExecution(program, {drive, response, feedback}))
      throw Error("Independent control verification failed");
    verifiedCases++;
  }
  return {program, episodes: rows, verifiedCases};
}

export function acquireControlProgram() {
  return acquireControlExperience().program;
}

function controlObjective(turn: string) {
  const clause = turn.trim().split(/[.!]\s+/).at(-1)?.trim() ?? "";
  return /^(?:which|what) (?:signal |control )?stage (?:needs (?:independent )?verification|should (?:be|I|we) (?:independently )?(?:check|checked|verify|verified|test|tested)(?: next)?)\?$/i.test(clause) ||
    /^where (?:is the (?:signal )?(?:interruption|discrepancy)|(?:does|did) the signal (?:stop|drop out))\?$/i.test(clause) ||
    /^(?:which|what) (?:measurement|reading|signal) (?:should (?:I|we) (?:check|take|measure) next|would (?:help )?(?:isolate|localize) the (?:interruption|discrepancy))\?$/i.test(clause);
}

const controlArchitecture = /\b(?:active[- ]high|non[- ]inverting)\b/i;
const controlTopology = /\bsingle[- ]path\b/i;
const controlTiming = /\b(?:same test|same operating point|same activation)\b/i;
const activeCommand = /\b(?:command(?:ed)? (?:is |was )?(?:on|active)|activation command (?:is |was )?present)\b/i;
const controlTerms: Record<Stage, string> = {
  drive: "(?:measured drive|drive at the actuator)",
  response: "(?:independently measured response|independently observed response)",
  feedback: "(?:reported feedback|feedback signal)",
};
const controlReading = (term: string) => term + " (?:is |was )?(present|absent|unchanged|changed|unknown|unmeasured)";
const controlReadingSentence = new RegExp("^(?:" + Object.values(controlTerms).map(controlReading).join("|") + ")[.!]$", "i");
const controlCommandSentence = new RegExp("^(?:the )?" + activeCommand.source + "[.!]$", "i");
const setupIntroduction = /^(?:during|in|for|at|this|the)\b/i;

// Reduce only contemporaneous single-path reports to one evidence packet. A
// prior turn may repeat the active question, but cannot introduce a second
// objective, unbound prose, another setup or alternative physical conditions.
export function scopeSinglePathControlThread(turns: readonly string[]) {
  if (turns.length < 2 || turns.length > 8 || turns.join(" ").length > 1000) return;
  const objective = (turn: string) => /(?:^|[.!]\s+)([^.?!]+\?)$/.exec(turn)?.[1];
  const final = objective(turns.at(-1)!.trim());
  if (!final || !controlObjective(final)) return;
  const objectiveKey = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
  const statements: string[] = [];
  let setupCount = 0;
  let readingSeen = false;
  for (const raw of turns) {
    const turn = raw.trim();
    const question = objective(turn);
    if (question && objectiveKey(question) !== objectiveKey(final)) return;
    const body = question ? turn.slice(0, turn.lastIndexOf(question)).trim() : turn;
    if (!body) return;
    for (const statement of body.split(/(?<=[.!])\s+/)) {
      if (controlReadingSentence.test(statement)) readingSeen = true;
      else {
        if (readingSeen) return;
        const setup = setupIntroduction.test(statement) && controlArchitecture.test(statement) && controlTopology.test(statement) && controlTiming.test(statement);
        if (setup ? ++setupCount > 1 : !controlCommandSentence.test(statement)) return;
      }
      statements.push(statement);
    }
  }
  if (setupCount !== 1 || !readingSeen) return;
  const scoped = [...statements, final].join(" ");
  return controlInvestigationInput([scoped]) ? scoped : undefined;
}

export function controlInvestigationInput(turns:readonly string[]) {
  const text = turns.join(" ");
  if (!controlObjective(turns.at(-1) ?? "") || text.indexOf("?") !== text.lastIndexOf("?")) return;
  // Require the stated architecture and test. A vehicle symptom alone cannot
  // establish an active-high direct single-path actuator or its evidence roles.
  if(/\b(?:not (?:an? )?(?:active[- ]high|non[- ]inverting|single[- ]path)|not commanded|no activation command|command (?:is |was )?(?:off|inactive)|not (?:during )?the same|different (?:tests?|operating points?)|suppose|hypothetically|instead of|rather than|correction|previously|yesterday)\b/i.test(text))return;
  if(text.length>1500 || !controlArchitecture.test(text) || !controlTopology.test(text) || !controlTiming.test(text) ||
     !activeCommand.test(text) ||
     /\b(?:intermittent|inverted|latched|parallel|multiple actuators|shared control|PWM|active.low|may|might|hypothetical|not sure)\b/i.test(text))return;
  const signals:Signals={};
  for(const stage of stages){
    const re=new RegExp("\\b" + controlReading(controlTerms[stage]) + "\\b", "ig");
    const matches=[...text.matchAll(re)];
    if(matches.length>1)return;
    const value=matches[0]?.[1].toLowerCase();
    if(value && !["unknown","unmeasured"].includes(value))signals[stage]=["present","changed"].includes(value);
  }
  return Object.keys(signals).length ? signals : undefined;
}

export function presentControlResult(result:ReturnType<typeof followControlProgram>) {
  const description={drive:"delivered drive at the actuator",response:"independent physical response",feedback:"reported feedback"};
  if(result.status==="CONFLICT")return {title:"The signals conflict with the stated single path",detail:"Confirm the architecture, timing and reference points before interpreting the response."};
  if(result.status==="MISSING_EVIDENCE")return {title:"Verify the "+description[result.stage],
    detail:"Have the technician obtain the "+description[result.stage]+" independently during the same activation. Use the fitted system’s procedure before attributing the discrepancy."};
  if(result.stage==="none")return {title:"The observations are consistent with a responding path",detail:"The supplied evidence cannot isolate an interruption in this activation. An intermittent issue or a fault outside this single path remains possible."};
  return {title:"Localize the discrepancy at the "+description[result.stage],
    detail:"Under the stated single-path assumption, the first unsupported stage is the "+description[result.stage]+". Confirm its input and output under the same conditions before attributing a component fault. This comparison cannot establish a repair."};
}

export const parallelStages = ["branchA", "branchB", "total"] as const;
type ParallelStage = typeof parallelStages[number];
export const parallelHypotheses = ["neither", "a-only", "b-only", "both"] as const;
type ParallelHypothesis = typeof parallelHypotheses[number];
export type ParallelSignals = Partial<Record<ParallelStage, boolean>>;
export type ParallelProgram =
  | { stop: ParallelHypothesis }
  | { measure: ParallelStage; present: ParallelProgram; absent: ParallelProgram };

export function acquireParallelExperience() {
  // Public calibration. Independently remove or restore each input and record
  // which paths contribute and whether any flow reaches the common output.
  const episodes = parallelHypotheses.map((label, mask) => {
    const inletA = mask & 1 ? 2 : 0;
    const inletB = mask & 2 ? 3 : 0;
    return { label, values: { branchA: inletA > 0, branchB: inletB > 0, total: inletA + inletB > 0 } };
  });
  const learn = (rows: typeof episodes, remaining: readonly ParallelStage[]): ParallelProgram => {
    if (rows.length === 1) return { stop: rows[0].label };
    const choices = remaining.map(measure => ({
      measure, present: rows.filter(row => row.values[measure]), absent: rows.filter(row => !row.values[measure]),
    })).filter(choice => choice.present.length && choice.absent.length).sort((a, b) =>
      Math.max(a.present.length, a.absent.length) - Math.max(b.present.length, b.absent.length));
    const [best] = choices;
    if (!best) throw Error("No measurement separates competing branch hypotheses");
    const next = remaining.filter(stage => stage !== best.measure);
    return { measure: best.measure, present: learn(best.present, next), absent: learn(best.absent, next) };
  };
  const program = learn(episodes, parallelStages);
  const values = [undefined, false, true] as const;
  let verifiedCases = 0;
  for (const branchA of values) for (const branchB of values) for (const total of values) {
    if (!verifyParallelExecution(program, { branchA, branchB, total })) throw Error("Parallel verification failed");
    verifiedCases++;
  }
  return { program, episodes, verifiedCases };
}

export function verifyParallelExecution(program: ParallelProgram, signals: ParallelSignals) {
  // Independent conservation oracle for the positive/zero measurement
  // alphabet. With no reverse flow, a positive total needs at least one input.
  const states = parallelHypotheses.map(label => ({
    label,
    branchA: label === "a-only" || label === "both",
    branchB: label === "b-only" || label === "both",
    total: label !== "neither",
  })).filter(state => parallelStages.every(stage => signals[stage] === undefined || signals[stage] === state[stage]));
  const trace = { hypotheses: states.map(state => state.label), evaluated: [] as ParallelStage[] };
  if (!states.length) return { ...trace, status: "CONFLICT" } as const;
  let node = program;
  for (let depth = 0; depth <= parallelStages.length; depth++) {
    if ("stop" in node) {
      if (states.length === 1 && states[0].label === node.stop)
        return { ...trace, status: "HYPOTHESIS", hypothesis: node.stop } as const;
      return;
    }
    const stage = node.measure;
    const present = states.filter(state => state[stage]).length;
    if (signals[stage] === undefined && present > 0 && present < states.length)
      return { ...trace, status: "MISSING_EVIDENCE", stage } as const;
    trace.evaluated.push(stage);
    node = present ? node.present : node.absent;
  }
}

export function parallelInvestigationInput(turns: readonly string[]) {
  const turn = turns.at(-1) ?? "";
  // Require one contemporaneous snapshot with declared conservation
  // conditions. Earlier turns cannot silently supply branch readings.
  if (turns.length !== 1 || turn.length > 1500 || turn.indexOf("?") !== turn.lastIndexOf("?") ||
    !/\b(?:two parallel|parallel branches)\b/i.test(turn) ||
    !/\b(?:steady[- ]state|steady operating point)\b/i.test(turn) ||
    !/\bno (?:reverse flow|backfeed)\b/i.test(turn) ||
    !/\b(?:common|combined) (?:outlet|output|bus)\b/i.test(turn) ||
    /\b(?:not (?:two parallel|steady)|intermittent|series|third branch|different (?:tests?|times)|hypothetical|before|after|earlier)\b/i.test(turn)) return;
  const objective = turn.trim().split(/[.!]\s+/).at(-1)?.replace(/^(?:can you (?:tell me|tell|explain)|how (?:can|do) (?:I|we) tell)\s+/i, "") ?? "";
  const contribution = /^(?:which|what) (?:of the two )?(?:branches|branch|paths?|pumps?|feeds?|suppl(?:y|ies)) (?:is |are )?(?:contributing|delivering|supplying|feeding|providing)(?: (?:the )?(?:flow|current|(?:common )?(?:outlet|bus|load)))?\?$/i;
  const measurement = /^(?:which|what) (?:branch )?(?:measurement|reading|test) (?:would (?:help )?(?:distinguish|separate) (?:the )?(?:two )?(?:branches|pumps|feeds)|should (?:I|we) (?:check|take|measure) next)\?$/i;
  if (!contribution.test(objective) && !measurement.test(objective)) return;

  const site = "(branch [AB]|(?:pump|feed|supply) [AB]|(?:first|second) (?:branch|pump|feed|supply)|(?:common|combined|total) (?:outlet|output|bus))";
  const fact = new RegExp("\\b" + site + "(?:\\s+(current|flow))?\\s+(?:is|was|measures|reads|delivers|supplies|shows)\\s+" +
    "(zero|positive|nonzero|[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:\\s*[A-Za-z]+(?:\\s*[/⁄]\\s*[A-Za-z]+| per minute)?)?)", "gi");
  const readings: Partial<Record<ParallelStage, { kind: "current" | "flow"; magnitude?: number; present: boolean }>> = {};
  const factors = { a: ["current", 1], ma: ["current", 0.001], amp: ["current", 1], amps: ["current", 1],
    "l/min": ["flow", 1], "lpm": ["flow", 1], "liters per minute": ["flow", 1],
    "litres per minute": ["flow", 1] } as const;
  for (const [, location, quantity, value] of turn.matchAll(fact)) {
    const key = /^(?:first\b|.+ a$)/i.test(location) ? "branchA" :
      /^(?:second\b|.+ b$)/i.test(location) ? "branchB" : "total";
    if (readings[key]) return;
    const word = value.toLowerCase();
    if (["zero", "positive", "nonzero"].includes(word)) {
      if (!quantity) return;
      readings[key] = {
        kind: quantity.toLowerCase() === "current" ? "current" : "flow",
        present: word !== "zero", ...(word === "zero" ? { magnitude: 0 } : {}),
      };
      continue;
    }
    const numeric = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*(.+)$/.exec(word);
    if (!numeric) return;
    const unit = numeric[2].replace(/\s*[/⁄]\s*/g, "/").trim();
    const factor = factors[unit as keyof typeof factors];
    const magnitude = factor && Number(numeric[1]) * factor[1];
    if (!factor || magnitude === undefined || !Number.isFinite(magnitude) || magnitude < 0 ||
      (quantity && quantity.toLowerCase() !== factor[0])) return;
    readings[key] = { kind: factor[0], magnitude, present: magnitude > 0 };
  }
  const reported = Object.values(readings);
  if (new Set(reported.map(reading => reading.kind)).size !== 1) return;
  // Keep exact arithmetic comparisons to exact readings. A mismatch rejects
  // applicability and leaves the normal acquisition/verification path in charge.
  const { branchA, branchB, total } = readings;
  const totalMagnitude = total?.magnitude;
  if (totalMagnitude !== undefined) {
    const a = branchA?.magnitude;
    const b = branchB?.magnitude;
    const tolerance = 1e-9 * Math.max(totalMagnitude, a ?? 0, b ?? 0);
    if ((a !== undefined && a - totalMagnitude > tolerance) ||
        (b !== undefined && b - totalMagnitude > tolerance) ||
        (a !== undefined && b !== undefined && Math.abs(a + b - totalMagnitude) > tolerance)) return;
  }

  const signals: ParallelSignals = {};
  for (const stage of parallelStages) if (readings[stage]) signals[stage] = readings[stage].present;
  return Object.keys(signals).length ? signals : undefined;
}

export function presentParallelResult(result: NonNullable<ReturnType<typeof verifyParallelExecution>>) {
  if (result.status === "CONFLICT") return {
    title: "The branch and combined measurements conflict",
    detail: "Confirm the branch identities, measurement direction and steady operating point before drawing a conclusion.",
  };
  if (result.status === "MISSING_EVIDENCE") {
    const site = { branchA: "branch A", branchB: "branch B", total: "the combined output" }[result.stage];
    return { title: "Verify the contribution at " + site,
      detail: "An independent measurement at " + site + " under the same operating condition distinguishes the remaining explanations. Have a technician follow the system’s test procedure." };
  }
  const descriptions = {
    neither: "Neither branch contributes",
    "a-only": "Only branch A contributes",
    "b-only": "Only branch B contributes",
    both: "Both branches contribute",
  };
  return { title: descriptions[result.hypothesis],
    detail: "This describes contribution in the stated steady test. The measurements do not establish why a branch is inactive or authorize a repair." };
}
