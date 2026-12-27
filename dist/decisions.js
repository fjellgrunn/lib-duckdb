/** Append-only scope editions in one application-owned DuckDB instance. */
export class DuckDBDecisionStore {
    backend = "duckdb";
    maxBytes = 8 * 1024 * 1024;
    #db;
    constructor(instance) {
        this.#db = instance;
    }
    async #rows(statement, args) {
        const db = await this.#db.connect();
        try {
            const result = await db.runAndReadAll(statement, args);
            try {
                return result.getRows();
            }
            finally {
                result.closeSync();
            }
        }
        finally {
            db.closeSync();
        }
    }
    async install() {
        await this.#rows("CREATE TABLE IF NOT EXISTS main.fjell_decision_editions_v1 (" +
            "scope VARCHAR NOT NULL, edition BIGINT NOT NULL CHECK (edition>0), " +
            "body VARCHAR NOT NULL, PRIMARY KEY(scope,edition))", []);
    }
    load(scope) {
        return this.#read(scope);
    }
    revision(scope, edition) {
        if (!Number.isSafeInteger(edition) || edition < 1)
            throw new RangeError("Invalid edition");
        return this.#read(scope, edition);
    }
    async #read(scope, edition) {
        const [row] = await this.#rows("SELECT edition,body FROM main.fjell_decision_editions_v1 WHERE scope = ? " +
            (edition === undefined ? "ORDER BY edition DESC LIMIT 1" : "AND edition = ?"), edition === undefined ? [scope] : [scope, BigInt(edition)]);
        if (!row)
            return null;
        if (typeof row[1] !== "string")
            throw new Error("Invalid decision edition");
        return { token: String(row[0]), body: row[1] };
    }
    async commit(scope, token, body) {
        if (!body || Buffer.byteLength(body) > this.maxBytes)
            throw new RangeError("Invalid image size");
        if (token !== null && !/^[1-9]\d{0,15}$/.test(token))
            throw new TypeError("Invalid edition");
        const expected = BigInt(token ?? 0);
        try {
            const rows = await this.#rows("INSERT INTO main.fjell_decision_editions_v1(scope,edition,body) " +
                "SELECT ?,?,? WHERE (SELECT coalesce(max(edition),0) FROM main.fjell_decision_editions_v1 " +
                "WHERE scope=?)=? ON CONFLICT DO NOTHING RETURNING edition", [scope, expected + 1n, body, scope, expected]);
            return rows.length === 1;
        }
        catch (error) {
            // A concurrent append can reach the unique index during commit.
            if (error instanceof Error &&
                /duplicate key|primary key.*violation/i.test(error.message) &&
                (await this.load(scope))?.token !== token)
                return false;
            throw error;
        }
    }
}
