import { compareBranchAlternatives, namedBranchAlternatives } from "./network-hypotheses";
import { contains } from "./interval";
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
export function networkRequest(p: PhysicsProblem) {
  const resistors = p.active.filter((q) => q.dimension === "resistance");
  const text = p.turns.join(" ");
  const aggregate = p.target === "resistance" &&
    /\b(?:equivalent|combined|effective|net|total|input|end.to.end|outside terminals)\b/i.test(p.ask);
  const topologyEvidence = /\b(?:network|resistors?|branch(?:es)?|resistive|resistance across|circuits?|elements?|loop|terminals?|wiring|heaters?|filaments?|jumper)\b/i.test(text);
  if (!topologyEvidence || !["resistance", "power", "current", "voltage"].includes(p.target ?? "")) return;
  if (!aggregate && (!resistors.length || !/\b(?:network|resistors?|branches|equivalent resistance|resistive|resistance across)\b/i.test(text) ||
    !/\b(?:equivalent|network|total|terminals?|nodes?|branches|branch|posts|supply|input resistance|end.to.end|across|between)\b/i.test(p.ask))) return;
  const missing = (reason: string) => ({
    title: "The circuit result is underdetermined",
    detail: reason,
    status: "MISSING_EVIDENCE" as const,
    calculations: [],
    request: {
      target: p.target,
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
  const comparingModels = p.target === "voltage" && /\b(?:distinguish|differentiate|discriminate)\b/i.test(p.ask);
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
    const count = multiple
      ? (({ two: 2, three: 3, four: 4 } as Record<string, number>)[
          multiple[1].toLowerCase()
        ] ?? Number(multiple[1]))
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
  const driven = p.target !== "resistance";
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
  if (comparingModels) {
    const alternatives = namedBranchAlternatives(p.ask);
    if (!explicitGraph || !alternatives) return missing("Identify the reference, branch labels and the resistance change in each proposed model.");
    const comparison = compareBranchAlternatives({branches:graph, positive, reference, volts:source[0].normalized.value}, alternatives);
    if (!comparison) return missing("Verify the proposed changes refer to branches in the supplied passive DC circuit.");
    const best = comparison.candidates[0];
    if (!best) return missing("The proposed changes give indistinguishable node voltages. An independent branch observation is needed.");
    const prediction = alternatives.map((a,i) => `${a.branch} at ${a.factor} times its baseline predicts ${Number(best.volts[i].toPrecision(6))} V`).join(". ");
    const observed = observedRanges[0];
    let assessment = "";
    if (observed) {
      const pins = endpoints(observed.points[0].sentence);
      if (observedRanges.length !== 1 || pins?.[1] !== best.node || pins[2] !== reference)
        return missing("Provide one measured range at the proposed node relative to the same reference and supply.");
      const consistent = alternatives.filter((_, i) => contains(observed.interval, best.volts[i]));
      const names = consistent.map(a => a.branch + " at " + a.factor + " times baseline");
      assessment = names.length ? ` The reported range is consistent with ${names.join(" and ")}.` :
        " Neither proposed change predicts a voltage within the reported range. Recheck the model assumptions and measurement conditions.";
      assessment += contains(observed.interval, best.expectedVolts) ? " Unchanged operation also fits." : " The unchanged network falls outside that range.";
    }
    return {title:`Compare node ${best.node} relative to ${reference}`,
      detail:`The unchanged network predicts ${Number(best.expectedVolts.toPrecision(6))} V at this node. ${prediction}.${assessment} Compare an existing measurement at the same supply and reference, accounting for measurement uncertainty. These are conditional model predictions; neither branch has been identified as faulty.`,
      status:"VALIDATED" as const, request:{target:"voltage",classification:"CONDITIONAL_MODEL_COMPARISON",comparison,observedRange:observed?.interval},
      calculations:[{op:"dc_hypothesis_comparison",args:[...resistors.map(q=>q.id),source[0].id,...observedIds],unit:"V",text:prediction}]};
  }
  const solved = solveDCNetwork({
    branches: graph,
    positive,
    reference,
    volts: driven ? source[0].normalized.value : undefined,
  });
  if (!solved.ok) return missing(solved.reason);
  const branchId = p.ask.match(/\bR\d+\b/)?.[0];
  const branch = solved.driven?.branches.find((b) => b.id === branchId);
  if (branchId && !branch)
    return missing("Identify the requested branch by its labeled endpoints.");
  const node = p.ask.match(/\bnode\s+([A-Z][A-Z0-9_]{0,7})\b/)?.[1];
  if (
    driven &&
    p.target === "voltage" &&
    (!node || !Object.hasOwn(solved.driven!.nodes, node))
  )
    return missing(
      "Identify the node whose voltage is requested relative to the reference node.",
    );
  if (driven && !branch && /\bbranch\b/i.test(p.ask))
    return missing("Identify the requested branch.");
  const unit =
    p.target === "resistance"
      ? "ohm"
      : p.target === "current"
        ? "A"
        : p.target === "power"
          ? "W"
          : "V";
  const value =
    p.target === "resistance"
      ? solved.ohms
      : p.target === "current"
        ? (branch?.amps ?? solved.driven!.supplyAmps)
        : p.target === "power"
          ? (branch?.watts ?? solved.driven!.watts)
          : solved.driven!.nodes[node!];
  const displayUnit = p.targetUnit ?? unit;
  const displayed = convertPhysicalUnit(value, unit, displayUnit);
  const title = `${p.target === "resistance" ? "Equivalent resistance" : (branchId ?? node ?? "Network input")}: ${Number(displayed.toPrecision(9))} ${displayUnit}`;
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
  const detail = `${evidence} Between ${positive} and ${reference}, solving the branch conductance equations gives ${title}. Node currents and power balance agree within the numerical tolerance. This assumes ideal linear DC resistors.`;
  return {
    title,
    detail,
    status: "VALIDATED" as const,
    request: {
      target: p.target,
      classification: "UNIQUELY_SOLVABLE",
      graph,
      positive,
      reference,
      residual: solved.relativeResidual,
      sourceRevision: "OpenStax College Physics 2e §21.3",
    },
    calculations: [
      {
        op: "dc_nodal",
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
