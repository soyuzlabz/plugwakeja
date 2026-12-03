#!/usr/bin/env node
// Open a Plug wa Keja backup file (.pwkb), check it is complete, and rebuild it as a normal SQLite
// database file. This never touches the live website.
//
//   node scripts/backup-restore.mjs <backup.pwkb> <private-key.pem> [out.sqlite]
//
// Needs Node 22.13 or newer (built-in node:sqlite). With no out file it only verifies.
import { readFileSync, existsSync, unlinkSync } from "node:fs";
import { createHash, createPrivateKey, privateDecrypt, constants, createDecipheriv } from "node:crypto";
import { gunzipSync } from "node:zlib";

const [file, keyFile, out] = process.argv.slice(2);
if (!file || !keyFile) { console.error("Usage: node scripts/backup-restore.mjs <backup.pwkb> <private-key.pem> [out.sqlite]"); process.exit(2); }
const die = (m) => { console.error("FAILED: " + m); process.exit(1); };

const buf = readFileSync(file);
if (buf.subarray(0, 6).toString() !== "PWKB1\n") die("not a Plug wa Keja backup file");
const metaLen = buf.readUInt32BE(6);
const meta = JSON.parse(buf.subarray(10, 10 + metaLen).toString());
const body = buf.subarray(10 + metaLen);
console.log(`Backup ${meta.id} (${meta.kind}) made ${new Date(meta.created).toISOString()}, key ${meta.keyId}`);
if (body.length !== meta.bytes) die(`size is ${body.length} bytes, expected ${meta.bytes}`);

// 1. Every stored part must match its recorded SHA-256.
let o = 0;
for (const p of meta.parts) {
  const h = createHash("sha256").update(body.subarray(o, o + p.bytes)).digest("hex");
  if (h !== p.sha256) die(`part ${p.n} checksum does not match`);
  o += p.bytes;
}
console.log(`Checksums OK for ${meta.parts.length} part(s), ${(meta.bytes / 1048576).toFixed(2)} MB`);

// 2. Unwrap the AES key with the offline private key, then decrypt every segment (GCM checks each one).
const priv = createPrivateKey(readFileSync(keyFile));
const key = privateDecrypt({ key: priv, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, Buffer.from(meta.wrappedKey, "base64"));
const ivPrefix = Buffer.from(meta.ivPrefix, "base64");
const plain = [];
let segN = 0, sawLast = false;
o = 0;
while (o < body.length) {
  if (sawLast) die("data found after the last segment");
  const len = body.readUInt32BE(o), last = body[o + 4] === 1;
  const ct = body.subarray(o + 5, o + 5 + len);
  o += 5 + len;
  const iv = Buffer.alloc(12); ivPrefix.copy(iv); iv.writeUInt32BE(segN, 8);
  const d = createDecipheriv("aes-256-gcm", key, iv);
  d.setAAD(Buffer.from(last ? "last" : "more"));
  d.setAuthTag(ct.subarray(ct.length - 16));
  try { plain.push(d.update(ct.subarray(0, ct.length - 16)), d.final()); } catch { die(`segment ${segN} failed authentication (tampered or wrong key)`); }
  segN++; sawLast = last;
}
if (!sawLast || segN !== meta.segments) die(`file is truncated (${segN} of ${meta.segments} segments)`);
key.fill(0);
const lines = gunzipSync(Buffer.concat(plain)).toString("utf8").split("\n").filter(Boolean);
console.log(`Decrypted ${segN} segment(s); ${lines.length} lines`);

// 3. Parse, count rows per table, and compare with the counts recorded at backup time.
const head = JSON.parse(lines[0]), end = JSON.parse(lines[lines.length - 1]);
if (head.t !== "$meta" || end.t !== "$end") die("missing start or end record");
const counts = {};
let blobBytes = 0;
const rows = [];
for (let i = 1; i < lines.length - 1; i++) {
  const r = JSON.parse(lines[i]);
  counts[r.t] = (counts[r.t] || 0) + 1;
  for (const k in r.r) { const v = r.r[k]; if (v && typeof v === "object" && "$b" in v) { r.r[k] = Buffer.from(v.$b, "base64"); blobBytes += r.r[k].length; } }
  rows.push(r);
}
for (const t of head.tables) {
  const want = end.counts[t.name] ?? 0, got = counts[t.name] || 0;
  if (want !== got || (meta.counts[t.name] ?? 0) !== got) die(`table ${t.name}: ${got} rows, expected ${want}`);
}
if (blobBytes !== end.blobBytes) die(`photo/evidence bytes ${blobBytes}, expected ${end.blobBytes}`);
console.log(`Row counts match for ${head.tables.length} tables; ${(blobBytes / 1048576).toFixed(2)} MB of photos and evidence`);
console.log("  " + head.tables.map((t) => `${t.name}=${counts[t.name] || 0}`).join(" "));
if (Object.keys(end.skipped || {}).length) console.log("  not copied (by design): " + Object.entries(end.skipped).map(([k, v]) => `${k} (${v} rows)`).join(", "));

// 4. Rebuild as a SQLite file using the original table definitions.
if (out) {
  const { DatabaseSync } = await import("node:sqlite");
  if (existsSync(out)) unlinkSync(out);
  const db = new DatabaseSync(out);
  db.exec("PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF;");
  for (const t of head.tables) db.exec(t.sql);
  const stmts = {};
  db.exec("BEGIN");
  for (const r of rows) {
    const cols = Object.keys(r.r);
    const key = r.t + ":" + cols.join(",");
    stmts[key] ||= db.prepare(`INSERT INTO "${r.t}" (${cols.map((c) => `"${c}"`).join(",")}) VALUES (${cols.map(() => "?").join(",")})`);
    stmts[key].run(...cols.map((c) => r.r[c]));
  }
  db.exec("COMMIT");
  for (const ix of head.indexes || []) { try { db.exec(ix.sql); } catch (e) { console.warn(`index ${ix.name}: ${e.message}`); } }
  for (const t of head.tables) {
    const n = db.prepare(`SELECT COUNT(*) AS n FROM "${t.name}"`).get().n;
    if (n !== (counts[t.name] || 0)) die(`rebuilt ${t.name} has ${n} rows`);
  }
  const ic = db.prepare("PRAGMA integrity_check").get();
  if (Object.values(ic)[0] !== "ok") die("SQLite integrity check failed");
  db.close();
  console.log(`Rebuilt SQLite database: ${out} (integrity check ok)`);
}
console.log("VERIFIED");
