/** Append-only analytical editions, one transaction per capture. */
import type { DuckDBInstance } from "@duckdb/node-api";
import { StoreCodec, type Snapshot, type Key, type Reader } from "@fjell/store-codec";
export { StoreCodec, Duplicate, InvalidStorage } from "@fjell/store-codec";
export type { Key, Snapshot, Reader } from "@fjell/store-codec";
export declare class MissingEdition extends Error {
    constructor();
}
export declare class DuckArchive {
    #private;
    constructor(instance: DuckDBInstance, codec: StoreCodec);
    initialize(): Promise<void>;
    capture(name: string, rows: readonly Snapshot[]): Promise<void>;
    at(name: string): Promise<Edition>;
}
export interface Edition extends Reader {
    readonly name: string;
    readonly size: number;
    children(kind: string, parent: Key | null, limit?: number, offset?: number): Promise<Snapshot[]>;
    total(kind: string, parent: Key | null, metric: string): Promise<number>;
    verify(): Promise<number>;
}
