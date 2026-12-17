import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { z } from "zod";
import {
  applyCognitiveSelection,
  prepareCognitiveSelection,
} from "../../modules/mechanic-intelligence/domain/cognitive-investigation";
import { prepareVehicleReasoning } from "../../modules/intelligence-orchestration/application/reason-about-vehicle";
import { MECHANIC_GENERAL_PROFILES } from "../../modules/mechanic-intelligence/domain/assistant-profiles";

// Isolated inference. Input is a JSON array of [audience, ...observations]; no network or database access.
const [, , file, executable] = process.argv;
if (!file || !executable) throw Error("Usage: run-cognitive.ts <inquiries.json> <compiled cognitive-model.swift>");
const inquiries = z
  .array(z.tuple([z.enum(["OWNER", "SHOP"]), z.string().min(1).max(500)]).rest(z.string().min(1).max(500)))
  .min(1)
  .max(32)
  .parse(JSON.parse(readFileSync(file, "utf8")));
for (const [audience, ...messages] of inquiries) {
  const { input } = prepareVehicleReasoning(
    messages,
    {
      profile: MECHANIC_GENERAL_PROFILES[audience === "OWNER" ? "CONSUMER" : "SERVICE_SHOP"],
      intent: "DIAGNOSIS",
      grants: ["ASSESS_SYMPTOM"],
    },
    [],
    new Date(),
    true,
  );
  if (!input?.cognitive) {
    console.log(JSON.stringify({ audience, decision: "EXISTING_GUIDANCE", providerCalls: 0 }));
    continue;
  }
  const prompt = prepareCognitiveSelection(input.observations, [], audience);
  const run = spawnSync(executable, [], {
    input: JSON.stringify(prompt) + "\n",
    encoding: "utf8",
    timeout: 120000,
  });
  if (run.status !== 0) throw Error(run.error?.message ?? run.stderr);
  const { raw, ...receipt } = JSON.parse(run.stdout);
  const result = applyCognitiveSelection(input.observations, JSON.parse(raw), [], audience);
  console.log(
    JSON.stringify({
      audience,
      providerCalls: 1,
      ...receipt,
      ...(!result?{rejectedPlan:JSON.parse(raw)}:{}),
      decision: result ? "REASONED" : "INVALID_PLAN",
      result: result && {
        finding: result.finding,
        conflict: result.conflict,
        hypothesis: result.conditional,
        prediction: result.prediction,
        method: result.method,
        check: result.check,
      },
    }),
  );
}
