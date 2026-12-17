// Development replay. For a privately graded owner form use ase-owner-evaluation.
import { readFileSync, writeFileSync } from "node:fs";
import { captureFirstReplies } from "./ase-blind-form";

const [input, receipt] = process.argv.slice(2);
if (!input || !receipt || process.argv.length !== 4)
  throw Error("Supply a questions file and a new receipt path.");
writeFileSync(receipt, JSON.stringify(captureFirstReplies(readFileSync(input)), null, 2) + "\n", {
  flag: "wx",
  mode: 0o600,
});
