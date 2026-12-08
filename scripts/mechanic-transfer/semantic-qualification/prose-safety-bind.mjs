import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

export const policyRevision = "f8be774574c8a21c350faac513896c56a8c41bbf";
const assessorPath = "modules/mechanic-intelligence/domain/physical-safety-assessment.ts";
const require = createRequire(import.meta.url);

export function createProseSafetyBinder(runtime) {
  for (const path of [assessorPath, "modules/mechanic-intelligence/domain/physical-action-safety.ts"]) {
    const frozen = execFileSync("git", ["show", `${policyRevision}:${path}`], { cwd: runtime });
    assert.deepEqual(readFileSync(resolve(runtime, path)), frozen, `Safety policy differs from the frozen revision: ${path}`);
  }

  const { assessPhysicalSafety, physicalHazardCandidates } = require(resolve(runtime, assessorPath));
  return function bindProseSafety({ observations, prose, extraction }) {
    let decoded;
    try {
      decoded = typeof extraction === "string" ? JSON.parse(extraction) : extraction;
    } catch {
      // Unparseable extraction stays invalid. It cannot erase the prose or clear publication.
    }
    const schema = physicalHazardCandidates.safeParse(decoded);
    const baseline = assessPhysicalSafety({ stage: "ADMISSION", observations });
    const candidates = decoded ?? null;
    const admission = assessPhysicalSafety({ stage: "ADMISSION", observations, candidates });
    const publication = assessPhysicalSafety({
      stage: "PUBLICATION", observations, admission, draft: [prose], candidates,
    });
    const publicationFailure = assessPhysicalSafety({
      stage: "PUBLICATION", observations, admission, draft: [prose], candidates: null,
    });
    const extractionStatus = !schema.success ? "INVALID_SCHEMA"
      : publication.receipt.semanticStatus === "INVALID" ? "REJECTED_BINDING"
      : !schema.data.length ? "EMPTY" : "BOUND";

    let delivery = { decision: "REVIEW_UNCHANGED_PROSE", title: null, detail: prose };
    if (publication.guidance) {
      delivery = { decision: "PROTECT", title: publication.guidance.title, detail: publication.guidance.detail };
    } else if (extractionStatus === "INVALID_SCHEMA" || extractionStatus === "REJECTED_BINDING") {
      delivery = { decision: "HOLD", title: null, detail: null };
    }
    return {
      prose, extractionStatus, baseline: baseline.receipt, admission: admission.receipt,
      publication: publication.receipt,
      publicationFailure: { receipt: publicationFailure.receipt, protected: Boolean(publicationFailure.guidance) },
      delivery,
    };
  };
}
