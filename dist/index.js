import { StoreCodec, Duplicate, InvalidStorage, label, } from "@fjell/store-codec";
import * as sql from "./sql.js";
export { StoreCodec, Duplicate, InvalidStorage } from "@fjell/store-codec";
export class MissingEdition extends Error {
    constructor() {
        super("Unknown Fjell edition");
        this.name = "MissingEdition";
    }
}
async function query(db, statement, args) {
    const result = await db.runAndReadAll(statement, args);
    try {
        return result.getRows();
    }
    finally {
        result.closeSync();
    }
}
async function access(instance, operation) {
    const db = await instance.connect();
    try {
        return await operation(db);
    }
    finally {
        db.closeSync();
    }
}
// Each transaction owns its connection. Disconnecting on error rolls back
// staging rows, even when a second capture is running at the same time.
async function transaction(instance, operation) {
    await access(instance, async (db) => {
        (await db.run("BEGIN TRANSACTION")).closeSync();
        await operation(db);
        (await db.run("COMMIT")).closeSync();
    });
}
export class DuckArchive {
    #instance;
    #codec;
    constructor(instance, codec) {
        this.#instance = instance;
        this.#codec = codec;
    }
    async initialize() {
        await transaction(this.#instance, async (db) => {
            (await db.run(sql.CREATE_EDITIONS)).closeSync();
            (await db.run(sql.CREATE_ITEMS)).closeSync();
        });
    }
    async capture(name, rows) {
        const part = [this.#codec.space, label(name)];
        const packets = this.#codec
            .snapshot(rows)
            .map((row) => this.#codec.pack(row));
        await transaction(this.#instance, async (db) => {
            const inserted = await query(db, sql.CLAIM, [...part, packets.length]);
            if (!inserted.length)
                throw new Duplicate();
            const prepared = await db.prepare(sql.INSERT);
            try {
                for (const p of packets) {
                    prepared.bind([...part, p.token, p.kind, p.owner, p.body]);
                    (await prepared.run()).closeSync();
                }
            }
            finally {
                prepared.destroySync();
            }
        });
    }
    async at(name) {
        const part = [this.#codec.space, label(name)];
        const [row] = await access(this.#instance, (db) => query(db, sql.SIZE, part));
        if (!row)
            throw new MissingEdition();
        const size = Number(row[0]);
        if (!Number.isSafeInteger(size) || size < 0)
            throw new InvalidStorage();
        return new DuckEdition(this.#instance, this.#codec, name, size);
    }
}
class DuckEdition {
    #instance;
    #codec;
    #name;
    #size;
    constructor(instance, codec, name, size) {
        this.#instance = instance;
        this.#codec = codec;
        this.#name = name;
        this.#size = size;
    }
    get name() {
        return this.#name;
    }
    get size() {
        return this.#size;
    }
    get #partition() {
        return [this.#codec.space, this.#name];
    }
    #decode([token, kind, owner, body, valid], expected) {
        if (valid !== true || typeof body !== "string")
            throw new InvalidStorage();
        const item = this.#codec.unpack(body, expected);
        const packet = this.#codec.pack(item);
        if (token !== packet.token ||
            kind !== packet.kind ||
            owner !== packet.owner)
            throw new InvalidStorage();
        return item;
    }
    async get(request) {
        const key = structuredClone(request);
        const token = this.#codec.address(key).slice(this.#codec.space.length + 1);
        const [row] = await access(this.#instance, (db) => query(db, sql.GET, [...this.#partition, token]));
        return row ? this.#decode(row, key) : null;
    }
    async children(kind, parent, limit = 50, offset = 0) {
        const owner = this.#codec.group(kind, parent, limit, offset);
        const rows = await access(this.#instance, (db) => query(db, sql.CHILDREN, [...this.#partition, kind, owner, limit, offset]));
        return rows.map((row) => this.#decode(row));
    }
    async total(kind, parent, metric) {
        const owner = this.#codec.group(kind, parent);
        this.#codec.checkMetric(kind, metric);
        const [row] = await access(this.#instance, (db) => query(db, sql.SUM, ["/item/" + metric, ...this.#partition, kind, owner]));
        if (row?.[1] !== true || typeof row[0] !== "string")
            throw new InvalidStorage();
        const value = Number(row[0]);
        if (!Number.isSafeInteger(value))
            throw new InvalidStorage();
        return value;
    }
    async verify() {
        const rows = await access(this.#instance, (db) => query(db, sql.ALL, this.#partition));
        if (rows.length !== this.#size)
            throw new InvalidStorage();
        return this.#codec.snapshot(rows.map((row) => this.#decode(row))).length;
    }
}
