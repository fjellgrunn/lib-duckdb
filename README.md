[![Fjell · TypeScript · DuckDB](docs/cover.jpg)](https://getfjell.com/)

# Fjell DuckDB for TypeScript

**What did the November report say before a correction arrived?** DuckArchive records a complete set of Items under a new edition name. A later correction can be captured separately. The previous answer stays reproducible, with its full keys and relationships available for inspection.

[Runnable example](examples/demo.mjs) · [Agent instructions](AGENTS.md) · [Playbooks](docs/playbooks.md) · [Fjell field guide](https://getfjell.com/)

## Run the example

This is a v0.1.0 source project. Start in a clean checkout with Node.js 22.14+ or 24.
The demo runs in a private in-memory DuckDB database. The driver uses native binaries. The example and tests use synthetic data.

```sh
npm ci && npm run example
```

The November edition contains five Items. Two entries in the same statement sum to −3550 USD minor units. Neither the account nor the merchant contributes to the sum.

```js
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
```

## When to use it

Choose a named, immutable edition for an audit sample, replay or point-in-time summary. Capture checks every required parent and reference before publication. A reader supports point lookups and direct-child pages. The public API exposes no replace or delete.

Live edits, continuous replication, multi-process writes and untrusted uploads are outside this adapter. Use a transactional store for operational data and capture an authorized, consistent export for reporting.

## How a capture works

1. Construct the [codec](https://github.com/fjellgrunn/store-codec) from a trusted domain and authorized scope. Initialize the two tables in a new, application-owned database. Use a trusted file and ordinary binary collation.
2. Pass a fresh name and the complete export to `capture`. An edition name follows the same label rules as a scope. The header in `fjell_s1_editions` reserves that name, even for an empty capture. One transaction publishes both the header and `fjell_s1_items` rows.
3. Call `at` to select an edition. A missing edition fails. A missing key inside an existing edition returns absence. Use `verify` to recheck the row count, each row’s checksum and coordinate, and the complete reference graph.
4. Use `children` for one parent in binary token order, with a limit of 1–1000 and offset of 0–1,000,000. Pass a null or absent parent for primary Items.
5. Call `total` with a required integer field. DuckDB queries the selected kind and parent using bound parameters, checks the count and selected row checksums, and returns an exact safe integer. It returns zero for an empty group. Different `currency` values in the selected group cause an error. Every captured row counts, including a row with a deletion timestamp. Define inclusion and unit policy in your export and reconcile with the source.

Two racing publications of the same name cannot both commit. A duplicate known at insertion is reported as a duplicate. A write race may also produce a native transaction or constraint error. After a failure, reopen the edition and verify the **whole** expected result before calling it an idempotent retry.

Checksums detect accidental edits. An operator with write access can change the data and recompute checksums. Enforce access outside the file, and validate the complete edition after a transfer. Reads of a completed file can use DuckDB read-only mode. The in-memory snapshot validation requires room for the export. Document this cost before expanding the domain.

The caller supplies a DuckDBInstance. Each operation creates and closes its own connection. Await all work before calling `closeSync` on the instance.

## Verify a change

```sh
npm ci && npm test && npm run example && npm pack --dry-run
```

Use the pinned revisions in this repository. See the [playbooks](docs/playbooks.md)
for failure cases and the [Apache 2.0 license](LICENSE) for terms.
