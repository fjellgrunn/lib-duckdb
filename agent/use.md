# DuckDB in TypeScript · @fjell/lib-duckdb 0.1.0

A closed reporting edition answers a fixed question without reading a mutable live system during the query.

## Check the fit

Use a point reader for the latest balance. A historical edition has deliberately different freshness semantics.

Supply a consistent authorized input snapshot. A query engine cannot reconstruct the authorization or observation boundary that produced it.

## Locate the implementation

Start at the root of the checked-out project. Match its revision to the consuming lockfile or the example's edition. The expected entry in the distributed project is `AGENTS.md`. If an older artifact has no guide, compare the version and revision with the [reference checkout](https://github.com/fjellgrunn/lib-duckdb/tree/cfc6f4c6294520b16aeddac21e9cfd794e691644). Use the matching guide as an external reference.

Use a checked source revision and its lockfile. A version label alone does not establish registry availability.

## Start with the public surface

`DuckArchive`, `Edition`, `MissingEdition`

Open a private DuckDB database and initialize the archive. Capture from validated Items and query by edition and parent. Verify both native driver availability and the error raised for an unknown edition.

Find the relevant definitions in [the source map](api.md). Inspect [the source example or test](https://github.com/fjellgrunn/lib-duckdb/blob/cfc6f4c6294520b16aeddac21e9cfd794e691644/tests/archive.test.mjs) for concrete argument shapes. Confirm imports with the package's own exports. Avoid paths inside an implementation just because an example can reach them from its source checkout.

## Ask for a bounded change

Capture two named editions that differ by one amount. Reopen the database, query the earlier edition again and compare grouped totals.

Keep application policy separate from what a library demonstrates. The first total stays fixed. The second reflects the change. Only child entries of the chosen kind, account and currency contribute. Confirm the counterexample in [the verification guide](verify.md) before enabling the change.

## Give the agent a starting point

In a project-aware coding tool such as Claude Code, point to the exact installed directory. In ChatGPT, share the contract file, public declarations or cited test, and a small synthetic input. Omit customer data and credentials. Without a runner, ask for a test and label its result as predicted.

> Read the installed @fjell/lib-duckdb manifest and FJELL_AGENT.json or the attached copies. State the revision and one reason to skip this dependency. Capture two named editions that differ by one amount. Reopen the database, query the earlier edition again and compare grouped totals. First propose a failing check. Ask for a nonexistent edition and for an existing empty edition. Distinguish absence from an empty answer. Refuse to overwrite a closed edition. Use only synthetic data. Ask before any external write or new service. Separate predictions from tests you actually ran. Report edition labels, included record counts, currency and the amounts on both sides of reopen.

[Read the machine contract](../FJELL_AGENT.json) · [Open the workflow](SKILL.md)
