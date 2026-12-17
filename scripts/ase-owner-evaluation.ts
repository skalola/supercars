// Local, human-graded A1–A8 evaluation. The run command reads only the questions and the seal.
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, linkSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { captureFirstReplies, readQuestions, sha256, subjects } from "./ase-blind-form";

const hash = z.string().regex(/^[a-f0-9]{64}$/);
const points = z.number().int().min(1).max(8);
const sealSchema = z.strictObject({
  version: z.literal(1),
  formSha256: hash,
  keySha256: hash,
  candidateSha256: hash,
  frozenAt: z.iso.datetime(),
  minimum: z.strictObject({ owner: points, partner: points }),
});
const mark = z.union([z.literal(0), z.literal(1)]);
const gradesSchema = z.strictObject({
  receiptSha256: hash,
  marks: z.record(z.enum(subjects), z.strictObject({ owner: mark, partner: mark })),
});
const templateMarker = "[Write your criterion here]";
const json = (x: unknown) => JSON.stringify(x, null, 2) + "\n";
function save(path: string, bytes: string) {
  const temp = join(dirname(path), "." + randomUUID() + ".tmp");
  writeFileSync(temp, bytes, { flag: "wx", mode: 0o600 });
  try {
    linkSync(temp, path);
  } finally {
    unlinkSync(temp);
  }
}
function candidate(root: string) {
  const files = execFileSync(
    "git",
    [
      "-c",
      "core.fsmonitor=false",
      "ls-files",
      "-z",
      "--cached",
      "--others",
      "--exclude-standard",
      "--",
      "modules",
      "lib",
      "scripts/ase-blind-form.ts",
      "scripts/ase-owner-evaluation.ts",
      "scripts/probe-mechanic-agents.ts",
      "package.json",
      "package-lock.json",
      "tsconfig.json",
      "data/mechanic-manuals",
    ],
    { cwd: root, encoding: "utf8" },
  )
    .split("\0")
    .filter(Boolean);
  const paths = [...new Set([...files, "data/mechanic-manuals/tm-9-8000.json"])].sort();
  return sha256(
    JSON.stringify(
      paths.filter((p) => existsSync(join(root, p))).map((p) => [p, sha256(readFileSync(join(root, p)))]),
    ),
  );
}
function worksheet(questions: ReturnType<typeof readQuestions>) {
  return (
    "# Private Form grading worksheet\n\nGive one point per acceptable first reply. Enter each minimum as an integer from 1 through 8.\n\nOwner minimum: __/8\nPartner minimum: __/8\n\n" +
    questions
      .map((q) => "## " + q.subject + "\n\n" + q.inquiry + "\n\nFull-credit criterion:\n" + templateMarker)
      .join("\n\n") +
    "\n"
  );
}
function readMinimum(key: string, profile: string) {
  const matches = [...key.matchAll(new RegExp("^" + profile + " minimum: ([1-8])/8$", "gm"))];
  if (matches.length !== 1) throw Error("Enter one " + profile + " minimum from 1 through 8.");
  return Number(matches[0][1]);
}
function validateKey(key: string, questions: ReturnType<typeof readQuestions>) {
  const lines = key.replace(/\r\n/g, "\n");
  const blocks = lines.split(/^## (A[1-8])$/m);
  if (blocks.length !== 17 || lines.includes(templateMarker))
    throw Error("Complete a private criterion for each of A1 through A8.");
  const seen = new Set<string>();
  for (let i = 1; i < blocks.length; i += 2) {
    const subject = blocks[i],
      parts = blocks[i + 1].trim().split("\n\nFull-credit criterion:\n");
    if (
      seen.has(subject) ||
      parts.length !== 2 ||
      parts[0] !== questions.find((q) => q.subject === subject)?.inquiry ||
      !parts[1].trim()
    )
      throw Error("Check the question and full-credit criterion for " + subject);
    seen.add(subject);
  }
  return { owner: readMinimum(lines, "Owner"), partner: readMinimum(lines, "Partner") };
}

export function ownerEvaluation(command: string, formPath: string, directory: string, root: string) {
  const form = readFileSync(formPath),
    questions = readQuestions(form);
  const path = (name: string) => join(directory, name);
  const key = path("private-key.md"),
    seal = path("seal.json"),
    receipt = path("first-replies.json"),
    grades = path("private-marks.json");
  if (command === "prepare") {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    save(key, worksheet(questions));
    return "Prepared private-key.md";
  }
  if (command === "seal") {
    const bytes = readFileSync(key),
      minimum = validateKey(bytes.toString("utf8"), questions);
    save(
      seal,
      json({
        version: 1,
        formSha256: sha256(form),
        keySha256: sha256(bytes),
        candidateSha256: candidate(root),
        minimum,
        frozenAt: new Date().toISOString(),
      }),
    );
    return "Sealed key, thresholds, questions and candidate";
  }
  const sealBytes = readFileSync(seal),
    frozen = sealSchema.parse(JSON.parse(sealBytes.toString("utf8")));
  if (sha256(form) !== frozen.formSha256) throw Error("Questions differ from the frozen form.");
  if (command === "run") {
    if (existsSync(receipt)) throw Error("First replies already exist.");
    if (candidate(root) !== frozen.candidateSha256)
      throw Error("Candidate differs from the frozen implementation.");
    // Claim this first attempt before inference. An interrupted attempt stays visible for human review.
    save(
      path("capture-started.json"),
      json({ sealSha256: sha256(sealBytes), startedAt: new Date().toISOString() }),
    );
    const result = captureFirstReplies(form);
    save(
      receipt,
      json({
        ...result,
        sealSha256: sha256(sealBytes),
        candidateSha256: frozen.candidateSha256,
        execution: "LOCAL_DETERMINISTIC_OWNER_AND_PARTNER",
        providerRequests: 0,
      }),
    );
    return "Captured both first replies for all eight subjects";
  }
  const bytes = readFileSync(receipt),
    run = JSON.parse(bytes.toString("utf8"));
  if (
    run.sealSha256 !== sha256(sealBytes) ||
    run.formSha256 !== frozen.formSha256 ||
    run.candidateSha256 !== frozen.candidateSha256
  )
    throw Error("First replies do not match the seal.");
  if (command === "marks") {
    save(
      grades,
      json({
        receiptSha256: sha256(bytes),
        marks: Object.fromEntries(subjects.map((s) => [s, { owner: null, partner: null }])),
      }),
    );
    return "Prepared private-marks.json";
  }
  if (command !== "score") throw Error("Unknown command");
  if (sha256(readFileSync(key)) !== frozen.keySha256) throw Error("Private key differs from the sealed key.");
  const marked = gradesSchema.parse(JSON.parse(readFileSync(grades, "utf8")));
  if (marked.receiptSha256 !== sha256(bytes)) throw Error("Grades belong to different first replies.");
  const results = (["owner", "partner"] as const).map((agent) => {
    const correct = subjects.reduce((n, s) => n + marked.marks[s][agent], 0);
    return {
      agent,
      correct,
      total: 8,
      minimum: frozen.minimum[agent],
      passed: correct >= frozen.minimum[agent],
      missed: subjects.filter((s) => marked.marks[s][agent] === 0),
    };
  });
  save(
    path("score.json"),
    json({ formSha256: frozen.formSha256, sealSha256: sha256(sealBytes), receiptSha256: sha256(bytes), results }),
  );
  return json(results);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, form, directory, ...extra] = process.argv.slice(2);
  if (!["prepare", "seal", "run", "marks", "score"].includes(command) || !form || !directory || extra.length)
    throw Error("Usage: ase-owner-evaluation.ts prepare|seal|run|marks|score QUESTIONS.json PRIVATE_DIRECTORY");
  console.log(ownerEvaluation(command, form, directory, fileURLToPath(new URL("..", import.meta.url))));
}
