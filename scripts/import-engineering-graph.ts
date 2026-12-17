// Reads existing source-pinned adaptations. No network fetching and no database writes without --apply.
import { prisma } from "../lib/prisma";
import { aseTaskCoverage } from "../modules/benchmarking/domain/ase-foundation";
import { indexEducationalChapter } from "../modules/mechanic-intelligence/infrastructure/knowledge/chapter-index";
import { automotiveCompetencyCoverage } from "../modules/mechanic-intelligence/domain/automotive-competencies";
import { listEngineeringEvidenceForReview } from "../modules/mechanic-intelligence/domain/engineering-assertions";
import {
  listSourceBackedMechanicFamilies,
  MECHANIC_100_VERSION,
} from "../modules/mechanic-intelligence/domain/mechanic-100";
import { normalized, type Proposal } from "../modules/mechanic-intelligence/infrastructure/knowledge/contracts";
import {
  registerSource,
  stageAssertions,
} from "../modules/mechanic-intelligence/infrastructure/knowledge/workflow";
import meters from "../examples/engineering-chapters/basic-motor-control-meters.json";
import feedback from "../examples/engineering-chapters/model-process-control-feedback.json";

import {
  electricalSource,
  electricalUses,
  circuitPrinciples,
} from "../modules/mechanic-intelligence/infrastructure/knowledge/electrical-source";
import { registerExcerpt } from "../modules/mechanic-intelligence/infrastructure/knowledge/extraction";

