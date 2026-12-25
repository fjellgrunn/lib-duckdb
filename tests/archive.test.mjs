import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DuckDBInstance } from "@duckdb/node-api";
import {
  Duplicate,
  DuckArchive,
  InvalidStorage,
  MissingEdition,
  StoreCodec,
} from "@fjell/lib-duckdb";
const read = (name) =>
  JSON.parse(
    readFileSync(new URL(`../fixtures/${name}.json`, import.meta.url)),
  );
const domain = read("ledger");
const rows = read("ledger-items");
const entry = rows[2],
  parent = rows[1].key;
const archive = (db, scope = "Trial") =>
  new DuckArchive(db, new StoreCodec(domain, scope));

async function lab(t) {
  const db = await DuckDBInstance.create(":memory:", { threads: "2" });
  const a = archive(db);
  t.after(() => db.closeSync());
  await a.initialize();
  return { db, a };
}
async function run(db, sql) {
  const c = await db.connect();
  try {
    (await c.run(sql)).closeSync();
  } finally {
    c.closeSync();
  }
}

test("a fixed edition can be reopened by a read-only file consumer", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "fjell-test-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const path = join(dir, "lab.duckdb");
  const data = structuredClone(rows);
  const db = await DuckDBInstance.create(path);
  try {
    const a = archive(db);
    await a.initialize();
    await a.initialize();
    const pending = a.capture("November", data.reverse());
    data[0].name = "changed after write began";
    await pending;
    await assert.rejects(a.capture("November", []), Duplicate);
    await a.capture("november", []);
    await archive(db, "trial").capture("November", []);
  } finally {
    db.closeSync();
  }
  const next = await DuckDBInstance.create(path, { access_mode: "READ_ONLY" });
  try {
    const a = archive(next);
    const edition = await a.at("November");
    assert.equal(edition.name, "November");
    assert.equal(edition.size, 5);
    assert.equal(await edition.verify(), 5);
    assert.deepEqual(
      await Promise.all(rows.map((r) => edition.get(r.key))),
      rows,
    );
    assert.equal(await edition.get({ ...entry.key, pk: 2 }), null);
    assert.deepEqual(await edition.children("entry", parent), rows.slice(2, 4));
    assert.deepEqual(await edition.children("account", null), rows.slice(0, 1));
    assert.deepEqual(
      await edition.children("entry", parent, 1, 1),
      rows.slice(3, 4),
    );
    assert.equal(await edition.total("entry", parent, "amountMinor"), -3550);
    assert.equal(
      await edition.total("entry", { ...parent, pk: "other" }, "amountMinor"),
      0,
    );
    assert.equal(await (await a.at("november")).verify(), 0);
    assert.equal(
      await (await archive(next, "trial").at("November")).get(entry.key),
      null,
    );
    await assert.rejects(a.at("never"), MissingEdition);
    await assert.rejects(edition.children("entry", null), InvalidStorage);
    await assert.rejects(edition.children("entry", parent, 0), InvalidStorage);
    for (const field of ["category", "missing", "amountMinor.x"])
      await assert.rejects(
        edition.total("entry", parent, field),
        InvalidStorage,
      );
  } finally {
    next.closeSync();
  }
});

test("a closed capture includes every parent and independent reference", async (t) => {
  const { a } = await lab(t);
  for (const data of [rows.slice(1), rows.slice(0, -1), [...rows, rows[0]]])
    await assert.rejects(a.capture("try", data));
  await assert.rejects(a.at("try"), MissingEdition);
  await assert.rejects(a.capture("a:b", []), InvalidStorage);
  await a.capture("try", []);
  await assert.rejects(a.capture("try", rows), Duplicate);
  assert.equal(await (await a.at("try")).verify(), 0);
});

test("a partial write failure rolls back both header and rows", async (t) => {
  const { db, a } = await lab(t);
  await run(db, "CREATE UNIQUE INDEX one_kind ON fjell_s1_items(kind)");
  await assert.rejects(a.capture("fail", rows), /constraint|duplicate/i);
  await assert.rejects(a.at("fail"), MissingEdition);
  await run(db, "DROP INDEX one_kind");
  await a.capture("fail", rows);
  assert.equal(await (await a.at("fail")).verify(), 5);
});

test("mixed units or loss of precision fail before returning a sum", async (t) => {
  const { a } = await lab(t);
  for (const [i, change] of [
    { amountMinor: Number.MIN_SAFE_INTEGER },
    { currency: "EUR" },
    { currency: "usd" },
  ].entries()) {
    const data = structuredClone(rows);
    Object.assign(data[2], change);
    await a.capture("limits" + i, data);
    const s = await a.at("limits" + i);
    assert.equal(await s.verify(), 5);
    await assert.rejects(
      s.total("entry", parent, "amountMinor"),
      InvalidStorage,
    );
  }
});

test("damaged and incomplete editions cannot provide a trusted answer", async (t) => {
  const { a, db } = await lab(t);
  await a.capture("test", rows);
  const saved = await a.at("test");
  await run(db, "UPDATE fjell_s1_items SET checksum='bad' WHERE kind='entry'");
  await assert.rejects(saved.get(entry.key), InvalidStorage);
  await assert.rejects(
    saved.total("entry", parent, "amountMinor"),
    InvalidStorage,
  );
  await run(db, "DELETE FROM fjell_s1_items WHERE kind='entry'");
  await assert.rejects(saved.verify(), InvalidStorage);
  await assert.rejects(
    saved.total("entry", parent, "amountMinor"),
    InvalidStorage,
  );
});

test("one of three racing publications wins, without mixing the payloads", async (t) => {
  const { a } = await lab(t);
  const results = await Promise.allSettled(
    [0, 1, 2].map(async (i) => {
      const data = structuredClone(rows);
      data[2].category = "attempt" + i;
      await a.capture("shared", data);
      return data[2];
    }),
  );
  const winners = results.filter((r) => r.status === "fulfilled");
  assert.equal(winners.length, 1);
  for (const r of results.filter((r) => r.status === "rejected"))
    assert.match(
      r.reason.message,
      /duplicate|constraint|conflict|transaction/i,
    );
  const saved = await a.at("shared");
  assert.equal(await saved.verify(), 5);
  assert.deepEqual(await saved.get(entry.key), winners[0].value);
});
