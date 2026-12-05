import { createHash } from "node:crypto";
import { z } from "zod";
import { aseSourcingPlan } from "./ase-sourcing-plan";

// Register each permitted adaptation after inspecting the publisher's chapter, edition,
// attribution, exceptions and individual claims. A license supplied by an input is insufficient.
const registeredAdaptations: Record<string, string> = {
  "chapter-model-process-control-feedback/2026-08-07-adaptation-1": "17f998e10ccb59347252c73e61aa0bd53fa7cecdf121f9ceb186a2b0043a0e99",
  "chapter-bc-basic-motor-control-meters/1.00-adaptation-1": "e6e0100dfb7f511add068f039b2663700d27057e7a077c5aabafed3f2403da17",
};

const label = z.string().trim().min(1).max(500);
const slug = z.string().regex(/^[a-z0-9-]{1,90}$/);
const chapterSchema = z.strictObject({
  sourceCode: slug.regex(/^chapter-/), revision: label, supersedes: label.nullable(), edition: label,
  chapter: label, url: z.url(), attribution: label, license: z.literal("CC BY 4.0"),
  licenseUrl: z.literal("https://creativecommons.org/licenses/by/4.0/"), exclusions: label, principle: slug,
  claims: z.array(z.strictObject({
    key: slug, locator: label, statement: label, condition: label, limitation: label,
    taskIds: z.array(label).min(1).max(32),
  })).min(1).max(24),
});

export function prepareEducationalChapter(input: unknown) {
  const chapter = chapterSchema.parse(input);
  const digest = createHash("sha256").update(JSON.stringify(chapter)).digest("hex");
  if (registeredAdaptations[`${chapter.sourceCode}/${chapter.revision}`] !== digest) {
    throw new Error("Unregistered chapter adaptation or changed content.");
  }
  const plan = aseSourcingPlan();
  const byId = new Map(plan.tasks.map(task => [task.id, task]));
  const claimsByTask = new Map<string, string[]>();
  const keys = new Set<string>();
  for (const claim of chapter.claims) {
    if (keys.has(claim.key) || new Set(claim.taskIds).size !== claim.taskIds.length) throw new Error("Duplicate claim or link.");
    keys.add(claim.key);
    for (const id of claim.taskIds) {
      if (!byId.get(id)?.principles.includes(chapter.principle)) throw new Error(`Invalid chapter mapping for ${id}.`);
      claimsByTask.set(id, [...(claimsByTask.get(id) ?? []), claim.key]);
    }
  }
  const tasks = plan.tasks.filter(task => claimsByTask.has(task.id)).map(task => ({
    id: task.id, decision: task.decision, existingCandidate: task.candidateId, claims: claimsByTask.get(task.id)!,
  }));
  const primaryGaps = plan.tasks.filter(task => task.principles[0] === chapter.principle && !task.candidateId);
  const coverage = {
    tasks, primaryGapsWithChapterSupport: primaryGaps.filter(task => claimsByTask.has(task.id)).map(task => task.id),
    primaryGapsWithoutChapterSupport: primaryGaps.filter(task => !claimsByTask.has(task.id)).map(task => task.id),
  };
  return { chapter, digest, coverage };
}
