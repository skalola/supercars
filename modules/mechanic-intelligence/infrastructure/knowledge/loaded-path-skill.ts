import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { applyCognitiveSelection } from "../../domain/cognitive-investigation";
import {
  matchedLoadedPath,
  pathPrerequisites,
  pathRoles,
  publicPathExercises,
  voltageBalance,
} from "../../domain/loaded-path-experience";
import { assertGrants, digest, normalized } from "./contracts";

export const pathPolicy = "policy:loaded-path-v1";
export const pathSkill = "check:matched-loaded-voltage-path";
const allowed = ["CONSUMER_DISPLAY", "B2B_API", "PROVIDER_CONTEXT"];
const programSchema = z.object({
  operation: z.literal("loaded_path"),
  operands: z.tuple([z.literal("battery"), z.literal("feed"), z.literal("return")]),
});
export function applyStoredPathProgram(raw: unknown, sample: Sample) {
  const program = programSchema.safeParse(raw);
  if (!program.success) return;
  const selection = [program.data.operation, ...program.data.operands.map((role) => sample.ids[role])].join(
    " ",
  );
  if (selection === sample.calculation) return selection;
}
const evidenceAuthor = "policy:workshop-relationships-v1";
const traceSchema = z.object({
  decision: z.literal("REASONED"),
  reasoningTrace: z.object({
    executionClass: z.literal("EVALUATION"),
    mode: z.enum(["BOUNDED_PROVIDER", "ASSOCIATIVE"]),
    contradiction: z.literal(false),
    retrieved: z.array(z.object({ id: z.string(), revision: z.string() })),
    quantities: z.array(z.object({ id: z.string(), unit: z.literal("V"), value: z.number() })).length(3),
    calculations: z.tuple([
      z.object({
        op: z.literal("loaded_path"),
        args: z.array(z.string()).length(3),
        value: z.number(),
        unit: z.literal("V"),
        voltageLoss: z.object({ supply: z.number(), ground: z.number() }),
      }),
    ]),
  }),
});

type Sample = NonNullable<ReturnType<typeof matchedLoadedPath>>;
function consistentResult(
  sample: Sample,
  result: {
    op: string;
    args: string[];
    value: number;
    unit: string;
    voltageLoss?: { supply: number; ground: number };
  },
) {
  const load = Number((sample.feed - sample.ground).toPrecision(9));
  const supply = Number((sample.battery - sample.feed).toPrecision(9));
  return (
    result.op === "loaded_path" &&
    result.args.join() === sample.args.join() &&
    result.value === load &&
    result.unit === "V" &&
    result.voltageLoss?.supply === supply &&
    result.voltageLoss.ground === sample.ground
  );
}

