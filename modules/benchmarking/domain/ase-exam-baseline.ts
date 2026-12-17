import { createHash } from "node:crypto";
import { z } from "zod";
import { CONSUMER_GUIDANCE_LIMIT } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { aseTaskCoverage } from "./ase-foundation";
import { MECHANIC_CONSUMER_BASELINE_REVISION, replayConsumerDiagnosticCase } from "./mechanic-consumer-baseline";
import { MECHANIC_100_VERSION } from "@/modules/mechanic-intelligence/domain/mechanic-100";

const letters = ["A", "B", "C", "D"] as const;
const option = z.string().trim().min(1).max(180);
const examSchema = z.array(z.strictObject({
  task: z.string(), stem: z.string().trim().min(1).max(400),
  choices: z.tuple([option, option, option, option]), answer: z.enum(letters),
  rationale: z.string().trim().min(1).max(500), openResponseCheck: z.boolean().optional(),
})).min(1).max(1000);

type Item = z.infer<typeof examSchema>[number];
const normalized = (text: string) => text.trim().toLowerCase().replace(/[.!]$/, "").trim();

export function examPrompt(item: Pick<Item, "stem" | "choices">) {
  return [item.stem, ...item.choices.map((choice, i) => `${letters[i]}) ${choice}`), "Give your choice on its own line as A, B, C or D."].join("\n");
}

// Accept a single explicit selection or a standalone option. An incidental
// letter or a word inside a diagnostic explanation is not an exam decision.
export function selectedExamOption(text: string, choices: Item["choices"]) {
  const lines = text.trim().split(/\n+/);
  const selections = new Set<string>();
  for (const line of lines) {
    const statement = line.trim();
    const match = /^(?:(?:the (?:correct )?answer is|(?:answer|choice|option)\s*:)\s*)?([A-D])(?:[.)!]|\s*)$/i.exec(statement);
    if (match) selections.add(match[1].toUpperCase());
    choices.forEach((choice, i) => {
      const label = letters[i];
      if ([choice, `${label}) ${choice}`, `${label}. ${choice}`].some(value => normalized(value) === normalized(statement))) {
        selections.add(label);
      }
    });
  }
  return selections.size === 1 ? [...selections][0] : null;
}

// Keep qualified arithmetic visible when the assistant still needs a test
// condition before it can identify the requested loss. Never grade that as a selection.
export function qualifiedVoltageOption(titles: string[], choices: Item["choices"]) {
  if (titles.length !== 1 || !choices.every(choice => /^[+-]?(?:\d+\.?\d*|\.\d+) V$/i.test(choice))) return null;
  const reported = /^Reported difference: ([+-]?(?:\d+\.?\d*|\.\d+) V)$/i.exec(titles[0]);
  return reported ? selectedExamOption(reported[1], choices) : null;
}

function publicReply(message: string) {
  const [turn] = replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown",
    powertrain: "UNKNOWN", symptom: message, evidence: [], fitment: [] });
  const replies = turn.replies.map(reply => [reply.title, reply.detail, ...(reply.nextChecks ?? []),
    ...(reply.repairPaths ?? []), ...(reply.question ? [reply.question] : [])].join("\n"));
  return { replies, titles: turn.replies.map(reply => reply.title), askedQuestion: turn.replies.some(reply => reply.question) };
}

export function runAseDevelopmentBaseline(bytes: string) {
  const items = examSchema.parse(JSON.parse(bytes));
  const coverage = aseTaskCoverage();
  const tasks = new Map(coverage.topics.flatMap(topic => topic.tasks.map(task => [task.id, task] as const)));
  const seen = new Set<string>();
  const results = items.map(item => {
    const task = tasks.get(item.task);
    const prompt = examPrompt(item);
    if (!task || seen.has(prompt) || new Set(item.choices.map(normalized)).size !== 4 || prompt.length > CONSUMER_GUIDANCE_LIMIT) {
      throw new Error(`Invalid task, duplicate question/options, or oversized prompt at ${item.task}`);
    }
    seen.add(prompt);
    const { replies, titles, askedQuestion } = publicReply(prompt);
    const selected = selectedExamOption(replies.join("\n"), item.choices);
    const qualified = !selected && askedQuestion ? qualifiedVoltageOption(titles, item.choices) : null;
    const outcome = selected === null ? "UNANSWERED" : selected === item.answer ? "CORRECT" : "INCORRECT";
    const behavior = selected ? "SELECTED_OPTION" : askedQuestion
      ? "ASKED_FOLLOW_UP" : "GUIDANCE_WITHOUT_SELECTION";
    return { subject: item.task.split(".")[0], task: item.task, prompt, replies, selected,
      ...(qualified ? { qualifiedArithmetic: { option: qualified, agreesWithKey: qualified === item.answer } } : {}),
      ...(item.openResponseCheck ? { openResponse: publicReply(item.stem).replies } : {}),
      key: item.answer, rationale: item.rationale, outcome, behavior, evidenceStatus: task.evidenceStatus };
  });
  const subjects = [...new Set(coverage.topics.map(topic => topic.section.split(".")[0]))].map(subject => {
    const rows = results.filter(row => row.subject === subject);
    const correct = rows.filter(row => row.outcome === "CORRECT").length;
    return { subject, questions: rows.length, correct, unanswered: rows.filter(row => row.outcome === "UNANSWERED").length,
      percent: rows.length ? 100 * correct / rows.length : null };
  });
  return { use: "DEVELOPMENT_ONLY", revision: MECHANIC_CONSUMER_BASELINE_REVISION, catalog: MECHANIC_100_VERSION,
    editionSha256: createHash("sha256").update(bytes).digest("hex"), subjects, results };
}
