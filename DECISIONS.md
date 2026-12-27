# Store decisions in DuckDB

`@fjell/lib-duckdb/decisions` implements the storage contract from `@fjell/decisions/store`. Append unique decision editions and inspect earlier states from a local DuckDB file. The ordinary Item API is unchanged.

Install Decisions 0.2.0 and this component together with Node.js 22.14+ or 24.

~~~sh
npm install --save-exact https://github.com/fjellgrunn/studio/releases/download/v0.2.0/fjell-decisions-0.2.0.tgz https://github.com/fjellgrunn/lib-duckdb/releases/download/v0.2.0/fjell-lib-duckdb-0.2.0.tgz
~~~

Supply `instance`, a DuckDBInstance opened on a local database file. The host must supply an authenticated `access` object with a scope, actor and authorization function. The calling application supplies the initial offers, goals and coverage in `seed`.

```js
import { StoredDecisions } from "@fjell/decisions/store";
import { DuckDBDecisionStore } from "@fjell/lib-duckdb/decisions";

const store = new DuckDBDecisionStore(instance);
await store.install(); // Once, using the schema owner
const host = new StoredDecisions(store, access);
await host.initialize(seed); // Only for a new scope
const decision = await host.current(0);
console.log(decision.ref.key, decision.answer);
```

To resume, construct the host again with the same scope and omit initialization. Pass `host.reader()` to observers. Keep the raw store and the host in trusted code.

## Persistence

Use one active writer process and one shared DuckDB instance per file. Install the dedicated table with `await store.install()` once as its owner. The conditional insert appends a complete scope under a unique (scope, edition) key. An earlier edition remains readable. Each edition has an 8 MiB limit. Retaining full images increases the size of the database.

Read a prior edition for comparison. It has no write methods.

```js
import { inspectArchive } from "@fjell/decisions/store";
const then = await inspectArchive(access, scope => store.revision(scope, 1));
console.log(then.state.goals.map(row => row.booking));
```

List the editions authorized for a scope with a bound parameter.

```sql
SELECT edition, json_extract_string(body, '$.image.state.cursor') AS cursor
FROM main.fjell_decision_editions_v1
WHERE scope = ?
ORDER BY edition
```

All changes to the protected facts, holds, permissions and bookings must go through the same authority. If records in another system change independently, its writes are outside this guarantee. Retry an uncertain approval with its original decision reference and request ID. External provisioning needs a separate protocol.

## Verify from source

Run `npm run build`, then `npm run test:decisions`. The fixture creates its own temporary files. The test races three writers, checks the stored result after reopening and rejects stale or oversized replacements.
