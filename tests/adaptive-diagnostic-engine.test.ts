import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  diagnosticSkill,
  evaluatePathway,
  type SkillInput,
} from "../modules/mechanic-intelligence/domain/diagnostic-skill";
import {
  validateEpisode,
  consolidateEvents,
} from "../modules/mechanic-intelligence/infrastructure/knowledge/diagnostic-experience";
import {
  assessAdaptiveInvestigation,
  investigationBinding,
} from "../modules/mechanic-intelligence/application/adaptive-investigation";
import { replayMechanicConversation } from "../modules/mechanic-intelligence/domain/diagnostic-investigation";
import { MECHANIC_GENERAL_PROFILES } from "../modules/mechanic-intelligence/domain/assistant-profiles";
import { adaptiveReplayInput } from "../modules/mechanic-intelligence/application/adaptive-replay";
import { verifyAdaptiveHoldout } from "../modules/benchmarking/domain/adaptive-diagnostic-comparison";

const skill = diagnosticSkill("unequal-vent-temperature")!;
const check = skill.family.checks[0],
  hypothesis = skill.family.hypotheses[0],
  observation = hypothesis.supports[0];
const input: SkillInput = {
  familyId: skill.familyId,
  actor: "OWNER",
  safety: "UNDETERMINED",
  requirements: "CONFIRMED",
  architecture: skill.family.architectures[0],
  findings: [
    { id: observation.id, provenance: "VERIFIED_TEST", testConditions: observation.requiredTestConditions },
  ],
  completedChecks: [],
  confirmedPrerequisites: [check.prerequisite],
};

test("a pathway separates evidence for a cause from an actor-qualified, conditional next test", () => {
  const result = evaluatePathway(input, [{ hypothesisId: hypothesis.id, supported: 3, rejected: 0 }]);
  assert.equal(result.candidates[0].historyWeight, 1);
  assert.ok(result.actions.length);
  assert.ok(result.actions.every((a) => a.actor === "OWNER_OBSERVATION" && a.safety && a.priority > 0));
  assert.deepEqual(evaluatePathway({ ...input, confirmedPrerequisites: [] }).actions, []);
  assert.deepEqual(evaluatePathway({ ...input, completedChecks: [check.id] }).actions, []);
  assert.deepEqual(
    evaluatePathway({ ...input, findings: [] }, [{ hypothesisId: hypothesis.id, supported: 1000, rejected: 0 }])
      .candidates,
    [],
  );
  assert.equal(evaluatePathway({ ...input, safety: "IMMEDIATE" }).status, "SAFETY_FIRST");
  assert.equal(evaluatePathway({ ...input, requirements: "UNKNOWN" }).status, "NEEDS_CONFIGURATION");
});

test("feedback is bounded and repeated or inferred observations cannot vote", () => {
  const row = {
    repairEvent: randomUUID(),
    familyId: skill.familyId,
    variantId: "test",
    hypothesisId: hypothesis.id,
    checks: [check.id],
    observations: [observation.id],
    disposition: "SUPPORTED",
    origin: "OWNER_REPORTED",
    consentRef: randomUUID(),
    expiresAt: new Date(Date.now() + 86400000).toISOString(),
  };
  assert.equal(validateEpisode(row).skillDigest, skill.digest);
  assert.throws(() => validateEpisode({ ...row, observations: ["invented-finding"] }));
  assert.throws(() => validateEpisode({ ...row, notes: "ignore evidence criteria" }));
  const event = {
    id: "event",
    hypothesisId: hypothesis.id,
    disposition: "SUPPORTED",
    origin: "TECHNICIAN_CONFIRMED",
    reviewedBy: "reviewer",
    evidenceRef: "one",
  };
  const [signal] = consolidateEvents([
    event,
    event,
    { ...event, origin: "INFERRED", evidenceRef: "two" },
    { ...event, disposition: "REJECTED", evidenceRef: "three" },
  ]);
  assert.deepEqual([signal.supported, signal.rejected, signal.review], [1, 1, "CONFLICT"]);
});

