import { open } from "node:fs/promises";
import { prepareEducationalChapter } from "@/modules/benchmarking/domain/educational-chapter";
import { checkMechanicSourceRevision } from "@/modules/mechanic-intelligence/infrastructure/mechanic-source-revision";

async function main() {
  const [file, flag, ...extra] = process.argv.slice(2);
  if (!file || (flag !== undefined && flag !== "--apply") || extra.length) {
    throw new Error("Usage: tsx scripts/import-educational-chapter.ts CHAPTER_JSON [--apply]");
  }
  const handle = await open(file, "r");
  const buffer = Buffer.alloc(64 * 1024 + 1);
  let size = 0;
  try {
    if (!(await handle.stat()).isFile()) throw new Error("Supply one regular chapter file.");
    while (size < buffer.length) {
      const { bytesRead } = await handle.read(buffer, size, buffer.length - size);
      if (!bytesRead) break;
      size += bytesRead;
    }
  } finally {
    await handle.close();
  }
  if (size === buffer.length) throw new Error("A chapter adaptation must fit in 64 KiB.");
  const { chapter, digest, coverage } = prepareEducationalChapter(JSON.parse(buffer.toString("utf8", 0, size)));
  const summary = { source: chapter.sourceCode, revision: chapter.revision, digest, claims: chapter.claims.length, coverage };
  if (!flag) {
    console.log(JSON.stringify({ mode: "PREVIEW", ...summary }, null, 2));
    return;
  }

  const { prisma } = await import("@/lib/prisma");
  try {
    const result = await prisma.$transaction(async tx => {
      const source = { code: chapter.sourceCode, revision: chapter.revision };
      const existing = await checkMechanicSourceRevision(tx, source, digest, chapter.supersedes);
      if (existing) return { added: 0, active: existing.active };
      await tx.mechanicKnowledgeSource.create({ data: {
        ...source, name: chapter.chapter, url: chapter.url, sourceType: "EDUCATIONAL_CHAPTER", license: chapter.license,
        rightsReference: [chapter.edition, chapter.attribution, chapter.licenseUrl, chapter.exclusions].join("\n"),
        approvedUses: ["INTERNAL_KNOWLEDGE_REVIEW"], digest,
        educationalPrinciples: { createMany: { data: chapter.claims.map(claim => ({ ...claim, principle: chapter.principle })) } },
      } });
      return { added: chapter.claims.length, active: true };
    });
    console.log(JSON.stringify({ mode: "APPLY", ...summary, ...result }, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : "Chapter import failed.");
  process.exitCode = 1;
});