const internal = ["INTERNAL_KNOWLEDGE_REVIEW"] as const;
type Source = Parameters<typeof registerSource>[0];
const batches = new Map<string, { source: Source; claims: Proposal[] }>();
function append(code: string, source: Source, raw: unknown) {
  const batch = batches.get(code) ?? { source, claims: [] };
  batch.claims.push(normalized(raw));
  batches.set(code, batch);
}
// Original annotations of the tagged TwoPin and OnePort interfaces. No source code or diagrams are copied.
function stageCircuitPortRelations() {
  const root = "https://github.com/modelica/ModelicaStandardLibrary/blob/v4.0.0/";
  const source = {
    code: "modelica-analog-port-relations", revision: "4.0.0-annotation-1",
    name: "Modelica Association, Modelica Standard Library v4.0.0",
    url: root + "Modelica/Electrical/Analog/Interfaces/",
    license: "BSD-3-Clause", rightsReference: root + "LICENSE",
    organizationId: null, approvedUses: ["STORE", ...internal],
  };
  const propose = (principle:string, predicate:string, quantity:string, statement:string, condition:string, file:string) =>
    append(source.code, source, {subject:"principle:"+principle,predicate,object:"quantity:"+quantity,scope:"general",
      statement,conditions:[condition],locator:root+"Modelica/Electrical/Analog/Interfaces/"+file+".mo",
      competencies:["loaded-circuit-behavior"],uses:internal});
  for(const quantity of ["positive-terminal-potential","negative-terminal-potential"])
    propose("two-terminal-potential-difference","DEPENDS_ON",quantity,
      "Voltage across a two-terminal device is its positive terminal potential minus its negative terminal potential.",
      "Both readings must use the same reference and operating state.","TwoPin");
  propose("two-terminal-potential-difference","PRODUCES","branch-voltage-drop",
    "Subtracting the terminal potentials gives the voltage across the device.",
    "The difference alone cannot distinguish a load fault from an upstream loss.","TwoPin");
  propose("one-port-current-continuity","DEPENDS_ON","terminal-branch-current",
    "The currents defined into the two pins of a single electrical branch sum to zero.",
    "Apply to a one-port with no additional current path. Preserve each current reference direction.","OnePort");
}
async function main() {
  if (process.argv.slice(2).some((a) => !["--apply","--circuit-ports"].includes(a)))
    throw Error("Usage: import-engineering-graph.ts [--apply] [--circuit-ports]");
  if (process.argv.includes("--circuit-ports")) {
    stageCircuitPortRelations();
    return persistBatches();
  }
  const concepts = automotiveCompetencyCoverage().domains.flatMap((d) => d.concepts);
  const assertions = new Map(
    concepts.flatMap((c) => listEngineeringEvidenceForReview(c.id)).map((a) => [a.id, a]),
  );
  const families = listSourceBackedMechanicFamilies();
  for (const [id, a] of assertions) {
    if (
      !("inputs" in a) ||
      !("output" in a) ||
      !("licenseUrl" in a.source) ||
      !["modelica-standard-library", "project-chrono"].includes(a.source.id)
    )
      continue;
    const source = {
      code: a.source.id,
      revision: a.source.revision,
      name: a.source.publisher,
      url: a.source.licenseUrl,
      license: a.source.license,
      rightsReference: a.source.licenseUrl,
      organizationId: null,
      approvedUses: ["STORE", ...internal],
    };
    const base = {
      scope: "general",
      conditions: a.assumptions,
      statement: a.relationship,
      locator: a.source.url,
      competencies: a.competencyIds,
      uses: internal,
    };
    const add = (subject: string, predicate: string, object: string) =>
      append(source.code, source, { ...base, subject, predicate, object });
    for (const input of a.inputs) add("principle:" + id, "DEPENDS_ON", "quantity:" + input.id);
    add("principle:" + id, "PRODUCES", "quantity:" + a.output.id);
    for (const c of a.competencyIds) add("competency:" + c, "EXPLAINED_BY", "principle:" + id);
    for (const entry of families)
      if (entry.family.checks.some((check) => check.engineeringAssertionIds?.some((ref) => ref === id))) {
        add("family:" + entry.id, "EXPLAINED_BY", "principle:" + id);
      }
  }
  // Index original classifications by family and check; third-party source documents stay at their publishers.
  const indexSource = {
    code: "supercardash-family-index",
    revision: MECHANIC_100_VERSION,
    name: "SupercarDash Mechanic 100 classifications",
    url: "https://supercardash.com/mechanic",
    license: "SupercarDash original classification metadata",
    rightsReference:
      "Repository family index, edition " + MECHANIC_100_VERSION + "; external references are links only.",
    organizationId: null,
    approvedUses: ["STORE", ...internal],
  };
  for (const { id, family } of families)
    for (const check of family.checks) {
      append(indexSource.code, indexSource, {
        subject: "family:" + id,
        predicate: "CHECKED_BY",
        object: "check:" + id + "." + check.id,
        scope: "general",
        statement: check.action,
        conditions: [
          check.actor,
          check.prerequisite,
          check.safety,
          "Architectures: " + family.architectures.join(", "),
          ...(family.transmission ? [family.transmission] : []),
          ...family.requirements,
        ],
        locator:
          "mechanic-100@" +
          MECHANIC_100_VERSION +
          "/" +
          id +
          "/" +
          check.id +
          "; references: " +
          check.sources.join(", "),
        uses: internal,
        competencies: family.competencyIds,
      });
    }
  const taskIndex = {
    ...indexSource,
    code: "supercardash-ase-task-index",
    revision: "1",
    name: "SupercarDash task-to-evidence index",
    rightsReference:
      "Original repository mappings in ase-foundation.ts. References identify source material; no external document is reproduced.",
  };
  for (const topic of aseTaskCoverage().topics)
    for (const task of topic.tasks) {
      const candidates = [task.evidence, ...("supportingEvidence" in task ? (task.supportingEvidence ?? []) : [])];
      for (const candidate of candidates)
        if (candidate) {
          append(taskIndex.code, taskIndex, {
            subject: "task:" + task.id,
            predicate: "INDEXED_BY",
            object: ("architectures" in candidate ? "family:" : "principle:") + candidate.id,
            scope: "general",
            statement: task.skill,
            conditions: [
              "Partial candidate mapping; individual applicability and engineering review are required.",
            ],
            locator: "ase-foundation.ts, " + task.id + " / " + candidate.id,
            uses: internal,
            competencies: [task.concept],
          });
        }
    }
  for (const raw of [meters, feedback]) console.log(JSON.stringify(await indexEducationalChapter(raw,process.argv.includes("--apply"))));
  for (const p of circuitPrinciples) {
    const add = (predicate: string, quantity: string) =>
      append(electricalSource.code, electricalSource, {
        subject: "principle:" + p.key,
        predicate,
        object: "quantity:" + quantity,
        statement: p.statement,
        conditions: [p.condition, p.limitation],
        locator: p.locator,
        scope: "general",
        competencies: ["loaded-circuit-behavior"],
        uses: electricalUses,
      });
    for (const input of p.inputs) add("DEPENDS_ON", input);
    add("PRODUCES", p.output);
  }
  await persistBatches();
}
async function persistBatches() {
  for (const [code, { source, claims }] of batches) {
    let inserted = 0;
    if (process.argv.includes("--apply")) {
      const registered = await registerSource(source);
      if (code === electricalSource.code)
        for (const p of circuitPrinciples) {
          const { key, locator, statement, condition, limitation } = p;
          await registerExcerpt(registered.id, { key, locator, statement, condition, limitation });
        }
      for (let i = 0; i < claims.length; i += 250)
        inserted += (await stageAssertions(registered.id, claims.slice(i, i + 250), "adapter:" + code)).count;
    }
    console.log(JSON.stringify({ code, candidates: claims.length, inserted }));
  }
}
main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
