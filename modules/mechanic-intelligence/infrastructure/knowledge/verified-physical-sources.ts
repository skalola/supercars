import { unit } from "mathjs";
import { compileRelationship, type RelationshipRecord } from "../../domain/physics/declarative-relationship";

export const physicalSourcePolicy = "policy:verified-physical-sources-v1";

const nasa = {
  name: "NASA Glenn Research Center",
  license: "US-GOV-PUBLIC-DOMAIN",
  rightsReference: "https://sti.nasa.gov/disclaimers/",
  grants: ["STORE", "INTERNAL_KNOWLEDGE_REVIEW", "COMPUTE", "CONSUMER_DISPLAY", "B2B_API", "PROVIDER_CONTEXT"] as const,
};

type PhysicalSource = typeof nasa & {
  code: string;
  url: string;
  snapshot: string;
  evidence: RegExp;
  record: RelationshipRecord;
  output: string;
  statement: string;
  witness: { value: number; from: string; to: string; expected: number };
};

// The adapters attest to publisher-authored equations and assumptions. Published
// records contain original explanations and structured facts, without page media.
export const physicalSources: readonly PhysicalSource[] = [
  {
    ...nasa,
    code: "nasa-glenn-conservation-of-mass",
    url: "https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/conservation-of-mass/",
    snapshot: "067dbdc013db581e474aaedda0b9b317c6b1786f99cb51cff409f6874e5687ef",
    evidence: /passes through an area A at velocity V[^:]+:\s*\(\s*Vol=AVt\s*\)/,
    record: {
      format: 1,
      id: "section-volume-flow",
      terms: [
        { dimension: "flow", exponent: 1 },
        { dimension: "area", exponent: -1 },
        { dimension: "speed", exponent: -1 },
      ],
      applicable: ["uniform normal speed", "uniform normal velocity"],
      excluded: ["peak", "centerline", "point velocity", "nonuniform", "different cross section", "different section"],
      positive: ["area"],
      assumption: "Use the normal fluid speed and open area at the same cross-section, with uniform speed across the section. A point or peak reading alone cannot establish uniform flow.",
    },
    output: "flow",
    statement: "Volumetric flow through a section equals its open area multiplied by the mean normal speed across that section.",
    witness: { value: 6, from: "cm^2 m/s", to: "L/s", expected: 0.6 },
  },
  {
    ...nasa,
    code: "nasa-glenn-linear-work",
    url: "https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/work/",
    snapshot: "d03ac6b4501b22abdd2ce3613dc05573f0fe33af8338acec1a33d36aaf686b17",
    evidence: /W = F \* s.{1,900}force is a constant value aligned with the displacement/,
    record: {
      format: 1,
      id: "constant-aligned-force-work",
      terms: [
        { dimension: "energy", exponent: 1 },
        { dimension: "force", exponent: -1 },
        { dimension: "length", exponent: -1 },
      ],
      applicable: ["constant aligned force", "constant force along the displacement"],
      excluded: ["perpendicular", "opposing", "angled", "variable force", "changes direction", "opposite direction"],
      positive: ["length"],
      assumption: "Use a constant force along the direction of travel and the displacement over which that same force acts.",
    },
    output: "energy",
    statement: "A constant force acting along the direction of displacement transfers work equal to force times displacement.",
    witness: { value: 600, from: "N cm", to: "J", expected: 6 },
  },
];

export function verifyPhysicalSource(source: PhysicalSource, bytes: Buffer) {
  if (!bytes.length || bytes.length > 512_000) throw Error("Source exceeds the bounded import size");
  const text = bytes.toString("utf8")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\\(?:LARGE|mathit)/g, "")
    .replace(/[\\{}]/g, "")
    .replace(/\s+/g, " ");
  if (!source.evidence.test(text)) throw Error("Publisher evidence does not match the equation and its context");
  const witness = source.witness;
  if (Math.abs(unit(witness.value, witness.from).toNumber(witness.to) - witness.expected) > 1e-10)
    throw Error("Independent unit conversion failed");
  if (!compileRelationship(source.record, {
    edition: source.code,
    version: 1,
    source: { id: source.code, revision: source.snapshot, href: source.url },
  })) throw Error("Relationship failed dimensional verification");
  return source.record;
}
