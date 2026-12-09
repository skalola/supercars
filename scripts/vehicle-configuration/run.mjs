import { readFileSync, writeFileSync } from "node:fs";
import { configurationAtRevision, currentConfiguration, importConfiguration, reviseConfiguration } from "./configuration.mjs";

const [command, input, output, change] = process.argv.slice(2);
const read = path => JSON.parse(readFileSync(path, "utf8"));
try {
  if (command === "show" && input && !change) {
    const journal = read(input);
    const view = output ? configurationAtRevision(journal, Number(output)) : currentConfiguration(journal);
    console.log(JSON.stringify(view, null, 2));
  } else if ((command === "import" || command === "revise") && input && output && (command !== "revise" || change)) {
    const journal = command === "import" ? importConfiguration(read(input)) : reviseConfiguration(read(input), read(change));
    writeFileSync(output, JSON.stringify(journal, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  } else {
    throw new Error("Usage: run.mjs import <records> <journal> | revise <journal> <new-journal> <reviewed-change> | show <journal> [revision]");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