export async function consolidatePathRuns(
  org: string,
  runIds: string[],
  evidenceId: string,
  phase: "PROPOSE" | "PUBLISH",
) {
  if (runIds.length !== publicPathExercises.length || new Set(runIds).size !== runIds.length)
    throw Error("Select two distinct opted-in exercises");
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('mechanic-knowledge-publication'))`;
    const edge = await tx.mechanicAssertion.findFirstOrThrow({
      where: {
        id: evidenceId,
        author: evidenceAuthor,
        affirmed: true,
        scope: "general",
        subject: voltageBalance,
        predicate: "DEPENDS_ON",
        object: "principle:common-series-path",
        status: "PUBLISHED",
        source: { active: true, organizationId: null, code: "scd-workshop-relationships", revision: "1" },
      },
      include: { source: true },
    });
    assertGrants(edge.source, "STORE", "INTERNAL_KNOWLEDGE_REVIEW", ...allowed);
    if (!allowed.every((use) => edge.uses.includes(use))) throw Error("Insufficient evidence grants");
    const runs = await tx.enterpriseRecoveryAgentRun.findMany({
      where: {
        id: { in: runIds },
        organizationId: org,
        siteAdminRun: true,
        status: "COMPLETED",
        providerRequests: { gt: 0 },
        input: { path: ["purpose"], equals: "PUBLIC_LOADED_PATH_EXERCISE" },
      },
      select: { id: true, input: true, result: true },
    });
    const experience = runs
      .map((run) => {
        const index = z
          .object({
            exercise: z
              .number()
              .int()
              .min(0)
              .max(publicPathExercises.length - 1),
          })
          .parse(run.input).exercise;
        const sample = matchedLoadedPath([publicPathExercises[index]])!;
        const trace = traceSchema.parse(run.result).reasoningTrace;
        const readings = new Map(trace.quantities.map((q) => [q.id, q.value]));
        if (
          !trace.retrieved.some((p) => p.id === edge.id && p.revision === edge.source.revision) ||
          ![sample.battery, sample.feed, sample.ground].every((v, i) => readings.get(sample.args[i]) === v) ||
          !consistentResult(sample, trace.calculations[0])
        )
          throw Error("Run does not reproduce the source-backed method");
        const selected = trace.calculations[0];
        const program = programSchema.parse({
          operation: selected.op,
          operands: selected.args.map((id) => pathRoles.find((role) => sample.ids[role] === id)),
        });
        return { event: digest(run.id), exercise: index, program };
      })
      .sort((a, b) => a.exercise - b.exercise);
    if (new Set(experience.map((e) => e.exercise)).size !== publicPathExercises.length)
      throw Error("Require both public exercise outcomes");
    const program = experience[0].program;
    if (experience.some((example) => digest(example.program) !== digest(program)))
      throw Error("Training selections disagree");
    // Independently recompute a balanced circuit with a different load and terminal order before publishing.
    const holdout = [
      "The wiper motor is under load. Relative to the battery negative post, return reads 1 V, battery reads 12 V and feed reads 11 V. What is the voltage across the load?",
    ];
    const sample = matchedLoadedPath(holdout);
    const selection = sample && applyStoredPathProgram(program, sample);
    const regression = selection
      ? applyCognitiveSelection(
          holdout,
          { calculation: selection, method: "none", facts: [], passage: "none", contradiction: "none" },
          [],
          "SHOP",
        )
      : null;
    if (!sample || !regression?.calculations[0] || !consistentResult(sample, regression.calculations[0]))
      throw Error("Held-out path did not reproduce");
    const row = normalized({
      subject: pathSkill,
      predicate: "EXPLAINED_BY",
      object: edge.subject,
      scope: "general",
      statement:
        "Compare the supply and return losses on one energized DC load using a common battery-negative reference.",
      conditions: pathPrerequisites,
      locator: edge.locator,
      competencies: edge.competencies,
      uses: allowed,
    });
    const proof = JSON.stringify({
      version: 1,
      operation: "loaded_path",
      evidenceId,
      edition: edge.source.revision,
      program,
      experience: experience.map(({ event, exercise }) => ({ event, exercise })),
      prerequisites: row.conditions,
      regression: digest(holdout),
      repairAuthorization: false,
    });
    const hash = digest([pathPolicy, row, evidenceId]);
    const where = { sourceId_digest: { sourceId: edge.sourceId, digest: hash } };
    const conflict = await tx.mechanicAssertion.count({
      where: {
        status: { in: ["PENDING", "APPROVED", "PUBLISHED"] },
        source: { active: true, organizationId: null },
        OR: [
          { subject: edge.subject, predicate: edge.predicate, object: edge.object, affirmed: false },
          { subject: pathSkill, predicate: row.predicate, NOT: { digest: hash } },
        ],
      },
    });
    if (conflict) throw Error("Resolve conflicting evidence first");
    const candidate =
      phase === "PROPOSE"
        ? await tx.mechanicAssertion.upsert({
            where,
            create: {
              ...row,
              sourceId: edge.sourceId,
              author: pathPolicy,
              digest: hash,
              status: "PENDING",
              reviewNote: proof,
            },
            update: {},
          })
        : await tx.mechanicAssertion.findUniqueOrThrow({ where });
    if (
      candidate.author !== pathPolicy ||
      candidate.reviewNote !== proof ||
      !["PENDING", "PUBLISHED"].includes(candidate.status)
    )
      throw Error("Procedure withdrawn or proposal evidence differs");
    if (phase === "PROPOSE" || candidate.status === "PUBLISHED") return candidate;
    return tx.mechanicAssertion.update({
      where: { id: candidate.id },
      data: { status: "PUBLISHED", publishedAt: new Date(), reviewedAt: new Date() },
    });
  });
}

export async function withdrawPathSkill(id: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('mechanic-knowledge-publication'))`;
    const row = await tx.mechanicAssertion.findFirstOrThrow({
      where: {
        id,
        author: pathPolicy,
        subject: pathSkill,
        status: { in: ["PENDING", "PUBLISHED", "REJECTED"] },
      },
    });
    if (row.status === "REJECTED") return row;
    return tx.mechanicAssertion.update({ where: { id }, data: { status: "REJECTED" } });
  });
}
