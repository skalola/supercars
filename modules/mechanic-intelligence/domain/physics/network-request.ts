import { compareBranchAlternatives, namedBranchAlternatives } from "./network-hypotheses";
import { contains, type Bounds } from "./interval";
import { convertPhysicalUnit } from "../engineering-tools";
import { resistorConnections } from "../resistor-topology";
import { solveDCNetwork, type Resistor } from "./dc-network";
import type { PhysicsProblem } from "./problem";

const label = "([A-Z][A-Z0-9_]{0,7}|[0-9]{1,2})";
const pair = new RegExp(
  "\\b(?:between|across|from|connects?)\\s+(?:(?:node|terminal|pin|point)s?\\s+)?" +
    label +
    "\\s*(?:and|to|[-–])\\s*(?:(?:node|terminal|pin|point)\\s+)?" +
    label +
    "\\b",
);
const shorthand = new RegExp(
  "\\b" + label + "\\s*(?:[-–→]|to)\\s*" + label + "\\b",
);
const endpoints = (s: string) => pair.exec(s) ?? shorthand.exec(s);

const point = "(?:(?:node|terminal|pin|point) +)?" + label;
const endpointVoltage = new RegExp(
  "\\b(?:(?:voltage|potential difference) (?:(between) " + point + " and " + point +
    "|(from) " + point + " to " + point + "|(?:at )?" + point + " (?:relative to|with respect to|referenced to) " + point + "))[?.]?$",
);
function requestedVoltageEndpoints(ask: string) {
  const match = endpointVoltage.exec(ask.trim());
  if (!match) return undefined;
  return { first: match[2] ?? match[5] ?? match[7], second: match[3] ?? match[6] ?? match[8], mode: match[1] ? "magnitude" : "signed" };
}

// Admit only one boundary current and one named branch voltage on a common
// graph. Both may use one physical solve, but each retains its own result.
const sourceCurrent = "(?:the )?(?:total|source|supply) current";
const branchVoltage = "(?:the )?(?:voltage(?: drop)?|potential difference) across (?:the )?R[0-9]+";
const pairedGoal = new RegExp(
  "^(?:what is|what are|calculate|determine|find|compute) (?:" +
    sourceCurrent + ",? and " + branchVoltage + "|" + branchVoltage + ",? and " + sourceCurrent + ")[?.]?$", "i",
);
// KVL determines one unmeasured drop only when the same capture covers the
// complete single path and the other individually identified passive drop.
const remainingResistanceGoal = /^(?:what is|calculate|compute|find|determine) (?:the )?(?:effective )?resistance of (?:resistor )?(R[0-9]+)[?.]?$/i;
const twoElementSeries = /\b(R[0-9]+) and (R[0-9]+) (?:are|were) the only (?:resistors|loads|elements) in (?:the |a )?(?:DC )?series (?:circuit|path|loop)\b/i;

