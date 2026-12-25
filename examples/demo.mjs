import { readFileSync } from "node:fs";
import { DuckDBInstance } from "@duckdb/node-api";
import { DuckArchive, StoreCodec } from "@fjell/lib-duckdb";
const read = (name) =>
  JSON.parse(
    readFileSync(new URL(`../fixtures/${name}.json`, import.meta.url)),
  );
const codec = new StoreCodec(read("ledger"), "demo");
const rows = read("ledger-items");
const db = await DuckDBInstance.create(":memory:");
try {
  const archive = new DuckArchive(db, codec);
  await archive.initialize();
  await archive.capture("november", rows);
  const saved = await archive.at("november");
  const total = await saved.total("entry", rows[1].key, "amountMinor");
  console.log(
    JSON.stringify({ rows: await saved.verify(), amountMinor: total }),
  );
} finally {
  db.closeSync();
}
