import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import snapshot from "@/data/mechanic-manuals/tm-9-8000.json";
import type edition from "@/data/mechanic-manuals/workshop-relationships-v1.json";
import { getAutomotiveCompetency } from "../../domain/automotive-competencies";
import { digest, normalized } from "./contracts";
import { publishEdition } from "./publish-edition";
import { registerSource } from "./workflow";

const editionHash = "082c1467f69b0ae819878d5e45cb65bbdf6c17ef2aab0364fb64f5dbe84716b6";
const policy = "policy:workshop-relationships-v1";
const uses = ["CONSUMER_DISPLAY", "B2B_API", "PROVIDER_CONTEXT"];
const approvedUses = ["STORE", "INTERNAL_KNOWLEDGE_REVIEW", ...uses];

export function verifyWorkshopRelationships(bytes: Buffer, excerpts = snapshot) {
  if (createHash("sha256").update(bytes).digest("hex") !== editionHash) throw Error("Unknown workshop edition");
  const records: typeof edition = JSON.parse(bytes.toString("utf8"));
  const supported = new Map(excerpts.map(row => [digest(row), row]));
  if (records.map(r => r.domain).sort().join() !== "A1,A2,A3,A4,A5,A6,A7,A8"
    || new Set(records.map(r => r.subject)).size !== records.length) throw Error("Invalid workshop coverage");
  return records.map(({domain, competency, subject, object, statement, condition, locator, section, excerptDigest}) => {
    if (getAutomotiveCompetency(competency)?.domain !== domain) throw Error("Unknown workshop competency");
    if (excerptDigest) {
      const excerpt = supported.get(excerptDigest);
      if (!excerpt || excerpt[1] !== section || new URL(locator).hash !== "#page=" + excerpt[0])
        throw Error("Missing pinned workshop passage");
    }
    return {
      row: normalized({subject, predicate: "DEPENDS_ON", object, statement, scope: "general", conditions: [condition],
        uses, locator, competencies: [competency]}),
      receipt: { policy, editionHash, domain, section, locator, excerptDigest: excerptDigest ?? null,
        evidence: excerptDigest ? "PINNED_CIVILIAN_PASSAGE" : "ORIGINAL_INFERENCE_WITH_OEM_REFERENCE",
        independentlyCorroborated: false, technicianConfirmed: false, outcomeVerified: false },
    };
  });
}

export async function workshopRelationships(apply: boolean) {
  const records = verifyWorkshopRelationships(await readFile("data/mechanic-manuals/workshop-relationships-v1.json"));
  if (!apply) return records;
  const source = await registerSource({
    code: "scd-workshop-relationships", revision: "1", organizationId: null,
    name: "SupercarDash workshop relationships", license: "SupercarDash original explanations",
    url: "https://supercardash.com", approvedUses,
    rightsReference: "Applies only to the original statements and conditions in the pinned edition. OEM publications are linked as supporting references. No OEM document text, specifications or distribution rights are included.",
  });
  return publishEdition(source.id, records, policy, approvedUses);
}
