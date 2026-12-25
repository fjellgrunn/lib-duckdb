/** Append-only analytical editions, one transaction per capture. */
import type {
  DuckDBConnection,
  DuckDBInstance,
  DuckDBValue,
} from "@duckdb/node-api";
import {
  StoreCodec,
  Duplicate,
  InvalidStorage,
  label,
  type Snapshot,
  type Key,
  type Reader,
} from "@fjell/store-codec";
import * as sql from "./sql.js";

export { StoreCodec, Duplicate, InvalidStorage } from "@fjell/store-codec";
export type { Key, Snapshot, Reader } from "@fjell/store-codec";

export class MissingEdition extends Error {
  constructor() {
    super("Unknown Fjell edition");
    this.name = "MissingEdition";
  }
}

async function query(
  db: DuckDBConnection,
  statement: string,
  args: DuckDBValue[],
): Promise<DuckDBValue[][]> {
  const result = await db.runAndReadAll(statement, args);
  try {
    return result.getRows();
  } finally {
    result.closeSync();
  }
}

async function access<T>(
  instance: DuckDBInstance,
  operation: (db: DuckDBConnection) => Promise<T>,
): Promise<T> {
  const db = await instance.connect();
  try {
    return await operation(db);
  } finally {
    db.closeSync();
  }
}

// Each transaction owns its connection. Disconnecting on error rolls back
// staging rows, even when a second capture is running at the same time.
async function transaction(
  instance: DuckDBInstance,
  operation: (db: DuckDBConnection) => Promise<void>,
): Promise<void> {
  await access(instance, async (db) => {
    (await db.run("BEGIN TRANSACTION")).closeSync();
    await operation(db);
    (await db.run("COMMIT")).closeSync();
  });
}

export class DuckArchive {
  readonly #instance: DuckDBInstance;
  readonly #codec: StoreCodec;
  constructor(instance: DuckDBInstance, codec: StoreCodec) {
    this.#instance = instance;
    this.#codec = codec;
  }
  async initialize(): Promise<void> {
    await transaction(this.#instance, async (db) => {
      (await db.run(sql.CREATE_EDITIONS)).closeSync();
      (await db.run(sql.CREATE_ITEMS)).closeSync();
    });
  }
  async capture(name: string, rows: readonly Snapshot[]): Promise<void> {
    const part = [this.#codec.space, label(name)];
    const packets = this.#codec
      .snapshot(rows)
      .map((row) => this.#codec.pack(row));
    await transaction(this.#instance, async (db) => {
      const inserted = await query(db, sql.CLAIM, [...part, packets.length]);
      if (!inserted.length) throw new Duplicate();
      const prepared = await db.prepare(sql.INSERT);
      try {
        for (const p of packets) {
          prepared.bind([...part, p.token, p.kind, p.owner, p.body]);
          (await prepared.run()).closeSync();
        }
      } finally {
        prepared.destroySync();
      }
    });
  }
  async at(name: string): Promise<Edition> {
    const part = [this.#codec.space, label(name)];
    const [row] = await access(this.#instance, (db) =>
      query(db, sql.SIZE, part),
    );
    if (!row) throw new MissingEdition();
    const size = Number(row[0]);
    if (!Number.isSafeInteger(size) || size < 0) throw new InvalidStorage();
    return new DuckEdition(this.#instance, this.#codec, name, size);
  }
}

export interface Edition extends Reader {
  readonly name: string;
  readonly size: number;
  children(
    kind: string,
    parent: Key | null,
    limit?: number,
    offset?: number,
  ): Promise<Snapshot[]>;
  total(kind: string, parent: Key | null, metric: string): Promise<number>;
  verify(): Promise<number>;
}

class DuckEdition implements Edition {
  readonly #instance: DuckDBInstance;
  readonly #codec: StoreCodec;
  readonly #name: string;
  readonly #size: number;
  constructor(
    instance: DuckDBInstance,
    codec: StoreCodec,
    name: string,
    size: number,
  ) {
    this.#instance = instance;
    this.#codec = codec;
    this.#name = name;
    this.#size = size;
  }
  get name(): string {
    return this.#name;
  }
  get size(): number {
    return this.#size;
  }
  get #partition(): string[] {
    return [this.#codec.space, this.#name];
  }
  #decode(
    [token, kind, owner, body, valid]: DuckDBValue[],
    expected?: Key,
  ): Snapshot {
    if (valid !== true || typeof body !== "string") throw new InvalidStorage();
    const item = this.#codec.unpack(body, expected);
    const packet = this.#codec.pack(item);
    if (
      token !== packet.token ||
      kind !== packet.kind ||
      owner !== packet.owner
    )
      throw new InvalidStorage();
    return item;
  }
  async get(request: Key): Promise<Snapshot | null> {
    const key = structuredClone(request);
    const token = this.#codec.address(key).slice(this.#codec.space.length + 1);
    const [row] = await access(this.#instance, (db) =>
      query(db, sql.GET, [...this.#partition, token]),
    );
    return row ? this.#decode(row, key) : null;
  }
  async children(
    kind: string,
    parent: Key | null,
    limit = 50,
    offset = 0,
  ): Promise<Snapshot[]> {
    const owner = this.#codec.group(kind, parent, limit, offset);
    const rows = await access(this.#instance, (db) =>
      query(db, sql.CHILDREN, [...this.#partition, kind, owner, limit, offset]),
    );
    return rows.map((row) => this.#decode(row));
  }
  async total(
    kind: string,
    parent: Key | null,
    metric: string,
  ): Promise<number> {
    const owner = this.#codec.group(kind, parent);
    this.#codec.checkMetric(kind, metric);
    const [row] = await access(this.#instance, (db) =>
      query(db, sql.SUM, ["/item/" + metric, ...this.#partition, kind, owner]),
    );
    if (row?.[1] !== true || typeof row[0] !== "string")
      throw new InvalidStorage();
    const value = Number(row[0]);
    if (!Number.isSafeInteger(value)) throw new InvalidStorage();
    return value;
  }
  async verify(): Promise<number> {
    const rows = await access(this.#instance, (db) =>
      query(db, sql.ALL, this.#partition),
    );
    if (rows.length !== this.#size) throw new InvalidStorage();
    return this.#codec.snapshot(rows.map((row) => this.#decode(row))).length;
  }
}
