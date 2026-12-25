# Working on lib-duckdb

What did the November report say before a correction arrived? DuckArchive records a complete set of Items under a new edition name. A later correction can be captured separately. The previous answer stays reproducible, with its full keys and relationships available for inspection.

## Decide before coding

Choose a named, immutable edition for an audit sample, replay or point-in-time summary. Capture checks every required parent and reference before publication. A reader supports point lookups and direct-child pages. The public API exposes no replace or delete.

Live edits, continuous replication, multi-process writes and untrusted uploads are outside this adapter. Use a transactional store for operational data and capture an authorized, consistent export for reporting.

1. Identify the authorized scope, kind, ID type, complete nearest-parent-first path and required operations. A role or label from a URL is insufficient to authorize a read.
2. Read [the runnable example](examples/demo.mjs) and [playbooks](docs/playbooks.md). Reproduce the smallest relevant case with synthetic data.
3. Add the missing test first. Keep versioned fixtures and existing consumers working. A change to stored bytes needs a new format, a compatibility reader and a reviewed migration.
4. Test the public interface and an error path. Do not turn a missing feature into a quiet fallback. Leave real user records, production environments and release tags alone.
5. Report the revision, runtime, commands, failures, evidence and limits. Keep credentials, full records and physical keys out of logs.

## Verify here

Use Node.js 22.14+ or 24. The demo runs in a private in-memory DuckDB database. The driver uses native binaries. The example and tests use synthetic data.

```sh
npm ci && npm test && npm run example && npm pack --dry-run
```

The November edition contains five Items. Two entries in the same statement sum to −3550 USD minor units. Neither the account nor the merchant contributes to the sum.

The tests cover trusted local DuckDB 2.0.1 files and concurrent connections inside one process. They cannot certify another file version or the business meaning of a numeric field. Use read-only mode for completed editions.
