import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DuckDBInstance } from "@duckdb/node-api";
import { DuckDBDecisionStore } from "@fjell/lib-duckdb/decisions";

export async function fixture(t, _dialect, run) {
  const root = run?.dir ?? (await mkdtemp(join(tmpdir(), "fjell-editions-")));
  let db;
  t.after(async () => {
    db?.closeSync();
    if (!run) await rm(root, { recursive: true, force: true });
  });
  async function open() {
    db?.closeSync();
    db = await DuckDBInstance.create(join(root, "decisions.db"), { threads: "2" });
    return new DuckDBDecisionStore(db);
  }
  const store = await open();
  await store.install();
  return { store, reopen: open };
}
