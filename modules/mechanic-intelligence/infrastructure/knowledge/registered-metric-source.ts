import { prisma } from "@/lib/prisma";
import { getAutomotiveCompetency } from "../../domain/automotive-competencies";
import { assertGrants, normalized } from "./contracts";
import { publishVerifiedAssertion } from "./publish-verified-assertion";
import { inspectMetricHeader } from "./verify-metric-header";

// Registration is an independent rights decision. Input bytes cannot add grants,
// change a competency, or choose a source URL. Revision format binds the input
// digest and the ordered publication edition to the existing registration.
export async function publishRegisteredMetricHeader(sourceId: string, bytes: Buffer, action: "IMPORT" | "ROLLBACK" = "IMPORT") {
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('mechanic-knowledge-publication'))`;
    const source = await tx.mechanicKnowledgeSource.findUniqueOrThrow({where:{id:sourceId}});
    assertGrants(source, "STORE", "INTERNAL_KNOWLEDGE_REVIEW");
    const revision = /^metric-([1-9]\d{0,7})-([a-f0-9]{64})$/.exec(source.revision);
    const location = /^https:\/\/github\.com\/boostorg\/units\/blob\/[a-f0-9]{40}\/include\/boost\/units\/base_units\/metric\/(\w+)\.hpp$/.exec(source.url);
    if (!revision || !location || source.sourceType !== "GRAPH_SOURCE" || source.license !== "BSL-1.0")
      throw Error("Expected an authorized, pinned Boost metric header edition");
    const header = inspectMetricHeader(bytes, revision[2]);
    if (location[1] !== header.name) throw Error("Declared unit does not match approved header");
    const uses = source.approvedUses.filter(use => ["CONSUMER_DISPLAY","B2B_API","PROVIDER_CONTEXT"].includes(use));
    if (!uses.length) throw Error("No runtime use approved for this source");
    const competencies = header.dimension === "pressure" ? ["brake-pedal-pressure"] : [];
    for (const id of competencies) if (!getAutomotiveCompetency(id)) throw Error("Unknown competency");
    const row = normalized({
      subject: "principle:" + header.name + "-" + header.dimension + "-conversion",
      predicate: "PRODUCES", object: "quantity:" + header.dimension + "-si", scope: "general",
      statement: `One ${header.name} (${header.symbol}) equals ${header.factor} ${header.siUnit}.`,
      conditions: [header.dimension === "pressure" ? "Unit conversion only. Preserve the pressure reference." : "Unit conversion only."],
      locator: source.url + "#L" + header.line, competencies, uses,
    });
    const policy = "policy:engineering-units-v1";
    return publishVerifiedAssertion(tx, source, row, { policy, locator:row.locator, hash:header.sha256, support:header.support,
      scale:{from:header.symbol,to:header.siUnit,factor:header.factor,offset:0}, sourceBacked:true, computationallyVerified:true,
      independentlyCorroborated:false, technicianConfirmed:false, outcomeVerified:false }, policy, Number(revision[1]), action);
  });
}
