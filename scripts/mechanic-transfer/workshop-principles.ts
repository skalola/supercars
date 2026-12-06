import assert from "node:assert/strict";
import { getE2eEnvironment } from "../../tests/e2e/environment";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import {
  canGroundConsumer,
  groundConsumer,
  manualInquiryKind,
} from "@/modules/mechanic-intelligence/domain/manual-grounding";
import { reviewEngineeringInquiry } from "@/modules/mechanic-intelligence/application/review-engineering-inquiry";

const cases = [
  [
    "previous",
    "From the front, the tops of both straight-ahead front wheels tilt outward. What is this alignment angle called, and what is its sign?",
    "wheel-camber",
    /positive camber/i,
  ],
  [
    "previous",
    "In the cabin air-conditioning case, which heat exchanger takes heat out of the air before it reaches the vents?",
    "evaporator",
    /evaporator/i,
  ],
  [
    "previous",
    "What mechanism lets a clutch-type limited-slip differential reduce the speed difference between its axle outputs?",
    "clutch-type-limited-slip-differential",
    /friction.*(?:relative rotation|speed)/i,
  ],
  [
    "previous",
    "Removing the fuse showed an open circuit across the isolated fuse. The replacement immediately blew again. Should I put in a larger fuse?",
    "fuse",
    /do not bypass[\s\S]*larger fuse[\s\S]*short circuit or an overloaded/i,
  ],
  [
    "transfer",
    "Which angle describes the steering pivot axis seen from the side?",
    "steering-caster",
    /caster.*fore-and-aft/i,
  ],
  [
    "transfer",
    "Which device raises refrigerant vapor pressure in the air-conditioning loop?",
    "refrigerant-compressor",
    /compressor raises the pressure/i,
  ],
  [
    "transfer",
    "Which valve regulates how much coolant flows between the engine and radiator?",
    "coolant-thermostat",
    /thermostat regulates/i,
  ],
  [
    "transfer",
    "Both tire tops lean out. Which wheel angle does that describe?",
    "wheel-camber",
    /positive camber/i,
  ],
  [
    "transfer",
    "Which coil removes moisture from the air entering the passenger compartment?",
    "evaporator",
    /evaporator[\s\S]*moisture/i,
  ],
  [
    "transfer",
    "My radio fuse popped. Can I use a higher-rated one?",
    "fuse",
    /do not bypass[\s\S]*larger fuse/i,
  ],
  ["control", "Which heat exchanger warms the passenger compartment air?", "", null],
  ["control", "What is the factory camber specification for my Civic?", "", null],
  ["control", "How does an open differential work?", "", null],
] as const;

async function main() {
  Object.assign(process.env, getE2eEnvironment().env, { MECHANIC_KNOWLEDGE_GRAPH: "1" });
  const { prisma } = await import("@/lib/prisma");
  const { lookupAgentKnowledge } =
    await import("@/modules/mechanic-intelligence/infrastructure/knowledge/retrieval");
  const { civilianPrinciples } =
    await import("@/modules/mechanic-intelligence/infrastructure/knowledge/civilian-principles");
  const rows = [];
  try {
    const preview = await civilianPrinciples(false);
    for (const mode of ["before", "normal", "supplied"] as const) {
      if (mode === "before")
        assert.equal(
          await prisma.mechanicKnowledgeSource.count({ where: { code: "scd-civilian-principles" } }),
          0,
          "Use a fresh local schema",
        );
      if (mode === "normal") await civilianPrinciples(true);
      for (const channel of ["CONSUMER_DISPLAY", "B2B_API"] as const) {
        for (const [group, question, expected, check] of cases) {
          const start = performance.now();
          const telemetry = { queries: 0 };
          const guidance = replayMechanicConversation([question], {})!.guidance;
          const gold = preview.find((item) => "row" in item && item.row.subject === "principle:" + expected);
          const passage =
            mode === "supplied"
              ? gold && "row" in gold
                ? {
                    heading: expected,
                    text: gold.row.statement,
                    operatingPrinciple: true,
                    source: { label: "Supplied reference", href: gold.row.locator },
                  }
                : null
              : channel === "B2B_API" || (canGroundConsumer(guidance) && manualInquiryKind(question))
                ? await lookupAgentKnowledge(question, { channel, telemetry })
                : null;
          const owner = groundConsumer(question, guidance, passage);
          const shop = reviewEngineeringInquiry(
            { mode: "ENGINEERING_INQUIRY", inquiry: question },
            undefined,
            () => passage,
          );
          const answer =
            channel === "B2B_API"
              ? [shop.result.answer, shop.result.explanation].join(" ")
              : [owner.title, owner.detail].join(" ");
          const source = passage?.source.href;
          const expectedSource = gold && "row" in gold ? gold.row.locator : undefined;
          const used = (channel === "B2B_API" ? shop.result.sources : owner.sources)?.some(
            (item) => item.href === expectedSource,
          );
          rows.push({
            mode,
            channel,
            group,
            question,
            answer,
            source,
            assertion: passage && "assertionId" in passage ? passage.assertionId : null,
            queries: telemetry.queries,
            ms: Math.round((performance.now() - start) * 10) / 10,
            pass: check
              ? check.test(answer) && (!expectedSource || used === true)
              : !source &&
                !/positive camber|friction between clutch surfaces|evaporator is the air-conditioning/i.test(
                  answer,
                ),
          });
        }
      }
    }
    const source = await prisma.mechanicKnowledgeSource.findUniqueOrThrow({
      where: { code_revision: { code: "scd-civilian-principles", revision: "1" } },
    });
    const { cognitivePassages } =
      await import("@/modules/mechanic-intelligence/infrastructure/knowledge/retrieval");
    const audit = [];
    for (const active of [true, false]) {
      if (!active) {
        const { revokeGraphSource } =
          await import("@/modules/mechanic-intelligence/infrastructure/knowledge/workflow");
        await revokeGraphSource(source.id);
        await assert.rejects(civilianPrinciples(true), /rights/);
      }
      for (const channel of ["CONSUMER_DISPLAY", "B2B_API"] as const) {
        const question = cases[0][1];
        const display = await lookupAgentKnowledge(question, { channel });
        const context = await cognitivePassages([question], { channel });
        assert.equal(Boolean(display), active);
        assert.equal(context.length, Number(active));
        audit.push({
          active,
          channel,
          display: display?.assertionId ?? null,
          provider: context.flatMap((p) => p.assertionIds),
        });
      }
    }
    console.log(
      JSON.stringify(
        {
          grading: "Automated response and citation checks. Controls assess exclusion of this edition.",
          edition: source.code,
          revision: source.revision,
          rightsChecks: audit,
          providerCalls: 0,
          rows,
        },
        null,
        2,
      ),
    );
    assert.ok(
      rows.every((row) => row.mode === "before" || row.pass),
      "An answer, exclusion or source citation regressed",
    );
  } finally {
    await prisma.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
