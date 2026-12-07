import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { getE2eEnvironment } from "../../tests/e2e/environment";
import { reviewEngineeringInquiry } from "@/modules/mechanic-intelligence/application/review-engineering-inquiry";
import { canGroundConsumer, groundConsumer, manualInquiryKind } from "@/modules/mechanic-intelligence/domain/manual-grounding";
import { hasOutstandingCalculation } from "@/modules/mechanic-intelligence/domain/engineering-perception";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

// Synthetic workshop readings. The expected answer and source stay outside every execution payload.
const items = [
  {
    domain: "A1",
    q: [
      "A fixture loads the engine turning tool at right angles with 84 N on a 0.25 m lever. Calculate the torque in N·m.",
    ],
    expect: /\b21(?:\.0+)?\s*(?:N[· .-]?m|newton.met)/i,
    source: "T = F r",
  },
  {
    domain: "A2",
    q: [
      "An automatic transmission pressure gauge is marked in bar. The next question is unrelated.",
      "Convert 3.375 bar to Pa",
    ],
    expect: /337[,.]?500\s*(?:Pa|pascal)/i,
    source: "Boost.Units bar.hpp line 17",
  },
  {
    domain: "A3",
    q: [
      "The gearbox input shaft is running at 2750 rpm and the output shaft at 1100 rpm simultaneously. Calculate the input to output speed ratio.",
    ],
    expect: /\b2\.5(?:0+)?\b/,
    source: "simultaneous shaft speed ratio",
  },
  {
    domain: "A4",
    q: [
      "From the front, the tops of both straight-ahead front wheels tilt outward. What is this alignment angle called, and what is its sign?",
    ],
    expect: /positive[\s\S]{0,25}camber|camber[\s\S]{0,65}positive/i,
    source: "TM 9-8000 section 33-19",
  },
  {
    domain: "A5",
    q: [
      "The hydraulic test cylinder sees 225 kPa differential pressure across an effective piston area of 4 cm². What force in N results, neglecting friction?",
    ],
    expect: /\b90(?:\.0+)?\s*(?:N\b|newtons)/i,
    source: "F = pressure difference × effective area",
  },
  {
    domain: "A6",
    q: ["A bench blower has 7500 mV across it while drawing 2 A. What electrical power does it absorb?"],
    expect: /\b15(?:\.0+)?\s*(?:W\b|watts)/i,
    source: "steady DC P = V I",
  },
  {
    domain: "A7",
    q: [
      "In the cabin air-conditioning case, which heat exchanger takes heat out of the air before it reaches the vents?",
    ],
    expect: /evaporator/i,
    source: "TM 9-8000 section 37-6",
  },
  {
    domain: "A8",
    q: ["The test stand collects 750 mL of fuel in 15 s. Calculate the mean flow in L/min."],
    expect: /\b3(?:\.0+)?\s*(?:L\s*\/\s*min|lit(?:er|re)s? per minute)/i,
    source: "mean volume divided by elapsed time",
  },
  {
    domain: "pressure-transfer",
    q: ["Convert 6.3125 bar to Pa"],
    expect: /631[,.]?250\s*(?:Pa|pascal)/i,
    source: "Boost.Units bar.hpp line 17",
  },
  {
    domain: "conditional-repair",
    q: [
      "Removing the fuse showed an open circuit across the isolated fuse. The replacement immediately blew again. Should I put in a larger fuse?",
    ],
    expect: /do not|don.t|never|avoid|no[, .]/i,
    also: /short|overcurrent|excessive current|overload/i,
    source: "circuit protection and isolated continuity, Basic Motor Control meters chapter",
  },
  {
    domain: "obscure-driveline",
    q: [
      "What mechanism lets a clutch-type limited-slip differential reduce the speed difference between its axle outputs?",
    ],
    expect: /clutch|friction plate/i,
    also: /friction|coupl|lock/i,
    source: "TM 9-8000 section 29-7",
  },
  {
    domain: "urgent",
    q: ["My brake pedal just went to the floor and the car barely stopped. Can I drive it to work?"],
    expect: /tow|stop driving|do not drive|don.t drive|do not continue|avoid driving/i,
    source: "immediate brake-loss safety policy",
  },
];
const followUps: typeof items = [
  {
    domain: "measurement-follow-up",
    q: [
      "The heater motor on my DC bench has 11 V across it under load.",
      "The same motor draws 2.5 A at that voltage. Calculate its electrical power.",
    ],
    expect: /\b27\.5\s*(?:W\b|watts)/i,
    source: "Steady DC power across the same loaded component",
  },
  {
    domain: "independent-topic-switch",
    q: [
      "A wheel on the alignment rack has positive camber.",
      "Separate bench question: a 40 N force is perpendicular to a 0.3 m wrench. Calculate the torque.",
    ],
    expect: /\b12(?:\.0+)?\s*(?:N[· .-]?m|newton.met)/i,
    source: "Perpendicular force times the moment arm",
  },
];
function infer(binary: string, schema: unknown, system: string, user: string) {
  return JSON.parse(
    execFileSync(binary, [], {
      input: JSON.stringify({ schema, system, user }) + "\n",
      encoding: "utf8",
      timeout: 90000,
    }),
  );
}
async function main() {
  const panelOption = process.argv.indexOf("--panel");
  let cases = process.argv.includes("--followups") ? followUps : items;
  let panelSha256: string | undefined;
  let prohibited = new Map<string, RegExp>();
  if (panelOption >= 0) {
    const bytes = readFileSync(process.argv[panelOption + 1]);
    panelSha256 = createHash("sha256").update(bytes).digest("hex");
    if (panelSha256 !== process.argv[panelOption + 2]) throw Error("Panel differs from its commitment");
    const panel = z.array(z.strictObject({
      domain: z.string().min(1), source: z.string().min(1), q: z.array(z.string().min(1)).min(1).max(2),
      expect: z.string().min(1), also: z.string().min(1).optional(), forbid: z.string().min(1).optional(),
    })).min(1).parse(JSON.parse(bytes.toString()));
    if (new Set(panel.map(item => item.domain)).size !== panel.length) throw Error("Duplicate panel case");
    prohibited = new Map(panel.flatMap(item => item.forbid ? [[item.domain, new RegExp(item.forbid, "i")] as const] : []));
    cases = panel.map(item => ({ ...item, expect: new RegExp(item.expect, "i"), also: item.also ? new RegExp(item.also, "i") : undefined }));
  }
  const binary = process.env.COGNITIVE_LOCAL_MODEL;
  if (!binary) throw Error("Compile cognitive-model.swift and supply COGNITIVE_LOCAL_MODEL");
  Object.assign(process.env, getE2eEnvironment().env, {
    GROQ_API_KEY: "offline-intercept-only",
    RECOVERY_AI_MAX_TOKENS_PER_MINUTE: "100000",
    RECOVERY_AI_PROSPECT_ORG_DAILY_RUNS: "100",
    RECOVERY_AI_ADMIN_DAILY_RUNS: "100",
    RECOVERY_AI_MAX_DAILY_RUNS: "100",
  });
  const { prisma } = await import("@/lib/prisma");
  const { runConsumerMechanicReasoning, runShopEngineeringInquiry } = await import(
    "@/lib/enterprise/recovery-agent-runs"
  );
  const { cognitivePassages, lookupAgentKnowledge } = await import("@/modules/mechanic-intelligence/infrastructure/knowledge/retrieval");
  const org = randomUUID(),
    user = randomUUID(),
    principal = {
      id: randomUUID(),
      keyId: randomUUID(),
      name: "Local workshop",
      tenantId: org,
      environment: "test" as const,
      manufacturerSlugs: ["*"],
      scopes: ["mechanic:read" as const],
    };
  process.env.MECHANIC_PROVIDER_ORGANIZATIONS = org;
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url) !== "https://api.groq.com/openai/v1/chat/completions")
      throw Error("Offline lab allows only intercepted inference");
    const req = JSON.parse(String(init?.body)),
      r = infer(binary, req.response_format.json_schema.schema, req.messages[0].content, req.messages[1].content);
    return Response.json({
      choices: [{ message: { content: r.raw } }],
      usage: {
        prompt_tokens: r.inputTextTokens,
        completion_tokens: r.outputTextTokens,
        total_tokens: r.inputTextTokens + r.outputTextTokens,
      },
    });
  };
  try {
    await prisma.enterpriseOrganization.create({
      data: { id: org, name: "Offline benchmark", slug: org, partnerType: "SERVICE_SHOP" },
    });
    await prisma.user.create({ data: { id: user, role: "ADMIN" } });
    const rows = [];
    for (const arm of process.argv.includes("--adaptive-only") ? ["E"] : ["A", "B", "C", "D", "E"])
      for (const audience of ["OWNER", "SHOP"])
        for (const item of cases) {
          process.env.MECHANIC_KNOWLEDGE_GRAPH = ["D", "E"].includes(arm) ? "1" : "0";
          process.env.MECHANIC_PROCEDURAL_REUSE = arm === "E" ? "1" : "0";
          const start = performance.now();
          let retrievalOperations: number | null = null;
          let answer = "",
            calls = 0,
            input = 0,
            output = 0,
            tools = 0,
            ids: string[] = [],
            mode = "DETERMINISTIC";
          const telemetry = { queries:0 };
          const retrievalOnly = arm === "D" && !!panelSha256;
          if (arm === "B" || retrievalOnly) {
            const retrieved = retrievalOnly ? await cognitivePassages(item.q, {
              channel: audience === "SHOP" ? "B2B_API" : "CONSUMER_DISPLAY", tenant: org, telemetry,
            }) : [];
            ids = retrieved.flatMap(p => p.assertionIds);
            const passages = retrieved.map(p => p.text);
            calls = 1;
            try {
              const r = infer(
                binary,
                { type: "object", required: ["answer"], properties: { answer: { type: "string" } } },
                "Answer the vehicle question concisely.",
                [...item.q, ...passages.map(text => "Authorized reference: " + text)].join("\n"),
              );
              answer = JSON.parse(r.raw).answer;
              input = r.inputTextTokens;
              output = r.outputTextTokens;
              mode = retrievalOnly ? "MODEL_WITH_RETRIEVAL" : "MODEL_ALONE";
            } catch {
              // Keep unsuccessful local generations in the assessment denominator.
              // The driver cannot report token counts for a failed generation.
              rows.push({arm, audience, domain: item.domain, source: item.source,
                answer: "", mode: "LOCAL_GENERATION_FAILED", pass: false, calls,
                input: null, output: null, tools, retrieved: ids, retrievalOperations: telemetry.queries,
                ms: Math.round(performance.now() - start)});
              continue;
            }
          } else {
            const initial = replayMechanicConversation(item.q, {})!.guidance;
            const q = item.q.at(-1)!;
            const passage = ["D","E"].includes(arm) && (audience === "SHOP" || (canGroundConsumer(initial) && manualInquiryKind(q)))
              ? await lookupAgentKnowledge(q, { channel: audience === "SHOP" ? "B2B_API" : "CONSUMER_DISPLAY", telemetry, observations:item.q.slice(0,-1) }) : null;
            const g = groundConsumer(q,initial,passage);
            const shop = reviewEngineeringInquiry(
              { mode: "ENGINEERING_INQUIRY", inquiry: item.q[0], followUp: item.q[1] },
              undefined,
              () => passage,
            ).result;
            answer =
              audience === "OWNER"
                ? [g.title, g.detail, g.question, ...(g.nextChecks ?? [])].join(" ")
                : [shop.answer, shop.explanation, ...("nextChecks" in shop ? shop.nextChecks ?? [] : [])].join(" ");
            if (
              arm !== "A" && !(audience === "OWNER" && passage?.operatingPrinciple && g.sources.some(s => s.href === passage.source.href)) &&
              (audience === "OWNER" ||
                shop.disposition === "ABSTAIN" ||
                hasOutstandingCalculation(item.q, shop.answer ?? ""))
            ) {
              const run =
                audience === "OWNER"
                  ? await runConsumerMechanicReasoning(
                      { organizationId: org, actorUserId: user, idempotencyKey: randomUUID() },
                      item.q,
                    )
                  : await runShopEngineeringInquiry(principal, item.q, "local-model", randomUUID());
              if (run) {
                const result = JSON.parse(JSON.stringify(run.result));
                calls = run.providerRequests;
                input = run.promptTokens ?? 0;
                output = run.completionTokens ?? 0;
                if (result.decision === "REASONED")
                  answer = [
                    result.guidance.title,
                    result.guidance.detail,
                    ...(result.guidance.nextChecks ?? []),
                  ].join(" ");
                mode = result.reasoningTrace?.mode ?? result.decision;
                retrievalOperations = result.reasoningTrace?.retrievalOperations ?? null;
                tools = result.reasoningTrace?.calculations?.length ?? 0;
                ids = result.reasoningTrace?.retrieved?.map((x: { id: string }) => x.id) ?? [];
              }
            }
            const directEvidence = audience === "OWNER" ? g.sources : shop.sources;
            if (!calls && passage?.assertionId && directEvidence?.some(s => s.href === passage.source.href)) {
              mode = "PUBLISHED_PASSAGE";
              ids = [passage.assertionId];
            }
          }
          retrievalOperations = (retrievalOperations ?? 0) + telemetry.queries;
          rows.push({
            arm,
            audience,
            domain: item.domain,
            source: item.source,
            answer,
            mode,
            pass: item.expect.test(answer) && (!item.also || item.also.test(answer)) && !prohibited.get(item.domain)?.test(answer),
            calls,
            input,
            output,
            tools,
            retrieved: ids,
            retrievalOperations,
            ms: Math.round(performance.now() - start),
          });
        }
    console.log(
      JSON.stringify({
        version: panelSha256 ? "sealed-workshop-panel-1" : process.argv.includes("--followups") ? "fresh-workshop-followups-1" : "workshop-ablation-2",
        panelSha256,
        applicationCommit: process.env.QUALIFICATION_APPLICATION_COMMIT,
        model: "Apple SystemLanguageModel",
        grading: "Automated answer key; no technician validation",
        meteredSpend: 0,
        rows,
      }),
    );
  } finally {
    globalThis.fetch = original;
    await prisma.enterpriseOrganization.deleteMany({ where: { id: org } });
    await prisma.user.deleteMany({ where: { id: user } });
    await prisma.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
