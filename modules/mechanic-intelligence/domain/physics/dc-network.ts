import { create, lusolveDependencies } from "mathjs";

const { lusolve } = create(lusolveDependencies, {});
export type Connection = { id: string; from: string; to: string };
export type Resistor = Connection & { ohms: number; source: string };
export type DCNetwork = {
  branches: readonly Resistor[];
  positive: string;
  reference: string;
  volts?: number;
};

export function solveDCNetwork(network: DCNetwork) {
  const { branches, positive, reference, volts } = network;
  const reject = (reason: string) => ({ ok: false as const, reason });
  if (!positive || !reference || positive === reference)
    return reject("Identify two distinct measurement terminals.");
  if (!branches.length || branches.length > 48)
    return reject("The supported network has one to 48 passive branches.");
  if (volts !== undefined && !Number.isFinite(volts))
    return reject("Supply a finite DC boundary voltage.");
  const neighbors = new Map<string, Set<string>>();
  const ids = new Set<string>();
  for (const edge of branches) {
    if (
      !edge.id ||
      !edge.source ||
      ids.has(edge.id) ||
      !edge.from ||
      !edge.to ||
      edge.from === edge.to ||
      !Number.isFinite(edge.ohms) ||
      edge.ohms <= 0
    )
      return reject(
        "Each identified branch needs distinct endpoints and finite positive resistance.",
      );
    ids.add(edge.id);
    for (const [a, b] of [
      [edge.from, edge.to],
      [edge.to, edge.from],
    ]) {
      if (!neighbors.has(a)) neighbors.set(a, new Set());
      neighbors.get(a)!.add(b);
    }
  }
  if (
    neighbors.size > 24 ||
    !neighbors.has(positive) ||
    !neighbors.has(reference)
  )
    return reject("Check the node limit and named terminals.");
  const connected = new Set([positive]);
  for (const node of connected)
    for (const next of neighbors.get(node)!) connected.add(next);
  if (connected.size !== neighbors.size)
    return reject("The circuit has disconnected or floating nodes.");
  const unknown = [...connected].filter(
    (n) => n !== positive && n !== reference,
  );
  const index = new Map(unknown.map((n, i) => [n, i]));
  const matrix = unknown.map(() => unknown.map(() => 0)),
    rhs = unknown.map(() => 0);
  for (const { from, to, ohms } of branches) {
    const g = 1 / ohms;
    if (!Number.isFinite(g) || !g)
      return reject("The conductance exceeds the supported numerical range.");
    for (const [a, b] of [
      [from, to],
      [to, from],
    ]) {
      const i = index.get(a),
        j = index.get(b);
      if (i === undefined) continue;
      matrix[i][i] += g;
      if (j !== undefined) matrix[i][j] -= g;
      else if (b === positive) rhs[i] += g;
    }
  }
  try {
    const solution = unknown.length ? (lusolve(matrix, rhs) as number[][]) : [];
    // One volt is a test excitation for equivalent resistance only.
    const potentials = new Map([
      [positive, 1],
      [reference, 0],
      ...unknown.map((node, i): [string, number] => [node, solution[i][0]]),
    ]);
    const currents = new Map([...connected].map((n) => [n, 0]));
    const flow = branches.map((edge) => {
      const drop = potentials.get(edge.from)! - potentials.get(edge.to)!;
      const amps = drop / edge.ohms;
      currents.set(edge.from, currents.get(edge.from)! + amps);
      currents.set(edge.to, currents.get(edge.to)! - amps);
      return { id: edge.id, amps, watts: amps * drop };
    });
    const supply = currents.get(positive)!,
      dissipation = flow.reduce((sum, x) => sum + x.watts, 0);
    const residual = Math.max(
      Math.abs(supply + currents.get(reference)!),
      Math.abs(supply - dissipation),
      ...unknown.map((node) => Math.abs(currents.get(node)!)),
    );
    if (
      !(supply > 0) ||
      !Number.isFinite(1 / supply) ||
      !Number.isFinite(residual) ||
      residual > 1e-9 * supply
    )
      return reject(
        "Node-current or power conservation did not meet numerical tolerance.",
      );
    const driven =
      volts === undefined
        ? undefined
        : {
            nodes: Object.fromEntries(
              [...potentials].map(([n, v]) => [n, v * volts]),
            ),
            branches: flow.map((b) => ({
              id: b.id,
              amps: b.amps * volts,
              watts: b.watts * volts * volts,
            })),
            supplyAmps: supply * volts,
            watts: supply * volts * volts,
          };
    if (
      driven &&
      ![
        driven.supplyAmps,
        driven.watts,
        ...Object.values(driven.nodes),
        ...driven.branches.flatMap((b) => [b.amps, b.watts]),
      ].every(Number.isFinite)
    )
      return reject("The driven result exceeds the supported numerical range.");
    return {
      ok: true as const,
      ohms: 1 / supply,
      relativeResidual: residual / supply,
      driven,
    };
  } catch {
    return reject("The conductance system could not be solved uniquely.");
  }
}
