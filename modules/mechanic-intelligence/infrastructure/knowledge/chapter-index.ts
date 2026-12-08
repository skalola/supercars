import { prisma } from "@/lib/prisma";
import { prepareEducationalChapter } from "@/modules/benchmarking/domain/educational-chapter";
import { storeEducationalChapter } from "../educational-chapter-store";
import { normalized, digest, assertGrants } from "./contracts";

// Index only the registered adaptation's stored, byte-identified claims. Its permission is internal review.
export async function indexEducationalChapter(raw: unknown, apply: boolean) {
  const edition = prepareEducationalChapter(raw);
  const { chapter } = edition;
  const claims = chapter.claims.flatMap((c) =>
    c.taskIds.map((id) =>
      normalized({
        subject: "task:" + id,
        predicate: "EXPLAINED_BY",
        object: "principle:" + c.key,
        scope: "general",
        statement: c.statement,
        conditions: [c.condition, c.limitation],
        locator: c.locator,
        uses: ["INTERNAL_KNOWLEDGE_REVIEW"],
        competencies: [],
      }),
    ),
  );
  const inserted = apply
    ? await prisma.$transaction(async (tx) => {
        const { id } = await storeEducationalChapter(tx, edition);
        const source = await tx.mechanicKnowledgeSource.findUniqueOrThrow({ where: { id } });
        assertGrants(source, "INTERNAL_KNOWLEDGE_REVIEW");
        if (source.sourceType !== "EDUCATIONAL_CHAPTER" || source.organizationId !== null)
          throw Error("Chapter scope or source type differs");
        const result = await tx.mechanicAssertion.createMany({
          data: claims.map((c) => ({ ...c, sourceId: id, digest: digest(c), author: "adapter:" + source.code })),
          skipDuplicates: true,
        });
        return result.count;
      })
    : 0;
  return { code: chapter.sourceCode, candidates: claims.length, inserted };
}
