// Offline ablation. The published product never imports these exercise passages.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  applyCognitiveSelection,
  prepareCognitiveSelection,
} from "@/modules/mechanic-intelligence/domain/cognitive-investigation";
import { presentEngineeringInquiry } from "@/modules/mechanic-intelligence/domain/cognitive-guidance";

const [folder, binary] = process.argv.slice(2);
const bytes = readFileSync(resolve(folder, "questions.json"));
const seal = JSON.parse(readFileSync(resolve(folder, "seal.json"), "utf8"));
const sha = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
if (sha(bytes) !== seal.questionsSha256) throw Error("Form changed");
const form: { domain: string; question: string; reference: string }[] = JSON.parse(bytes.toString());
for (const arm of ["empty", "direct"])
  for (const audience of ["OWNER", "SHOP"] as const)
    for (const item of form) {
      const observations = [item.question];
      const passages =
        arm === "direct"
          ? [
              {
                text: item.reference,
                source: {
                  label: "Original exercise reference",
                  href: "urn:supercardash:exercise:" + item.domain,
                },
              },
            ]
          : [];
      const prompt = prepareCognitiveSelection(observations, passages, audience);
      const { raw, ...telemetry } = JSON.parse(
        execFileSync(binary, [], { input: JSON.stringify(prompt) + "\n", encoding: "utf8", timeout: 90000 }),
      );
      const selection = JSON.parse(raw);
      const plan = applyCognitiveSelection(observations, selection, passages, audience);
      const presented = plan && presentEngineeringInquiry(plan, "UNDETERMINED", observations);
      console.log(
        JSON.stringify({
          arm,
          audience,
          domain: item.domain,
          promptSha256: sha(JSON.stringify(prompt)),
          ...telemetry,
          selectedPassage: selection.passage,
          decision: presented ? "REASONED" : "INVALID_PLAN",
          guidance: presented?.guidance,
          calculations: presented?.trace.calculations,
        }),
      );
    }
