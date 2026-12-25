# Source map · @fjell/lib-duckdb 0.1.0

Resolve `@fjell/lib-duckdb` in the consuming workspace. Check the exact export map, declarations and ESM entry point before generating an import.

## Start here

- [`DuckArchive`](https://github.com/fjellgrunn/lib-duckdb/blob/cfc6f4c6294520b16aeddac21e9cfd794e691644/src/index.ts#L66) · declaration
- [`Edition`](https://github.com/fjellgrunn/lib-duckdb/blob/cfc6f4c6294520b16aeddac21e9cfd794e691644/src/index.ts#L110) · declaration
- [`MissingEdition`](https://github.com/fjellgrunn/lib-duckdb/blob/cfc6f4c6294520b16aeddac21e9cfd794e691644/src/index.ts#L21) · declaration

Open a private DuckDB database and initialize the archive. Capture from validated Items and query by edition and parent. Verify both native driver availability and the error raised for an unknown edition.

Use these anchors to inspect the declarations and the relevant examples in a single revision. A file path is a reference for reading source. It does not grant a supported deep import. Confirm argument and return types before editing the caller.

## Read a check before implementing

- [`a fixed edition can be reopened by a read-only file consumer`](https://github.com/fjellgrunn/lib-duckdb/blob/cfc6f4c6294520b16aeddac21e9cfd794e691644/tests/archive.test.mjs#L41)
- [`a closed capture includes every parent and independent reference`](https://github.com/fjellgrunn/lib-duckdb/blob/cfc6f4c6294520b16aeddac21e9cfd794e691644/tests/archive.test.mjs#L101)
- [`a partial write failure rolls back both header and rows`](https://github.com/fjellgrunn/lib-duckdb/blob/cfc6f4c6294520b16aeddac21e9cfd794e691644/tests/archive.test.mjs#L112)
- [`mixed units or loss of precision fail before returning a sum`](https://github.com/fjellgrunn/lib-duckdb/blob/cfc6f4c6294520b16aeddac21e9cfd794e691644/tests/archive.test.mjs#L122)
- [`damaged and incomplete editions cannot provide a trusted answer`](https://github.com/fjellgrunn/lib-duckdb/blob/cfc6f4c6294520b16aeddac21e9cfd794e691644/tests/archive.test.mjs#L141)
- [`one of three racing publications wins, without mixing the payloads`](https://github.com/fjellgrunn/lib-duckdb/blob/cfc6f4c6294520b16aeddac21e9cfd794e691644/tests/archive.test.mjs#L159)

The [reference file](https://github.com/fjellgrunn/lib-duckdb/blob/cfc6f4c6294520b16aeddac21e9cfd794e691644/tests/archive.test.mjs) comes from `cfc6f4c6294520b16aeddac21e9cfd794e691644`. Its SHA-256 is `15384bc7814735daec55350094024001a7a9912992ad46d91c299146439363fd`. Compare the complete file at that commit with the recorded bytes if there is a version discrepancy.

## Catch the wrong result

Ask for a nonexistent edition and for an existing empty edition. Distinguish absence from an empty answer. Refuse to overwrite a closed edition.

[Run the source checks](verify.md) · [Plan an integration](use.md)
