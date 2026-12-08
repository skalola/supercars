import { open } from "node:fs/promises";
import { prepareEducationalChapter } from "@/modules/benchmarking/domain/educational-chapter";
import { storeEducationalChapter } from "@/modules/mechanic-intelligence/infrastructure/educational-chapter-store";

async function main() {
  const [file, flag, ...extra] = process.argv.slice(2);
  if (file === "--registered-metric") {
    const [path, action] = extra;
    if (!flag || !path || extra.length !== 2 || !["--apply", "--rollback"].includes(action))
      throw Error("Use --registered-metric REGISTERED_SOURCE_ID HEADER_FILE --apply or --rollback");
    const handle = await open(path, "r");
    const buffer = Buffer.alloc(4097);
    let length = 0;
    try {
      if (!(await handle.stat()).isFile()) throw Error("Expected a regular metric header file");
      while (length < buffer.length) {
        const { bytesRead } = await handle.read(buffer, length, buffer.length - length);
        if (!bytesRead) break;
        length += bytesRead;
      }
    } finally {
      await handle.close();
    }
    const { publishRegisteredMetricHeader } = await import("@/modules/mechanic-intelligence/infrastructure/knowledge/registered-metric-source");
    const { prisma } = await import("@/lib/prisma");
    try {
      const row = await publishRegisteredMetricHeader(flag, buffer.subarray(0, length), action === "--apply" ? "IMPORT" : "ROLLBACK");
      console.log(JSON.stringify({ id:row.id, status:row.status, receipt:JSON.parse(row.reviewNote!) }));
    } finally {
      await prisma.$disconnect();
    }
    return;
  }
  if (file === "--source" && (flag === "civilian-principles" || flag === "workshop-relationships")) {
    if (extra.length && (extra.length !== 1 || extra[0] !== "--apply")) throw Error("Use --apply or preview only");
    const importEdition = flag === "workshop-relationships"
      ? (await import("@/modules/mechanic-intelligence/infrastructure/knowledge/workshop-relationships")).workshopRelationships
      : (await import("@/modules/mechanic-intelligence/infrastructure/knowledge/civilian-principles")).civilianPrinciples;
    const { prisma } = await import("@/lib/prisma");
    try {
      console.log(JSON.stringify(await importEdition(extra[0] === "--apply")));
    } finally {
      await prisma.$disconnect();
    }
    return;
  }
  if (file === "--source") {
    const { inspectEngineeringSource, acquireEngineeringSource, isEngineeringSourceKey } = await import(
      "@/modules/mechanic-intelligence/infrastructure/knowledge/engineering-acquisition"
    );
    if (!isEngineeringSourceKey(flag) || extra.length > 1 || (extra[0] && !["--apply", "--rollback"].includes(extra[0])))
      throw Error("Choose a registered engineering source and optionally --apply or --rollback");
    const key = flag;
    if (!extra.length) {
      console.log(JSON.stringify(await inspectEngineeringSource(key)));
      return;
    }
    const { prisma } = await import("@/lib/prisma");
    try {
      const row = await acquireEngineeringSource(key, extra[0] === "--rollback" ? "ROLLBACK" : "IMPORT");
      console.log(
        JSON.stringify({
          id: row.id,
          source: row.sourceId,
          status: row.status,
          receipt: JSON.parse(row.reviewNote!),
        }),
      );
    } finally {
      await prisma.$disconnect();
    }
    return;
  }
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
  const edition = prepareEducationalChapter(JSON.parse(buffer.toString("utf8", 0, size)));
  const { chapter, digest, coverage } = edition;
  const summary = {
    source: chapter.sourceCode,
    revision: chapter.revision,
    digest,
    claims: chapter.claims.length,
    coverage,
  };
  if (!flag) {
    console.log(JSON.stringify({ mode: "PREVIEW", ...summary }, null, 2));
    return;
  }

  const { prisma } = await import("@/lib/prisma");
  try {
    const { added, active } = await prisma.$transaction((tx) => storeEducationalChapter(tx, edition));
    const result = { added, active };
    console.log(JSON.stringify({ mode: "APPLY", ...summary, ...result }, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Chapter import failed.");
  process.exitCode = 1;
});
