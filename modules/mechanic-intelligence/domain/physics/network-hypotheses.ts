import { solveDCNetwork, type DCNetwork } from "./dc-network";

export type BranchAlternative = { branch: string; factor: number };

// Evaluate explicitly supplied alternatives against the same passive network.
// Separation is in volts. It does not estimate failure likelihood.
export function compareBranchAlternatives(network: DCNetwork, alternatives: readonly BranchAlternative[]) {
  if (network.volts === undefined || alternatives.length !== 2) return;
  const baseline = solveDCNetwork(network);
  if (!baseline.ok || !baseline.driven) return;
  const expected = baseline.driven.nodes;
  const predictions: Record<string, number>[] = [];
  for (const alternative of alternatives) {
    if (!Number.isFinite(alternative.factor) || alternative.factor <= 0 ||
        !network.branches.some(b => b.id === alternative.branch)) return;
    const branches = network.branches.map(b => b.id === alternative.branch
      ? {...b, ohms:b.ohms * alternative.factor} : b);
    const solved = solveDCNetwork({...network, branches});
    if (!solved.ok || !solved.driven) return;
    predictions.push(solved.driven.nodes);
  }
  const tolerance = 64 * Number.EPSILON * Math.abs(network.volts);
  const nodePredictions = Object.keys(predictions[0]).filter(n => n !== network.positive && n !== network.reference)
    .map(node => {
      const volts = predictions.map(p => p[node]);
      return {node, expectedVolts:expected[node], volts, separation:Math.abs(volts[0] - volts[1])};
    });
  const candidates = nodePredictions
    .filter(c => c.separation > tolerance)
    .sort((a,b) => b.separation - a.separation || a.node.localeCompare(b.node));
  return { alternatives, candidates, nodePredictions, reference:network.reference };
}

export function namedBranchAlternatives(ask: string): BranchAlternative[] | undefined {
  if (!/\b(?:distinguish|differentiate|discriminate)\b/i.test(ask)) return;
  const m = /\b(?:distinguish|differentiate|discriminate)(?: between)? (doubled|halved) (R\d+) (?:from|and|or) (doubled|halved) (R\d+)[?.!]?\s*$/i.exec(ask);
  if (m) return [{branch:m[2].toUpperCase(),factor:m[1].toLowerCase()==="doubled"?2:0.5},
    {branch:m[4].toUpperCase(),factor:m[3].toLowerCase()==="doubled"?2:0.5}];
}
