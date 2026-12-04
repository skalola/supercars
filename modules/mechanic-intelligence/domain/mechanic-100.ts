import type { DiagnosticFamily } from "./mechanic-100-family";
import { mechanic100Plan, type Mechanic100FamilyId, type Mechanic100System } from "./mechanic-100-plan";
import { mechanic100Seed } from "./mechanic-100-seed";
import { mechanic100Sources } from "./mechanic-100-sources";

export const MECHANIC_100_VERSION = "2.13.0";
type Entry = { id: Mechanic100FamilyId; system: Mechanic100System } & (
  | { status: "PLANNED" }
  | { status: "SOURCE_BACKED"; technicalReview: "PENDING_INDEPENDENT_REVIEW" | "PENDING_OWNER_TEST"; family: DiagnosticFamily }
);

const seed: Partial<Record<Mechanic100FamilyId, DiagnosticFamily>> = mechanic100Seed;
const systems = Object.keys(mechanic100Plan) as Mechanic100System[];
const entries = systems.flatMap((system) => mechanic100Plan[system].map((id): Entry => {
  const family = seed[id];
  return family
    ? { id, system, status: "SOURCE_BACKED",
      technicalReview: family.reviewTrack === "OWNER_TEST" ? "PENDING_OWNER_TEST" : "PENDING_INDEPENDENT_REVIEW", family }
    : { id, system, status: "PLANNED" };
}));
const byId = new Map<string, Entry>(entries.map((entry) => [entry.id, entry]));

export function getMechanic100Family(id: string) {
  return byId.get(id);
}

export function getMechanic100FamilySources(family: DiagnosticFamily) {
  const ids = new Set([...family.hypotheses, ...family.checks, ...(family.contextObservations ?? [])].flatMap(({ sources }) => sources));
  return [...ids].map((id) => ({ id, ...mechanic100Sources[id] }));
}

export function listSourceBackedMechanicFamilies() {
  return entries.filter((entry) => entry.status === "SOURCE_BACKED");
}

export function mechanic100Coverage() {
  const sourceBacked = listSourceBackedMechanicFamilies().length;
  return {
    version: MECHANIC_100_VERSION,
    total: entries.length,
    sourceBacked,
    planned: entries.length - sourceBacked,
    bySystem: systems.map((system) => {
      const scoped = entries.filter((entry) => entry.system === system);
      const backed = scoped.filter(({ status }) => status === "SOURCE_BACKED").length;
      return { system, total: scoped.length, sourceBacked: backed, planned: scoped.length - backed };
    }),
  };
}
