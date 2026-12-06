import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import snapshot from "@/data/mechanic-manuals/tm-9-8000.json";
import type edition from "@/data/mechanic-manuals/civilian-principles-v1.json";
import { prisma } from "@/lib/prisma";
import { assertGrants, digest, normalized } from "./contracts";
import { registerSource } from "./workflow";
import { publishVerifiedAssertion } from "./publish-verified-assertion";

const policy = "policy:civilian-principles-v1";
const editionHash = "fe5254deb85b911a9f55501c57aee1993114dcef2a0466fd16b5ef2cfb868487";
const url = "https://www.radionerds.com/images/e/ea/TM_9-8000_PRINCIPLES_OF_AUTOMOTIVE_VEHICLES.pdf";
const uses = ["CONSUMER_DISPLAY", "B2B_API", "PROVIDER_CONTEXT"];
const approvedUses = ["STORE", "INTERNAL_KNOWLEDGE_REVIEW", ...uses];

export function verifyCivilianPrinciples(bytes: Buffer, excerpts = snapshot) {
  if (createHash("sha256").update(bytes).digest("hex") !== editionHash)
    throw Error("Unrecognized principle edition");
  const records: typeof edition = JSON.parse(bytes.toString("utf8"));
  const supported = new Set(excerpts.map(digest));
  return records.map((record) => {
    if (!supported.has(record.excerptDigest)) throw Error("Missing pinned supporting excerpt");
    const locator = url + "#page=" + record.page;
    const row = normalized({
      subject: "principle:" + record.subject,
      predicate: "PRODUCES",
      object: "function:" + record.function,
      statement: record.statement,
      scope: "general",
      conditions: [],
      uses,
      locator,
      competencies: [],
    });
    return {
      row,
      receipt: {
        policy,
        editionHash,
        sourceBacked: true,
        excerptDigest: record.excerptDigest,
        section: record.section,
        locator,
        computationallyVerified: false,
        independentlyCorroborated: false,
        technicianConfirmed: false,
        outcomeVerified: false,
      },
    };
  });
}

export async function civilianPrinciples(apply: boolean) {
  const records = verifyCivilianPrinciples(await readFile("data/mechanic-manuals/civilian-principles-v1.json"));
  if (!apply) return records;
  const source = await registerSource({
    code: "scd-civilian-principles",
    revision: "1",
    organizationId: null,
    name: "SupercarDash operating principles from TM 9-8000",
    license: "SupercarDash original summaries of public-domain facts",
    url,
    rightsReference:
      "Only the six original summaries in the pinned edition; U.S. Army TM 9-8000 (1985, Change 1).",
    approvedUses,
  });
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('mechanic-knowledge-publication'))`;
    const current = await tx.mechanicKnowledgeSource.findUniqueOrThrow({ where: { id: source.id } });
    assertGrants(current, ...approvedUses);
    const published = [];
    for (const { row, receipt } of records) {
      const result = await publishVerifiedAssertion(tx, current, row, receipt, policy, 1, "IMPORT");
      published.push({ id: result.id, subject: row.subject, status: result.status });
    }
    return published;
  });
}
