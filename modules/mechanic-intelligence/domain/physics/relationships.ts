import { toolCatalog } from "../engineering-tools";

// Internally authored equation identities. Exponents describe product = constant
// and support solving for any single missing variable without evaluating user text.
type Definition = {
  id: string;
  tool: string;
  variables: Record<string, number>;
  factor?: number;
  premise: RegExp;
  excludes?: RegExp;
  positive?: readonly string[];
  missingPremise?: { target: string; context: RegExp; operand: string; operandRequest: string; requirement: string };
  chapter: string;
};
const definitions: Definition[] = [
  {
    id: "ohmic-branch",
    tool: "voltage",
    variables: { voltage: 1, current: -1, resistance: -1 },
    premise:
      /\b(?:ohmic|resistor|resistive|resistance of the (?:load|element)|(?:path|branch|circuit) (?:carries|conducts) [\d.]+\s*(?:a|amps?|amperes?) and its loaded (?:connection|contact|connector|joint) (?:has|measures|reads) (?:an? )?[\d.]+\s*(?:milli)?ohms?)\b/i,
    positive: ["resistance"],
    chapter: "20-2-ohms-law-resistance-and-simple-circuits",
  },
  {
    id: "dc-power",
    tool: "power",
    variables: { power: 1, voltage: -1, current: -1 },
    premise:
      /\b(?:DC|battery|alternator|charging|electrical|circuit|motor|heater|fan|pump|solenoid|load|lamp|resistor|coil)\b/i,
    excludes:
      /\b(?:AC|alternating current|phase angle|power factor|PWM|duty cycle)\b/i,
    chapter: "20-4-electric-power-and-energy",
  },
  {
    id: "piston-force",
    tool: "hydraulic_force",
    variables: { force: 1, pressure: -1, area: -1 },
    positive: ["area"],
    premise: /\b(?:piston|hydraulic|ram|fluid)\b/i,
    chapter: "11-3-pressure",
  },
  {
    id: "perpendicular-moment",
    tool: "torque",
    variables: { torque: 1, force: -1, length: -1 },
    positive: ["length"],
    premise: /\b(?:perpendicular|right angle|moment arm)\b/i,
    excludes: /\b(?:not|never) (?:at a |at |a )?(?:perpendicular|right angle)|\b(?:unknown|unspecified) (?:force )?direction|\b(?:direction|angle) (?:is )?(?:unknown|unspecified)\b/i,
    missingPremise: {
      target: "torque",
      operand: "force",
      operandRequest: "Obtain the applied force magnitude.",
      context: /\b(?:pivot|fulcrum|lever|moment arm)\b/i,
      requirement: "Establish the perpendicular moment arm from the pivot to the force’s line of action, or the pivot distance and the angle between the arm and the force.",
    },
    chapter: "9-2-the-second-condition-for-equilibrium",
  },
  {
    id: "constant-torque-work",
    tool: "rotational_work",
    variables: {energy:1,torque:-1,angle:-1},
    premise: /\b(?:constant|steady|uniform) (?:axial )?torque\b/i,
    excludes: /\b(?:variable|varying|fluctuating|opposing|opposes|opposite|not constant|changes direction)\b/i,
    chapter:"10-4-rotational-kinetic-energy-work-and-energy-revisited",
  },
  {
    id: "rim-velocity",
    tool: "surface_speed",
    variables: { speed: 1, rotation: -1, length: -1 },
    factor: Math.PI / 60,
    positive: ["length"],
    premise: /\bdiameter\b/i,
    excludes: /\b(?:slips?|radius|rolling circumference varies)\b/i,
    chapter: "10-1-angular-acceleration",
  },
  {
    id: "volume-flow",
    tool: "flow",
    variables: { flow: 1, volume: -1, time: 1 },
    positive: ["time"],
    premise:
      /\b(?:collect(?:ed)?|delivered|discharg(?:e|ed)|fills?|filled|flow|dispensed)\b/i,
    chapter: "12-1-flow-rate-and-its-relation-to-velocity",
  },
  {
    id: "sensible-heat",
    tool: "heat",
    variables: { energy: 1, mass: -1, heatcapacity: -1, interval: -1 },
    positive: ["mass", "heatcapacity"],
    premise: /\b(?:specific heat|heat capacity)\b/i,
    excludes: /\b(?:melting|boiling|phase change)\b/i,
    chapter: "14-2-temperature-change-and-heat-capacity",
  },
];
export const physicsEdition = "scd-physical-equations-1";
export const physicalRelationships = definitions.map((def) => {
  const tool = toolCatalog.find((t) => t.id === def.tool);
  if (!tool) throw Error("Unregistered engineering operation: " + def.tool);
  return {
    ...def,
    version: 1,
    edition: physicsEdition,
    equation: tool.equation,
    assumptions: tool.applicability,
    source: {
      id: "openstax-college-physics-2e",
      revision: "2e",
      href:
        "https://openstax.org/books/college-physics-2e/pages/" + def.chapter,
    },
    verification: "IMPLEMENTATION_AND_INDEPENDENT_NUMERICAL_TESTS" as const,
    scope: "PUBLIC_IDEAL_RELATION" as const,
  };
});

// Release authority is separate from model proposals and from vehicle procedures.
// This manifest can remove permission to execute a compiled relation; it cannot
// grant an unlisted equation, a private source, or a manufacturer-specific fact.
export const computationalGrants = physicalRelationships.map((r) => ({
  relation: r.id,
  version: r.version,
  edition: r.edition,
  source: r.source.id,
  revision: r.source.revision,
  state: "PUBLISHED" as "PUBLISHED" | "WITHDRAWN",
  uses: ["COMPUTE", "EXPLAIN"] as readonly string[],
}));
export type PhysicalRelationship = (typeof physicalRelationships)[number] & { verifiedStrategies?: import("./strategy-memory").EngineeringStrategy[] };

export function authorizedRelationships(
  grants: readonly (typeof computationalGrants)[number][] = computationalGrants,
) {
  return physicalRelationships.filter((r) => {
    const matches = grants.filter(
      (g) =>
        g.relation === r.id &&
        g.version === r.version &&
        g.edition === r.edition &&
        g.source === r.source.id &&
        g.revision === r.source.revision,
    );
    return (
      matches.length === 1 &&
      matches[0].state === "PUBLISHED" &&
      ["COMPUTE", "EXPLAIN"].every((use) => matches[0].uses.includes(use))
    );
  });
}

export function rearrangedRelation(
  relation: (typeof physicalRelationships)[number],
  target: string,
) {
  if (!(target in relation.variables)) return;
  const numerator: string[] = [],
    denominator: string[] = [];
  if (relation.factor !== undefined && relation.factor !== 1)
    (relation.variables[target] === 1 ? numerator : denominator).push(
      String(relation.factor),
    );
  for (const [name, exponent] of Object.entries(relation.variables)) {
    if (name !== target)
      (exponent === relation.variables[target] ? denominator : numerator).push(
        name,
      );
  }
  return (
    target +
    " = " +
    (numerator.join(" × ") || "1") +
    (denominator.length ? " / (" + denominator.join(" × ") + ")" : "")
  );
}
