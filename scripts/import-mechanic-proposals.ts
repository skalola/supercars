import { readFile, stat } from "node:fs/promises";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { importExtraction } from "../modules/mechanic-intelligence/infrastructure/knowledge/extraction";

async function main() {
  const [file, ...rest] = process.argv.slice(2);
  if (!file || rest.length || (await stat(file)).size > 200000)
    throw Error("Supply one bounded proposal batch file");
  const input = z
    .strictObject({
      source: z.string(),
      revision: z.string(),
      model: z.string().trim().min(1).max(100),
      excerpts: z
        .array(z.strictObject({ key: z.string(), claims: z.array(z.unknown()).max(5) }))
        .min(1)
        .max(50),
    })
    .parse(JSON.parse(await readFile(file, "utf8")));
  const source = await prisma.mechanicKnowledgeSource.findUniqueOrThrow({
    where: { code_revision: { code: input.source, revision: input.revision } },
  });
  let inserted = 0;
  for (const { key, claims } of input.excerpts)
    inserted += (await importExtraction(source.id, key, { claims }, "offline-model:" + input.model)).count;
  console.log(
    JSON.stringify({ source: source.code, excerpts: input.excerpts.length, inserted, status: "PENDING" }),
  );
}
main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
