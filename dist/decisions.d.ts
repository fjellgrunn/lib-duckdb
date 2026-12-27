import type { DuckDBInstance } from "@duckdb/node-api";
/** Append-only scope editions in one application-owned DuckDB instance. */
export declare class DuckDBDecisionStore {
    #private;
    readonly backend = "duckdb";
    readonly maxBytes: number;
    constructor(instance: DuckDBInstance);
    install(): Promise<void>;
    load(scope: string): Promise<{
        token: string;
        body: string;
    } | null>;
    revision(scope: string, edition: number): Promise<{
        token: string;
        body: string;
    } | null>;
    commit(scope: string, token: string | null, body: string): Promise<boolean>;
}