function inferredSeriesResistance(p: PhysicsProblem) {
  const goal = remainingResistanceGoal.exec(p.ask.trim());
  if (p.turns.length !== 1 || !goal) return;
  const report = p.turns[0].slice(0, p.turns[0].lastIndexOf(p.ask));
  const topology = twoElementSeries.exec(report);
  if (!topology) return;
  const wanted = goal[1].toUpperCase();
  const branches = [topology[1].toUpperCase(), topology[2].toUpperCase()];
  const missing = (detail: string) => ({
    title: "The series resistance is undetermined", detail, status: "MISSING_EVIDENCE" as const, calculations: [],
    request: { target: "resistance", classification: "UNDERDETERMINED",
      unresolvedDependency: { kind: "SERIES_RESIDUAL_PREREQUISITE", detail } },
  });
  if (new Set(branches).size !== 2 || !branches.includes(wanted)
      || /\b(?:parallel|shunt|bypass|additional|unconfirmed|unknown connection|might|possibly|estimated|open circuit)\b/i.test(report)) {
    return missing("Confirm that the requested resistor is one of exactly two elements on the unbranched DC path.");
  }
  const other = branches.find(branch => branch !== wanted)!;
  const voltage = p.active.filter(q => q.dimension === "voltage");
  const current = p.active.filter(q => q.dimension === "current");
  if (p.active.length !== 3 || voltage.length !== 2 || current.length !== 1 ||
      p.active.some(q => !["REPORTED", "MEASUREMENT"].includes(q.role)) || p.groups.some(group => group.shape !== "SCALAR")) {
    return missing("Identify one applied DC voltage, one measured drop across the other resistor, and one measured series-path current.");
  }
  const supply = voltage.find(q => /\b(?:(?:applied|total|source|supply) (?:DC )?voltage|voltage across (?:both resistors|the (?:series )?(?:circuit|path)))\b/i.test(q.fragment));
  const knownDrop = voltage.find(q => new RegExp("\\b(?:voltage drop|drop|voltage) across (?:resistor )?" + other + "\\b", "i").test(q.fragment));
  const pathCurrent = current[0];
  if (!p.active.every(q => q.sentence === pathCurrent.sentence) ||
      !/\b(?:simultaneously|same (?:capture|operating point|sample))\b/i.test(pathCurrent.sentence)
      || /\b(?:later|earlier|after changing|before changing|different (?:capture|operating point|condition))\b/i.test(report)) {
    return missing("Provide the applied voltage, other resistor drop and series current together from one operating point.");
  }
  if (!supply || !knownDrop || supply === knownDrop ||
      !/\b(?:series|path|loop|circuit|total|source|supply) current\b|\bcurrent through (?:both resistors|the (?:series )?(?:path|loop))\b/i.test(pathCurrent.fragment)) {
    return missing("Label the applied voltage across both resistors, the drop across the other resistor, and the current through the shared series path.");
  }
  const volts = supply.normalized.value, otherVolts = knownDrop.normalized.value, amps = pathCurrent.normalized.value;
  if (!Number.isFinite(volts) || !Number.isFinite(otherVolts) || !Number.isFinite(amps)
      || volts <= otherVolts || otherVolts < 0 || amps <= 0) {
    return missing("Confirm compatible voltage-drop polarity and a positive path current. The reported values do not establish a positive residual resistance.");
  }
  const value = (volts - otherVolts) / amps;
  if (!Number.isFinite(value) || value <= 0) return missing("Confirm the measurement units and magnitudes.");
  const title = `${wanted}: ${Number(value.toPrecision(9))} ohm`;
  return {
    title, detail: `Subtract the ${other} drop from the applied voltage, then divide by the same series-path current. ${title} at the reported operating point.`,
    status: "VALIDATED" as const,
    calculations: [{ op: "series_residual_resistance", args: [supply.id, knownDrop.id, pathCurrent.id],
      value, unit: "ohm", formula: "(V_applied − V_other) / I_series", assumption: "Exactly two passive series elements observed at one operating point." }],
    request: { target: "resistance", classification: "UNIQUELY_SOLVABLE", branch: wanted,
      appliedVoltage: supply.id, otherBranchDrop: knownDrop.id, pathCurrent: pathCurrent.id },
  };
}