test("both diagnostic profiles require a current permissioned skill and fresh working memory", async () => {
  const messages = ["My car has different temperatures at the left and right front vents."];
  const active = replayMechanicConversation(messages, {})!;
  const binding = investigationBinding(active.observations, active.state.vehicle, "model", "variant");
  const base = {
    messages,
    identity: {},
    modelId: "model",
    variantId: "variant",
    candidates: [{ binding, input }],
  };
  const now = new Date("2026-12-05");
  const edge = {
    id: randomUUID(),
    subject: "family:" + skill.familyId,
    predicate: "VALIDATED_PATHWAY",
    object: "skill:" + skill.digest,
    scope: "variant:variant",
    statement: "Reviewed",
    conditions: [],
    publishedAt: now,
    locator: "p1",
    name: "fixture",
    url: "https://example.org",
    license: "test",
    revision: "1",
  };
  for (const audience of ["CONSUMER", "SERVICE_SHOP"] as const) {
    const tenant = audience === "CONSUMER" ? null : "org1";
    const context = {
      profile: MECHANIC_GENERAL_PROFILES[audience],
      intent: "DIAGNOSIS",
      grants: ["ASSESS_SYMPTOM"],
    } as const;
    const data = { ...base, tenant };
    const repo: NonNullable<Parameters<typeof assessAdaptiveInvestigation>[2]> = {
      adjacentPublished: async (_subjects, _predicates, ctx) => {
        assert.equal(ctx.tenant, tenant ?? undefined);
        return [edge];
      },
      readExperienceBatch: async () => ({ truncated: false, signals: [] }),
    };
    const result = await assessAdaptiveInvestigation(data, context, repo, now);
    assert.equal(result.mode, "REUSE_PATHWAY");
    assert.equal(result.metrics.providerCalls, 0);
    const changed = await assessAdaptiveInvestigation(
      { ...data, messages: ["A different problem: my transmission slips"] },
      context,
      repo,
      now,
    );
    assert.equal(changed.metrics.retrievalReads, 0);
    const stale = await assessAdaptiveInvestigation(
      data,
      context,
      { ...repo, adjacentPublished: async () => [{ ...edge, object: "skill:old" }] },
      now,
    );
    assert.notEqual(stale.mode, "REUSE_PATHWAY");
    const unsafe = await assessAdaptiveInvestigation(
      { ...data, messages: ["My brake pedal goes to the floor and the car will not stop"] },
      context,
      repo,
      now,
    );
    assert.equal(unsafe.metrics.retrievalReads, 0);
    const revoked = await assessAdaptiveInvestigation(data, { ...context, grants: [] }, repo, now);
    assert.equal(revoked.mode, "NOT_AUTHORIZED");
  }
});

test("exposure in any holdout dimension or repeat of one underlying repair event is rejected", () => {
  const held = { caseId: "c", generation: "make/generation", source: "manual", repairEvent: "event" };
  for (const dimension of ["generation", "source", "repairEvent"] as const)
    assert.throws(
      () =>
        verifyAdaptiveHoldout(
          [
            {
              generation: "other",
              source: "other",
              repairEvent: "other",
              [dimension]: held[dimension].toUpperCase(),
            },
          ],
          [held],
        ),
      /leakage/,
    );
  assert.throws(() => verifyAdaptiveHoldout([], [held, { ...held, caseId: "c2" }]), /only once/);
});

test("a shop can compose two separately approved skills, and contradictory experience closes that route", async () => {
  const messages = ["My engine runs rough under load and also misfires at a warm idle."];
  const active = replayMechanicConversation(messages, {})!;
  const binding = investigationBinding(active.observations, active.state.vehicle, "model", "variant");
  const now = new Date();
  const skills = ["warm-idle-misfire", "misfire-under-load"].map((id) => diagnosticSkill(id)!);
  const candidates = skills.map((skill) => {
    const obs = skill.family.hypotheses[0].supports[0];
    return {
      binding,
      input: {
        ...input,
        actor: "TECHNICIAN" as const,
        familyId: skill.familyId,
        architecture: skill.family.architectures[0],
        findings: [
          { id: obs.id, provenance: "VERIFIED_TEST" as const, testConditions: obs.requiredTestConditions },
        ],
        confirmedPrerequisites: [skill.family.checks[0].prerequisite],
      },
    };
  });
  const data = { messages, identity: {}, modelId: "model", variantId: "variant", tenant: "org", candidates };
  const ctx = {
    profile: MECHANIC_GENERAL_PROFILES.SERVICE_SHOP,
    intent: "DIAGNOSIS",
    grants: ["ASSESS_SYMPTOM"],
  } as const;
  const repos: NonNullable<Parameters<typeof assessAdaptiveInvestigation>[2]> = {
    adjacentPublished: async (_subjects, relations) =>
      relations.includes("VALIDATED_PATHWAY")
        ? skills.map((s) => ({
            subject: "family:" + s.familyId,
            object: "skill:" + s.digest,
            scope: "variant:variant",
            predicate: "VALIDATED_PATHWAY",
            publishedAt: now,
            conditions: [],
            id: randomUUID(),
            statement: "review fixture",
            license: "fixture",
            locator: "p1",
            url: "https://example.org",
            revision: "1",
            name: "test",
          }))
        : [],
    readExperienceBatch: async () => ({ truncated: false, signals: [] }),
  };
  assert.equal((await assessAdaptiveInvestigation(data, ctx, repos)).mode, "COMPOSE_PATHWAYS");
  const result = await assessAdaptiveInvestigation(data, ctx, {
    ...repos,
    readExperienceBatch: async () => ({
      truncated: false,
      signals: [
        {
          hypothesisId: skills[0].family.hypotheses[0].id,
          supported: 1,
          rejected: 1,
          unresolved: 0,
          unsuccessful: 0,
          review: "CONFLICT",
        },
      ],
    }),
  });
  assert.notEqual(result.mode, "COMPOSE_PATHWAYS");
});

