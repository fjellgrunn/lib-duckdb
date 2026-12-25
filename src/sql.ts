// Format 1. Bound values only. Keep the three driver contracts in sync.

export const CREATE_EDITIONS = `CREATE TABLE IF NOT EXISTS fjell_s1_editions (
space VARCHAR COLLATE "binary" NOT NULL,
edition VARCHAR COLLATE "binary" NOT NULL,
size BIGINT NOT NULL CHECK (size >= 0),
PRIMARY KEY (space, edition)
)`;

export const CREATE_ITEMS = `CREATE TABLE IF NOT EXISTS fjell_s1_items (
space VARCHAR COLLATE "binary" NOT NULL,
edition VARCHAR COLLATE "binary" NOT NULL,
token VARCHAR COLLATE "binary" NOT NULL,
kind VARCHAR COLLATE "binary" NOT NULL,
owner VARCHAR COLLATE "binary" NOT NULL,
body VARCHAR NOT NULL,
checksum VARCHAR COLLATE "binary" NOT NULL,
PRIMARY KEY (space, edition, token)
)`;

export const SIZE = `SELECT size FROM fjell_s1_editions WHERE space = ? AND edition = ?`;

export const CLAIM = `INSERT INTO fjell_s1_editions (space, edition, size)
VALUES (?, ?, ?) ON CONFLICT DO NOTHING RETURNING size`;

export const INSERT = `INSERT INTO fjell_s1_items (space, edition, token, kind, owner, body, checksum)
SELECT *, sha256(to_json([space, edition, token, kind, owner, body])) FROM
 (VALUES (?, ?, ?, ?, ?, ?)) AS entry(space, edition, token, kind, owner, body)`;

export const GET = `SELECT token, kind, owner, body, checksum = sha256(to_json([space, edition, token, kind, owner, body]))
FROM fjell_s1_items WHERE space = ? AND edition = ? AND token = ?`;

export const CHILDREN = `SELECT token, kind, owner, body, checksum = sha256(to_json([space, edition, token, kind, owner, body]))
FROM fjell_s1_items WHERE space = ? AND edition = ? AND kind = ? AND owner = ? ORDER BY encode(token) LIMIT ? OFFSET ?`;

export const ALL = `SELECT token, kind, owner, body, checksum = sha256(to_json([space, edition, token, kind, owner, body]))
FROM fjell_s1_items WHERE space = ? AND edition = ? ORDER BY encode(token)`;

export const SUM = `WITH scoped AS (
 SELECT * FROM fjell_s1_items WHERE space = $2 AND edition = $3
)
SELECT CAST(coalesce(sum(amount), 0) AS VARCHAR),
       count(*) = count(amount)
       AND (SELECT count(*) FROM scoped) =
           (SELECT size FROM fjell_s1_editions WHERE space = $2 AND edition = $3)
       AND count(DISTINCT encode(coalesce(unit, ''))) <= 1
       AND coalesce(bool_and(coalesce(valid, false)), true)
FROM (
 SELECT CAST(json_extract_string(body, $1) AS BIGINT) AS amount,
        CAST(json_extract(body, '/item/currency') AS VARCHAR) AS unit,
        (checksum = sha256(to_json([space, edition, token, kind, owner, body])) AND
    json_extract_string(body, '/space') = space AND
    json_extract_string(body, '/item/key/kt') = kind) AS valid
 FROM scoped WHERE kind = $4 AND owner = $5
)`;
