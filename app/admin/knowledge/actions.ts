"use server";

import { recordEpisode, reviewEpisode, withdrawEpisodeConsent, expireDiagnosticEpisodes } from "@/modules/mechanic-intelligence/infrastructure/knowledge/diagnostic-experience";
import { importEnterpriseOutcomes } from "@/modules/mechanic-intelligence/infrastructure/knowledge/enterprise-outcomes";
import { assertAdmin } from "@/lib/admin/auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  recordKnowledgeReport,
  registerSource,
  revokeGraphSource,
  reviewBatch,
  reviseAssertion,
  stageAssertions,
  stageVerifiedReport,
  verifyReport,
} from "@/modules/mechanic-intelligence/infrastructure/knowledge/workflow";
import {
  extractPassage,
  importExtraction,
  registerExcerpt,
} from "@/modules/mechanic-intelligence/infrastructure/knowledge/extraction";

export async function updateStudio(form: FormData) {
  const actor = (await assertAdmin()).user.id!;
  if (process.env.MECHANIC_KNOWLEDGE_GRAPH !== "1") throw Error("Knowledge Studio disabled");
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const json = () => {
    const raw = field("payload");
    if (raw.length > 300000) throw Error("Input too large");
    return JSON.parse(raw);
  };
  let message = "Saved";
  try {
    switch (field("action")) {
      case "revoke":
        await revokeGraphSource(field("source"));
        break;
      case "register":
        await registerSource({
          code: field("code"),
          revision: field("revision"),
          name: field("name"),
          url: field("url"),
          license: field("license"),
          rightsReference: field("rightsReference"),
          organizationId: field("tenant") || null,
          approvedUses: form.getAll("use"),
        });
        break;
      case "stage": {
        const batch = z.array(z.unknown()).min(1).max(250).parse(json());
        const result = await stageAssertions(field("source"), batch, actor);
        message = `Staged ${result.count} of ${batch.length}. Duplicate records were skipped.`;
        break;
      }
      case "correct": {
        const lines = (key: string) =>
          field(key)
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean);
        await reviseAssertion(
          field("id"),
          {
            subject: field("subject"),
            object: field("object"),
            predicate: field("predicate"),
            scope: field("scope"),
            locator: field("locator"),
            affirmed: field("affirmed") === "true",
            statement: field("statement"),
            conditions: lines("conditions"),
            competencies: lines("competencies"),
            uses: lines("uses"),
          },
          actor,
        );
        break;
      }
      case "revise":
        await reviseAssertion(field("id"), json(), actor);
        break;
      case "excerpt":
        await registerExcerpt(field("source"), json());
        break;
      case "import-ai":
        message = `Staged ${(await importExtraction(field("source"), field("key"), json(), actor)).count} proposals.`;
        break;
      case "extract":
        message = `Staged ${(await extractPassage(field("source"), field("key"), actor)).count} proposals.`;
        break;
      case "episode":
        message = "Recorded diagnostic event " + await recordEpisode(field("source"), field("tenant") || null, json(), actor);
        break;
      case "review-episode":
        await reviewEpisode(field("id"), field("evidence"), actor);
        break;
      case "withdraw-episode":
        message = "Removed " + (await withdrawEpisodeConsent(field("source"), field("consent"))).count + " consent-linked events.";
        break;
      case "expire-episodes":
        message = "Removed " + (await expireDiagnosticEpisodes()).count + " expired events.";
        break;
      case "report": {
        await recordKnowledgeReport(field("source"), json(), actor, field("tenant") || null);
        break;
      }
      case "sync-outcomes": {
        const result = await importEnterpriseOutcomes(field("source"), field("after") || undefined);
        message = `Recorded ${result.count} new outcomes.${result.next ? " Continue after " + result.next : " End of batch."}`;
        break;
      }
      case "learn":
        await stageVerifiedReport(field("id"), json(), actor);
        break;
      case "verify":
        await verifyReport(field("id"), actor);
        break;
      default: {
        const action = z.enum(["APPROVE", "REJECT", "PUBLISH"]).parse(field("action"));
        const count = await reviewBatch(form.getAll("id").map(String), action, actor, field("note"));
        message = `Updated ${count} selected assertions.`;
      }
    }
  } catch (error) {
    message =
      error instanceof z.ZodError
        ? "Check the field types, allowed relationships and required values."
        : error instanceof Error && error.constructor === Error
          ? error.message.slice(0, 180)
          : "Could not save. Check the input, source rights and revision.";
  }
  revalidatePath("/admin/knowledge");
  redirect("/admin/knowledge?notice=" + encodeURIComponent(message));
}
