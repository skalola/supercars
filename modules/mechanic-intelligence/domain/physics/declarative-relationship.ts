import { z } from "zod";
import type { PhysicalRelationship } from "./relationships";

// SI base-dimension exponents in mass, length, time and electric current.
// Only multiplicative identities over named quantities enter this evaluator.
const dimensions = {
  energy: [1,2,-2,0], power: [1,2,-3,0], time: [0,0,1,0],
  voltage: [1,2,-3,-1], current: [0,0,0,1], resistance: [1,2,-3,-2],
  force: [1,1,-2,0], length: [0,1,0,0], speed: [0,1,-1,0],
  area: [0,2,0,0], pressure: [1,-1,-2,0], volume: [0,3,0,0], flow: [0,3,-1,0],
} as const;
const dimension = z.enum(Object.keys(dimensions) as [keyof typeof dimensions, ...(keyof typeof dimensions)[]]);
const phrase = z.string().regex(/^[a-z][a-z0-9 -]{1,55}$/);
export const relationshipRecord = z.strictObject({
  format: z.literal(1), id: z.string().regex(/^[a-z][a-z0-9-]{1,63}$/),
  terms: z.array(z.strictObject({ dimension, exponent: z.union([z.literal(1),z.literal(-1)]) })).min(2).max(5),
  applicable: z.array(phrase).min(1).max(8), excluded: z.array(phrase).min(1).max(8),
  positive: z.array(dimension).max(5), assumption: z.string().min(5).max(240),
});
export type RelationshipRecord = z.infer<typeof relationshipRecord>;
type Publication = { edition:string; version:number; source:{id:string; revision:string; href:string} };

export function compileRelationship(raw: unknown, publication: Publication): PhysicalRelationship | undefined {
  const parsed = relationshipRecord.safeParse(raw);
  if (!parsed.success) return;
  const record = parsed.data;
  const variables = Object.fromEntries(record.terms.map(t => [t.dimension, t.exponent]));
  if (Object.keys(variables).length !== record.terms.length || record.positive.some(d => !(d in variables))) return;
  if ([0,1,2,3].some(axis => record.terms.reduce((n,t) => n + dimensions[t.dimension][axis] * t.exponent, 0) !== 0)) return;
  const side = (exponent:number) => record.terms.filter(t => t.exponent === exponent).map(t => t.dimension).join(" × ") || "1";
  // Phrases are literal, bounded words. Exclude negated or uncertain premises.
  const contexts = (phrases:string[]) => new RegExp("\\b(?:" + phrases.join("|") + ")\\b", "i");
  return {
    id:record.id, tool:"verified_relationship", chapter:publication.source.href,
    variables, positive:record.positive, premise:contexts(record.applicable),
    excludes:contexts([...record.excluded, ...record.applicable.flatMap(value => ["not ","not at ","not necessarily ","without ","possibly ","unknown whether ","cannot assume "].map(prefix => prefix + value))]),
    equation:side(1) + " = " + side(-1), assumptions:record.assumption,
    ...publication, verification:"IMPLEMENTATION_AND_INDEPENDENT_NUMERICAL_TESTS", scope:"PUBLIC_IDEAL_RELATION",
  };
}
