import type { Prisma } from "@prisma/client";
import { prepareEducationalChapter } from "@/modules/benchmarking/domain/educational-chapter";
import { checkMechanicSourceRevision } from "./mechanic-source-revision";

type Edition = ReturnType<typeof prepareEducationalChapter>;
export async function storeEducationalChapter(tx: Prisma.TransactionClient, { chapter, digest }: Edition) {
  const key = { code: chapter.sourceCode, revision: chapter.revision };
  const previous = await checkMechanicSourceRevision(tx, key, digest, chapter.supersedes);
  if (previous) return { id: previous.id, added: 0, active: previous.active };
  const source = await tx.mechanicKnowledgeSource.create({
    data: {
      ...key,
      name: chapter.chapter,
      url: chapter.url,
      sourceType: "EDUCATIONAL_CHAPTER",
      license: chapter.license,
      rightsReference: [chapter.edition, chapter.attribution, chapter.licenseUrl, chapter.exclusions].join("\n"),
      approvedUses: ["INTERNAL_KNOWLEDGE_REVIEW"],
      digest,
      educationalPrinciples: {
        createMany: { data: chapter.claims.map((c) => ({ ...c, principle: chapter.principle })) },
      },
    },
    select: { id: true, active: true },
  });
  return { ...source, added: chapter.claims.length };
}
