// Run both application paths with identical prompts. Only the retrieved passage varies.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import corpus from "../data/mechanic-manuals/tm-9-8000.json";
import { ARMY_MANUAL_URL, findArmyManualPassage } from "../modules/mechanic-intelligence/infrastructure/army-manual-retrieval";
import { probeMechanicAgents } from "./probe-mechanic-agents";

const [formPath, destination] = process.argv.slice(2);
const raw = readFileSync(formPath);
const digest = (v: string | Buffer) => createHash("sha256").update(v).digest("hex");
type Item = {subject: string; question: string; page: number; section: string; passageHash: string; criterion: string; checks: string[]};
const items: Item[] = JSON.parse(raw.toString());
if (items.map(x => x.subject).join() !== "A1,A2,A3,A4,A5,A6,A7,A8") throw Error("Expected all eight subjects");
const results = items.map(item => {
  const row = corpus.find(([page, section, , text]) => page === item.page && section === item.section && digest(String(text)) === item.passageHash);
  if (!row) throw Error("Missing pinned passage");
  const supplied = { heading: String(row[2]), text: String(row[3]), source: { label: `TM 9-8000 (1985, Change 1), §${row[1]}, PDF p. ${row[0]}`, href: ARMY_MANUAL_URL + "#page=" + row[0] } };
  const arms = ([["normal", findArmyManualPassage], ["supplied", () => supplied]] as const).map(([name, search]) => {
    const traces: string[] = [];
    const replies = probeMechanicAgents(item.question, q => {
      const passage = search(q);
      traces.push(passage ? digest(passage.text) : "NO_HIT");
      return passage;
    });
    const grades = (["owner", "partner"] as const).map(role => [role, item.checks.every(pattern => new RegExp(pattern, "i").test(replies[role].text))]);
    return [name, { traces, grades: Object.fromEntries(grades), replies }];
  });
  return { subject: item.subject, ...Object.fromEntries(arms) };
});
writeFileSync(destination, JSON.stringify({ formHash: digest(raw), capturedAt: new Date().toISOString(), results }, null, 2) + "\n", { flag: "wx" });