export function networkRequest(p: PhysicsProblem) {
  const seriesResidual = inferredSeriesResistance(p);
  if (seriesResidual) return seriesResidual;
  const compound = pairedGoal.test(p.ask.trim());
  const target = compound ? "voltage" : p.target;
  const requestedEndpoints = target === "voltage" ? requestedVoltageEndpoints(p.ask) : undefined;
  const resistors = p.active.filter((q) => q.dimension === "resistance");
  const text = p.turns.join(" ");
  const aggregate = target === "resistance" &&
    /\b(?:equivalent|combined|effective|net|total|input|end.to.end|outside terminals)\b/i.test(p.ask);
  const namedTopology = resistors.some(q => /\bR\d+\b/.test(q.sentence) && endpoints(q.sentence));
  const describedNetwork = /\b(?:network|resistors?|branches|equivalent resistance|resistive|resistance across)\b/i.test(text);
  const topologyEvidence = namedTopology || /\b(?:network|resistors?|branch(?:es)?|resistive|resistance across|circuits?|elements?|loop|terminals?|wiring|heaters?|filaments?|jumper)\b/i.test(text);
  if (!topologyEvidence || !["resistance", "power", "current", "voltage"].includes(target ?? "")) return;
  if (!aggregate && (!resistors.length ||
    (!namedTopology && !describedNetwork) ||
    !requestedEndpoints && !/\b(?:equivalent|network|total|terminals?|nodes?|branches|branch|posts|supply|input resistance|end.to.end|across|between|R\d+)\b/i.test(p.ask))) return;
  // A question about one resistor carrying its own measured current is
  // a branch calculation. Its external node names are immaterial to V = IR.
  const branchCurrent = p.active.find(q => q.dimension === "current");
  if (target === "voltage" && resistors.length === 1 && branchCurrent &&
      branchCurrent.sentence === resistors[0].sentence &&
      /\bresistor (?:carries|conducts|draws)\b/i.test(branchCurrent.sentence) &&
      !/\b(?:branches|network|total|series|parallel|other|another|supply)\b/i.test(text)) return;
  const missing = (reason: string) => ({
    title: "The circuit result is underdetermined",
    detail: reason,
    status: "MISSING_EVIDENCE" as const,
    calculations: [],
    request: {
      target,
      ...(requestedEndpoints && { voltageEndpoints: requestedEndpoints }),
      ...(compound && { objectiveKind: "BOUND_CIRCUIT_PAIR" }),
      classification: "UNDERDETERMINED",
      unresolvedDependency: {kind: "NETWORK_PREREQUISITE", detail: reason},
      observationIds: resistors.map((q) => q.id),
    },
  });
  if (!resistors.length)
    return missing("Identify the two measurement terminals, each branch connection and its resistance.");
  if (
    /\b(?:unknown|unconfirmed|unknown whether|not know|unclear)\b[^.!?]{0,50}\b(?:jumper|bridge|connections?|wiring|topology)\b|\b(?:jumper|switch|connection|branch)\b[^.!?]{0,48}\b(?:may|might|unknown|uncertain)\b/i.test(text) ||
    /\b(?:wiring|connection|topology|endpoints?) (?:is |are )?(?:missing|unknown|uncertain)|\b(?:might|may|could) be (?:in series|in parallel|connected)\b/i.test(
      text,
    )
  )
    return missing(
      "Confirm the physical connections and the measurement terminals before reducing this network.",
    );
  if (resistors.some(q => ["UNKNOWN", "RATING", "OPERATING_LIMIT", "DESIGN_LIMIT"].includes(q.role)))
    return missing("Confirm the branch resistances that apply at this operating condition; a limit or unobserved reading is insufficient.");
  if (
    p.groups.some(
      (g) => g.dimension === "resistance" && g.interval.low !== g.interval.high,
    )
  )
    return missing(
      "The branch values are bounded. A single exact network result requires point values or a qualified network bound.",
    );
  const graph: Resistor[] = [];
  let previousEnd: string | undefined;
  for (const q of resistors) {
    const local = p.turns[q.turn];
    const previous = resistors
      .filter((r) => r.turn === q.turn && r.end <= q.start)
      .at(-1);
    const next = resistors.find((r) => r.turn === q.turn && r.start >= q.end);
    const left =
      local
        .slice(previous?.end ?? 0, q.start)
        .split(/[;!?,\n]|\.(?!\d)|\band\s+(?=(?:a |an |R\d))/)
        .at(-1) ?? "";
    const right = local
      .slice(q.end, next?.start)
      .split(/[;!?,\n]|\.(?!\d)|\band\s+(?=(?:a |an |R\d))/)[0];
    let e: ReadonlyArray<string> | null = endpoints(left) ?? endpoints(right);
    const start = left.match(
      new RegExp("\\bfrom\\s+" + label + "\\s+(?:through|via)\\b"),
    );
    const finish = right.match(new RegExp("^\\s*to\\s+" + label + "\\b"));
    if (
      !e &&
      finish &&
      (start || (previousEnd && /\bthen (?:through|via)\b/i.test(left)))
    )
      e = ["", start?.[1] ?? previousEnd!, finish[1]];
    previousEnd = e?.[2];
    if (e)
      graph.push({
        id: left.match(/\b(R\d+)\b/)?.[1] ?? q.id,
        from: e[1],
        to: e[2],
        ohms: q.normalized.value,
        source: q.id,
      });
  }
  const terminals = endpoints(p.ask);
  let positive = terminals?.[1],
    reference = terminals?.[2];
  const comparingModels = target === "voltage" && /\b(?:distinguish|differentiate|discriminate)\b/i.test(p.ask);
  // Only bind a measured range with explicit polarity and matching supply.
  const observedRanges = comparingModels ? p.groups.filter(group =>
    group.dimension === "voltage" && group.interval.low < group.interval.high &&
    group.points.every(point => point.role === "REPORTED" &&
      /^At the same supply, measured voltage between [A-Z0-9_]+ and [A-Z0-9_]+ is between [-+.\d]+ and [-+.\d]+ V\.?$/i.test(point.sentence.trim()))) : [];
  const observedIds = new Set(observedRanges.flatMap(group => group.points.map(point => point.id)));
  const source = p.active.filter(
    (q) => q.dimension === "voltage" && !observedIds.has(q.id) && !["UNKNOWN", "RATING"].includes(q.role),
  );
  const sourceNodes =
    source.length === 1 ? endpoints(source[0].sentence) : undefined;
  // A partial named edge can also be the shared pair for all explicitly
  // quantified branches. Require the universal connection statement itself.
  const layoutEvidence = resistorConnections(text);
  if (aggregate && graph.length < resistors.length && layoutEvidence?.basis === "COMMON_FEED_AND_RETURN"
      && graph.every(edge => edge.from === graph[0].from && edge.to === graph[0].to))
    graph.length = 0;
  const explicitGraph = graph.length > 0;
  if (graph.length === 0) {
    const commonTerminals =
      /\b(?:same|common) (?:pair of |two )?(?:binding )?(?:posts|terminals|nodes)\b/i.test(
        text,
      ) &&
      /\b(?:branches|one branch)\b/i.test(text) &&
      !/\b(?:unknown|might|series|additional|unconfirmed)\b/i.test(text);
    const layout =
      layoutEvidence?.layout ??
      (commonTerminals ? "parallel" : undefined);
    const multiple = text.match(
      /\b(two|three|four|[2-8])\s+(?:identical|equal)\s+resistors?\b/i,
    );
    // In “three 8 ohm resistors”, the count modifies the components
    // and the measured quantity supplies the resistance of each one.
    const first = resistors[0];
    const turn = p.turns[first.turn];
    const countedValue = /^\s+resistors\b/i.test(turn.slice(first.end))
      ? /\b(two|three|four|[2-8])\s+$/i.exec(turn.slice(0, first.start))
      : null;
    const multiplicity = countedValue ?? multiple;
    const count = multiplicity
      ? (({ two: 2, three: 3, four: 4 } as Record<string, number>)[
          multiplicity[1].toLowerCase()
        ] ?? Number(multiplicity[1]))
      : 0;
    const parts =
      resistors.length === 1 && count
        ? Array.from({ length: count }, () => resistors[0])
        : resistors;
    if (
      !layout ||
      parts.length < 2 ||
      /\b(?:bridge|mixed|then in|in series with|in parallel with)\b/i.test(text)
    )
      return missing(
        "Identify both nodes of each resistor and the two external terminals. Individual resistance values alone cannot establish their connections.",
      );
    positive = "input";
    reference = "return";
    parts.forEach((q, i) =>
      graph.push({
        id: "R" + (i + 1),
        from: layout === "parallel" || !i ? positive! : "j" + i,
        to:
          layout === "parallel" || i === parts.length - 1
            ? reference!
            : "j" + (i + 1),
        ohms: q.normalized.value,
        source: q.id,
      }),
    );
  } else if (graph.length !== resistors.length)
    return missing(
      "The description supplies only some branch endpoints. Identify both endpoints of each remaining resistor.",
    );
  const driven = target !== "resistance";
  if (driven && explicitGraph) {
    if (!sourceNodes)
      return missing(
        "Identify the positive and reference nodes of the applied DC voltage.",
      );
    positive = sourceNodes[1];
    reference = sourceNodes[2];
  } else if (!positive || !reference) {
    positive = sourceNodes?.[1];
    reference = sourceNodes?.[2];
  }
  if (!positive || !reference)
    return missing(
      "Specify the two measurement terminals or the source and reference nodes.",
    );
  if (
    driven &&
    (!source.length ||
      source.length !== 1 ||
      (sourceNodes &&
        (positive !== sourceNodes[1] || reference !== sourceNodes[2])))
  )
    return missing(
      "Specify the applied DC voltage and polarity at the network boundary. A one-volt test excitation determines only equivalent resistance.",
    );
  if (driven && namedTopology && !describedNetwork &&
      (!["MEASUREMENT", "REPORTED"].includes(source[0].role) ||
        !/\b(?:source|supply|battery)\b/i.test(source[0].sentence))) {
    return missing("Identify the applied source voltage, rather than a rating, limit or another node measurement.");
  }
  if (comparingModels) {
    const alternatives = namedBranchAlternatives(p.ask);
    if (!explicitGraph || !alternatives) return missing("Identify the reference, branch labels and the resistance change in each proposed model.");
    const comparison = compareBranchAlternatives({branches:graph, positive, reference, volts:source[0].normalized.value}, alternatives);
    if (!comparison) return missing("Verify the proposed changes refer to branches in the supplied passive DC circuit.");
    const best = comparison.candidates[0];
    if (!best) return missing("The proposed changes give indistinguishable node voltages. An independent branch observation is needed.");

    const observed = observedRanges[0];
    let assessment = "";
    const evaluated: {node:string; interval:Bounds; observationIds:string[]; fits:boolean[]; unchangedFits:boolean}[] = [];
    for (const group of observedRanges) {
      const pins = endpoints(group.points[0].sentence);
      const prediction = comparison.nodePredictions.find(node => node.node === pins?.[1]);
      if (!pins || pins[2] !== reference || !prediction)
        return missing("Identify the observed internal node and use the same reference and supply as the proposed models.");
      evaluated.push({node:prediction.node, interval:group.interval, observationIds:group.points.map(q => q.id),
        fits:prediction.volts.map(voltage => contains(group.interval, voltage)),
        unchangedFits:contains(group.interval, prediction.expectedVolts)});
    }
    if (evaluated.length) {
      const consistent = alternatives.filter((_, i) => evaluated.every(row => row.fits[i]));
      const names = consistent.map(a => a.branch + " at " + a.factor + " times baseline");
      const ranges = evaluated.length === 1 ? "range" : "ranges";
      assessment = names.length ? ` The reported ${ranges} ${evaluated.length === 1 ? "is" : "are"} consistent with ${names.join(" and ")}.` :
        " Neither proposed change predicts a voltage within every reported range. Recheck the model assumptions and measurement conditions.";
      assessment += evaluated.every(row => row.unchangedFits) ? " Unchanged operation also fits." : " The unchanged network falls outside at least one reported range.";
    }
    // After a measurement, rank unobserved nodes only by alternatives that still
    // agree with every reading, including the unchanged network. Prioritize the
    // largest minimum voltage difference, so the closest pair stays distinguishable.
    const remaining = [0, 1, 2].filter(i => evaluated.every(row => i === 2 ? row.unchangedFits : row.fits[i]));
    const remainingPairs = remaining.flatMap((left, index) => remaining.slice(index + 1).map(right => [left,right]));
    let nextNode;
    if (evaluated.length && remainingPairs.length) {
      const possible = comparison.nodePredictions.filter(candidate => !evaluated.some(row => row.node === candidate.node))
        .map(candidate => {
          const values = [...candidate.volts,candidate.expectedVolts];
          return {candidate, separation:Math.min(...remainingPairs.map(([a,b]) => Math.abs(values[a] - values[b])))};
        }).sort((a,b) => b.separation - a.separation || a.candidate.node.localeCompare(b.candidate.node));
      if (possible[0]?.separation > 64 * Number.EPSILON * Math.abs(source[0].normalized.value)) nextNode = possible[0].candidate;
    }
    const selected = nextNode ?? best;
    const prediction = alternatives.map((a,i) => `${a.branch} at ${a.factor} times its baseline predicts ${Number(selected.volts[i].toPrecision(6))} V`).join(". ");
    return {title:`Compare node ${selected.node} relative to ${reference}`,
      detail:`The unchanged network predicts ${Number(selected.expectedVolts.toPrecision(6))} V at this node. ${prediction}.${assessment} Compare an existing measurement at the same supply and reference, accounting for measurement uncertainty. These are conditional model predictions; neither branch has been identified as faulty.`,
      status:"VALIDATED" as const, request:{target:"voltage",classification:"CONDITIONAL_MODEL_COMPARISON",comparison,evaluated,remainingModels:remaining.map(i => i === 2 ? "unchanged" : alternatives[i].branch),nextNode:nextNode?.node,observedRange:evaluated.length === 1 ? observed?.interval : undefined},
      calculations:[{op:"dc_hypothesis_comparison",args:[...resistors.map(q=>q.id),source[0].id,...observedIds],unit:"V",text:prediction}]};
  }
  const solved = solveDCNetwork({
    branches: graph,
    positive,
    reference,
    volts: driven ? source[0].normalized.value : undefined,
  });
  if (!solved.ok) return missing(solved.reason);
  const askedBranches = new Set(p.ask.match(/\bR\d+\b/g) ?? []);
  if (askedBranches.size > 1) return missing("Identify one requested branch or an explicit total.");
  const [branchId] = askedBranches;
  const branch = solved.driven?.branches.find((b) => b.id === branchId);
  if (branchId && !branch)
    return missing("Identify the requested branch by its labeled endpoints.");
  const node = p.ask.match(/\bnode\s+([A-Z][A-Z0-9_]{0,7})\b/)?.[1];
  const voltageBranch = target === "voltage" && explicitGraph && branch
    && /\b(?:voltage(?: drop)?|potential difference) across (?:the )?R\d+\b/i.test(p.ask)
    ? graph.find(edge => edge.id === branch.id) : undefined;
  if (voltageBranch && terminals && !(
    terminals[1] === voltageBranch.from && terminals[2] === voltageBranch.to ||
    terminals[2] === voltageBranch.from && terminals[1] === voltageBranch.to))
    return missing("The requested measurement terminals do not match the named branch.");
  if ((voltageBranch || requestedEndpoints) && !["MEASUREMENT", "REPORTED"].includes(source[0].role))
    return missing("Supply the applied DC voltage under the reported condition, rather than a rating or limit.");
  if (target === "voltage" && node && !voltageBranch && !requestedEndpoints &&
      /\b(?:relative to|with respect to|referenced to|versus)\b/i.test(p.ask)) {
    return missing("Identify the target and reference nodes explicitly.");
  }
  if (requestedEndpoints && (!explicitGraph || requestedEndpoints.first === requestedEndpoints.second ||
    ![requestedEndpoints.first, requestedEndpoints.second].every(endpoint => Object.hasOwn(solved.driven!.nodes, endpoint)))) {
    return missing("Identify two distinct measurement nodes on the verified driven circuit.");
  }
  if (
    driven &&
    target === "voltage" &&
    !voltageBranch && !requestedEndpoints && (!node || !Object.hasOwn(solved.driven!.nodes, node))
  )
    return missing(
      "Identify the node whose voltage is requested relative to the reference node.",
    );
  if (driven && !branch && /\bbranch\b/i.test(p.ask))
    return missing("Identify the requested branch.");
  const unit =
    target === "resistance"
      ? "ohm"
      : target === "current"
        ? "A"
        : target === "power"
          ? "W"
          : "V";
  const endpointDelta = requestedEndpoints
    ? solved.driven!.nodes[requestedEndpoints.first] - solved.driven!.nodes[requestedEndpoints.second] : undefined;
  const value =
    target === "resistance"
      ? solved.ohms
      : target === "current"
        ? (branch?.amps ?? solved.driven!.supplyAmps)
        : target === "power"
          ? (branch?.watts ?? solved.driven!.watts)
          : voltageBranch
            ? terminals
              ? solved.driven!.nodes[terminals[1]] - solved.driven!.nodes[terminals[2]]
              : Math.abs(solved.driven!.nodes[voltageBranch.from] - solved.driven!.nodes[voltageBranch.to])
            : endpointDelta !== undefined
              ? requestedEndpoints?.mode === "magnitude" ? Math.abs(endpointDelta) : endpointDelta
              : solved.driven!.nodes[node!];
  if (compound && !voltageBranch) return missing("Identify the named resistor and source terminals on the same DC graph.");
  const displayUnit = compound ? unit : p.targetUnit ?? unit;
  const displayed = convertPhysicalUnit(value, unit, displayUnit);
  const title = `${target === "resistance" ? "Equivalent resistance" : (branchId ?? (requestedEndpoints ? requestedEndpoints.first + "–" + requestedEndpoints.second : node ?? "Network input"))}: ${Number(displayed.toPrecision(9))} ${displayUnit}`;
  const nodes = new Set(graph.flatMap((e) => [e.from, e.to]));
  const endDegree = (node: string) =>
    graph.filter((e) => e.from === node || e.to === node).length;
  const parallel = nodes.size === 2;
  const chain =
    graph.length === nodes.size - 1 &&
    [...nodes].every(
      (n) => endDegree(n) === (n === positive || n === reference ? 1 : 2),
    );
  const evidence = parallel
    ? "All branches share the same two nodes, so their conductances add."
    : chain
      ? "The single unbranched path carries the same current through each resistor, so their resistances add."
      : "Currents through the connected branches balance at each internal node.";
  const branchAmps = solved.driven?.branches.map(b => b.amps);
  const equalBranchCurrent = parallel && target === "current" && branchAmps?.length
    && branchAmps.every(amps => amps === branchAmps[0])
    ? ` Each of the ${graph.length} branches carries ${Number(branchAmps[0].toPrecision(9))} A.`
    : "";
  const supplyCurrent = compound ? solved.driven?.supplyAmps : undefined;
  const supplyTitle = supplyCurrent === undefined ? undefined : `Source current: ${Number(supplyCurrent.toPrecision(9))} A`;
  const branchPolarity = voltageBranch
    ? terminals ? ` The requested polarity is ${terminals[1]} relative to ${terminals[2]}.`
      : " The voltage is the drop magnitude across the named resistor."
    : requestedEndpoints
      ? requestedEndpoints.mode === "signed" ? ` The requested polarity is ${requestedEndpoints.first} relative to ${requestedEndpoints.second}.`
        : " This is the magnitude of the potential difference between the requested terminals."
      : "";
  const detail = `${evidence}${equalBranchCurrent} Between ${positive} and ${reference}, solving the branch conductance equations gives ${title}. Node currents and power balance agree within the numerical tolerance. This assumes ideal linear DC resistors.${branchPolarity}`;
  return {
    title: supplyTitle ? `${supplyTitle} · ${title}` : title,
    detail: supplyTitle ? `${detail} ${supplyTitle}.` : detail,
    status: "VALIDATED" as const,
    request: {
      target,
      ...(requestedEndpoints && { voltageEndpoints: requestedEndpoints }),
      ...(compound && { objectiveKind: "BOUND_CIRCUIT_PAIR", networkObjectives: [
        { kind: "SOURCE_CURRENT", positive, reference },
        { kind: "BRANCH_VOLTAGE_MAGNITUDE", branch: voltageBranch?.id },
      ] }),
      classification: "UNIQUELY_SOLVABLE",
      graph,
      positive,
      reference,
      residual: solved.relativeResidual,
      sourceRevision: "OpenStax College Physics 2e §21.3",
    },
    calculations: [
      ...(supplyCurrent === undefined ? [] : [{
        op: "supply_current", args: [...resistors.map(q => q.id), source[0].id],
        value: supplyCurrent, unit: "A", text: supplyTitle,
        formula: "G v = i", assumption: "Linear passive DC network.",
      }]),
      {
        op: compound ? "branch_voltage" : "dc_nodal",
        args: [
          ...resistors.map((q) => q.id),
          ...(driven ? [source[0].id] : []),
        ],
        value: displayed,
        unit: displayUnit,
        text: title,
        formula: "G v = i",
        assumption: "Linear passive DC network.",
      },
    ],
  };
}
