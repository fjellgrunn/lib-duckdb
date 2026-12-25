# DuckDB playbooks · TypeScript

## Choose the boundary

What did the November report say before a correction arrived? DuckArchive records a complete set of Items under a new edition name. A later correction can be captured separately. The previous answer stays reproducible, with its full keys and relationships available for inspection.

Live edits, continuous replication, multi-process writes and untrusted uploads are outside this adapter. Use a transactional store for operational data and capture an authorized, consistent export for reporting.

## Reproduce a reported discrepancy

1. Start from an authorized source snapshot. In the synthetic ledger, account acct-7 owns statement 2026-11. Entries zero and one contribute −1250 and −2300. Their shared merchant has its own identity.
2. Initialize an isolated database and capture the original export as `november`. Reopen it, verify five Items, fetch entry zero and compare the sum against −3550.
3. Change the first amount to −1050 in a new export. Capture `corrected` and compare −3350 with the original. A repeated `november` capture must never replace its five rows.
4. Close the writer and open the file read-only with another supported runtime. Check all full keys and events, the second entry page and the total. Keep the original file until the reader agrees.
5. If the labels carry business meaning, store the source transaction time and authorization decision separately. Two captures with the same contents can still represent different events.

## Probe the limits

- Remove the shared merchant or reverse a parent list. Refuse the capture and leave the name available for a corrected batch.
- Inject a unique constraint on kind in a temporary test database to force a failure mid-batch. Check that both tables roll back. Run the supplied regression instead of changing an existing database.
- Try a second currency and a sum larger than 2^53−1. The raw Items remain readable. Both reports must fail.
- Use three concurrent publishers with different payloads. Verify a single complete winner. A losing writer must never overwrite the winner.

## Evidence for review

```sh
npm ci && npm test && npm run example && npm pack --dry-run
```

The November edition contains five Items. Two entries in the same statement sum to −3550 USD minor units. Neither the account nor the merchant contributes to the sum.

The tests cover trusted local DuckDB 2.0.1 files and concurrent connections inside one process. They cannot certify another file version or the business meaning of a numeric field. Use read-only mode for completed editions.

Return the commit, observed pass/fail counts, one positive and one negative case, plus any unverified behavior. Never paste the connection string, document, physical address or customer identifiers.