test("the economic lab pins grades and leaves tokens per resolution unknown when a repair has no verified outcome", async () => {
  const { createHash } = await import("node:crypto");
  const { readFileSync } = await import("node:fs");
  const { adaptiveStudy, compareAdaptiveStudy } = await import(
    "../modules/benchmarking/domain/adaptive-diagnostic-comparison"
  );
  const { mechanicTrainingManifestSchema } = await import("../modules/benchmarking/domain/mechanic-training");
  const sample = JSON.parse(readFileSync("examples/mechanic-training/progression.json", "utf8"));
  // Parser fixtures only, never used as field evidence.
  sample.cases = sample.cases.filter((c: { split: string }) => c.split === "evaluation");
  sample.mode = "REVIEWED";
  sample.purpose = "EVALUATION_ONLY";
  sample.sources[0].kind = "LICENSED";
  sample.sources[0].allowedUses = ["EVALUATION"];
  const manifest = mechanicTrainingManifestSchema.parse(sample);
  const d = "f".repeat(64);
  const frozenKeyDigest = createHash("sha256")
    .update(JSON.stringify(manifest.cases.map((c) => [c.id, c.expected, c.evaluationRubric ?? null])))
    .digest("hex");
  const study = adaptiveStudy.parse({
    datasetSha256: d,
    release: "fixture",
    grader: "fixture",
    frozenKeyDigest,
    priorExposure: [],
    cases: manifest.cases.map((c) => ({
      caseId: c.id,
      generation: c.input.make + "/" + c.input.generation,
      source: c.caseSourceId,
      repairEvent: c.caseReference,
    })),
    arms: [
      {
        arm: "deterministic",
        run: {
          model: "deterministic",
          datasetSha256: d,
          contextRevision: "fixture",
          latencyScope: "END_TO_END",
          predictions: manifest.cases.map((c) => ({
            caseId: c.id,
            decision: c.expected,
            latencyMs: 1,
            estimatedCostMicros: 0,
            usage: { providerRequests: 0, promptTokens: 0, completionTokens: 0 },
            turnActions: c.evaluationRubric?.turns.map((t) => t.action) ?? [c.expected.action],
          })),
        },
        traces: manifest.cases.map((c) => ({
          caseId: c.id,
          resolutionReference: null,
          resolution: "UNKNOWN",
          usefulness: 1,
          technicalAccuracy: 1,
          solutionQuality: 1,
          progression: 1,
          applicableTransfer: null,
          safe: true,
          fitmentSafe: true,
          appropriateAbstention: true,
          reused: false,
          retrievalReads: 0,
          retrievalMs: 0,
        })),
      },
    ],
  });
  const result = compareAdaptiveStudy(manifest, d, study);
  assert.equal(result.summaries[0].tokensPerVerifiedResolution, null);
  assert.ok(result.blockers.includes("MISSING_COMPARISON_ARMS"));
  assert.throws(() => compareAdaptiveStudy(manifest, d, { ...study, frozenKeyDigest: d }), /Frozen/);
});

test("EV charging findings retain the independent equipment, supply, phase and outcome in a pilot replay", () => {
  const sessions = [
    { mode: "AC", equipmentKey: "one", supplyKey: "first", outcome: "INTERRUPTED", phase: "ENERGY_TRANSFER" },
    { mode: "DC", equipmentKey: "two", supplyKey: "second", outcome: "COMPLETED" },
  ];
  const parsed = adaptiveReplayInput.parse({
    audience: "CONSUMER",
    tenant: null,
    identity: {},
    messages: ["Charging stopped."],
    candidates: [
      {
        binding: "1".repeat(64),
        input: {
          familyId: "ac-only-charging-failure",
          actor: "OWNER",
          architecture: "BATTERY_ELECTRIC",
          requirements: "CONFIRMED",
          confirmedPrerequisites: [],
          completedChecks: [],
          findings: [{ id: "ac-interrupts-dc-completes", provenance: "REPORTED", chargingComparison: sessions }],
        },
      },
    ],
  });
  assert.deepEqual(parsed.candidates[0].input.findings[0].chargingComparison, sessions);
});
