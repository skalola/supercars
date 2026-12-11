import { execFile } from "node:child_process";
import { closeSync, openSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";

const sqlite = promisify(execFile);
export const value = text => text == null ? "NULL" : `CAST(X'${Buffer.from(text).toString("hex")}' AS TEXT)`;

export async function openDemoDatabase(file, name) {
  const directory = file ? null : await mkdtemp(join(tmpdir(), `scd-${name}-`));
  const databasePath = file ? resolve(file) : join(directory, `${name}.sqlite`);
  const close = async () => { if (directory) await rm(directory, { recursive: true, force: true }); };
  const query = async sql => {
    const { stdout } = await sqlite("sqlite3", ["-batch", "-bail", "-json", "-cmd", ".timeout 1000", "-cmd", "PRAGMA foreign_keys=ON", databasePath, sql],
      { timeout: 2500, maxBuffer: 32_768 });
    return stdout.trim() ? JSON.parse(stdout) : [];
  };
  try {
    closeSync(openSync(databasePath, "a", 0o600));
  } catch (error) {
    await close();
    throw error;
  }
  return { query, close };
}
