import { prisma } from "@/lib/prisma";
import { consolidateObjectiveRuns } from "@/modules/mechanic-intelligence/infrastructure/knowledge/procedural-consolidation";

async function main() {
  const [phase, organizationId, evidenceId, ...approvedRunIds] = process.argv.slice(2);
  if (phase !== "PROPOSE" && phase !== "PUBLISH")
    throw Error("Choose PROPOSE or PUBLISH, followed by lab organization, evidence ID and opted-in run IDs");
  const skill = await consolidateObjectiveRuns(organizationId, approvedRunIds, evidenceId, phase);
  console.log(JSON.stringify({ id: skill.id, status: skill.status, evidenceId, revision: skill.revision }));
}
main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
