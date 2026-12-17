import { createHash } from "node:crypto";
import { z } from "zod";
import { MECHANIC_CONSUMER_BASELINE_REVISION } from "../modules/benchmarking/domain/mechanic-consumer-baseline";
import { CONSUMER_GUIDANCE_LIMIT } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { probeMechanicAgents } from "./probe-mechanic-agents";

export const subjects = ["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8"] as const;
export const sha256 = (value: Buffer | string) => createHash("sha256").update(value).digest("hex");
export function readQuestions(bytes: Buffer) {
  const item = z.strictObject({
    subject: z.enum(subjects),
    inquiry: z.string().trim().min(1).max(CONSUMER_GUIDANCE_LIMIT),
  });
  const form = z
    .array(item)
    .length(8)
    .parse(JSON.parse(bytes.toString("utf8")));
  if (new Set(form.map((i) => i.subject)).size !== 8)
    throw Error("Each subject from A1 through A8 must appear once.");
  if (new Set(form.map((i) => i.inquiry)).size !== 8) throw Error("Supply a distinct inquiry for each subject.");
  return form;
}
export function captureFirstReplies(bytes: Buffer) {
  const results = readQuestions(bytes).map(({ subject, inquiry }) => ({
    subject,
    inquiry,
    ...probeMechanicAgents(inquiry),
  }));
  return {
    revision: MECHANIC_CONSUMER_BASELINE_REVISION,
    formSha256: sha256(bytes),
    capturedAt: new Date().toISOString(),
    results,
  };
}
