import {
  consolidatePathRuns,
  withdrawPathSkill,
} from "@/modules/mechanic-intelligence/infrastructure/knowledge/loaded-path-skill";
import { prisma } from "@/lib/prisma";
import {
  consolidateObjectiveRuns,
  withdrawObjectiveSkill,
} from "@/modules/mechanic-intelligence/infrastructure/knowledge/procedural-consolidation";

async function main() {
  const args = process.argv.slice(2);
  const path = args[0] === "loaded-path";
  const [phase, organizationId, evidenceId, ...approvedRunIds] = path ? args.slice(1) : args;
  if (phase === "WITHDRAW" && args.length === (path ? 3 : 2)) {
    const skill = await (path ? withdrawPathSkill : withdrawObjectiveSkill)(organizationId);
    console.log(
      JSON.stringify({
        id: skill.id,
        status: skill.status,
        revision: skill.revision,
      }),
    );
    return;
  }
  if (!path && (phase === "ROLLBACK" || phase === "PROPOSE-REVISION" || phase === "PUBLISH-REVISION")) {
    const revising = phase !== "ROLLBACK";
    const replaces = revising ? approvedRunIds.shift() : undefined;
    const skill = await consolidateObjectiveRuns(
      organizationId,
      approvedRunIds,
      evidenceId,
      phase === "PROPOSE-REVISION" ? "PROPOSE" : phase === "PUBLISH-REVISION" ? "PUBLISH" : "ROLLBACK",
      replaces,
    );
    console.log(
      JSON.stringify({
        id: skill.id,
        status: skill.status,
        revision: skill.revision,
      }),
    );
    return;
  }
  if (phase !== "PROPOSE" && phase !== "PUBLISH")
    throw Error("Choose PROPOSE or PUBLISH, followed by lab organization, evidence ID and opted-in run IDs");
  const skill = await (path ? consolidatePathRuns : consolidateObjectiveRuns)(
    organizationId,
    approvedRunIds,
    evidenceId,
    phase,
  );
  console.log(
    JSON.stringify({
      id: skill.id,
      status: skill.status,
      evidenceId,
      revision: skill.revision,
    }),
  );
}
main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
