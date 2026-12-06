// Database backups. This code runs INSIDE the Database Durable Object (it has up to 30 s of CPU per
// call, even on the free plan) and writes an encrypted copy to the BACKUPS KV namespace, which is
// separate storage from the database itself.
//
// Encryption: each backup gets a fresh AES-256-GCM key. That key is encrypted with the RSA public key
// below. The matching private key is kept offline by the site owner, so neither the website nor an
// admin login can read a backup; only someone holding the offline private key can.
//
// File layout (what an admin downloads):  "PWKB1\n" | 4-byte meta length | meta JSON | segments...
// Each segment: 4-byte ciphertext length | 1 byte (1 = last segment) | AES-GCM ciphertext.
// The plaintext is a gzip of newline-delimited JSON: a $meta line, one line per row, and an $end line
// with row counts. BLOB columns (listing photos, scam evidence) are stored as {"$b": base64}.

const PUBLIC_KEY_SPKI_B64 =
  "MIICIjANBgkqhkiG9w0BAQEFAAOCAg8AMIICCgKCAgEArgqaGPDGG63YgMuBA5U6QdIXTWr1E8wJjhY2J0f5pfdAF1weYQb5U2x7FftF3OQyJezVO6XYWo9mD/TwRGJdgF/oZGCbzki58EcHGNZcUjN85QfsjV47BtSPApExtNw38YZ++RHBjGEdL0hgbyb5nI2q+s5eLLBWvkxnhIRQREme4G1P6T+txotiU7lMo2XHMnL/R7ro9hqGNygG5AQcG17relFf1spd9zguy9ve/ROeRSTVEq7c+qci7aHBdKqAzCvQ4OlcwX4iGD8oFgLu1XVGRasWfDZLAoodzBcWiRT+jq0xfXxf3zjFXSiFbyjaVCXKp61PtdTCwg06epBYWJf3Zeah+c0O8g7Kemr7OroTbcDDoRMT8CAb7JfjOhChXIeXl4UdjRRMxUzaa38+wsFHg8Nu4LPRD5zWPau5ph3lTfC7Cp7KfZf41tKT2rcw0XQ4Rg1fyheAvr74qz+drYBPqqkx/qdddw4wMWfGngDGbcxOCThWKmneHyHKYy+JgTL3nuKrcI5rYihxIAOLFL7lmYVh4GQh1uWfxtN599rPX5QwVCdBHiKGRAqOR+EAjw74cRrWNu1pPclfzcFR1SwyRNryp8+SnTIzieeVEDZqm2gx6nTDzb/0xT0BXKrYoNGYVGls01L1KHlgHinMSAjAGlbxjzWyTRouOye2MlkCAwEAAQ==";
export const KEY_ID = "a5b691d8e54cad88";

const SEGMENT = 1 << 20; // 1 MiB of compressed data per encrypted segment
const PART = 20 << 20; // 20 MiB per KV value (KV limit is 25 MiB)
const ROWS_PER_QUERY = 100;
// Login sessions are live access tokens. They are counted but never copied: a restored site simply
// asks everyone to sign in again.
// Video files are large and are not copied either (a restored listing keeps its photos; its video
// would need uploading again), so backups stay small and fast.
const EXCLUDE_ROWS = new Set(["sessions", "video_parts"]);
export const KEEP = { daily: 7, manual: 5, "before-launch": 5 };

const enc = new TextEncoder();
const hex = (u8) => [...u8].map((b) => b.toString(16).padStart(2, "0")).join("");
export function b64(u8) {
  let s = "";
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
function concat(chunks, len) {
  const out = new Uint8Array(len);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}
const sha256 = async (buf) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", buf)));

function userTables(sql) {
  return sql.exec("SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' ORDER BY name").toArray();
}
export function tableCounts(sql) {
  const out = {};
  for (const t of userTables(sql)) out[t.name] = sql.exec(`SELECT COUNT(*) AS n FROM "${t.name}"`).one().n;
  return out;
}

// Make one backup. obj is the Database Durable Object (it has .sql, .ctx, .env).
export async function makeBackup(obj, { kind = "manual", by = null, note = "" } = {}) {
  const { sql, ctx, env } = obj;
  const kv = env.BACKUPS;
  if (!kv) throw new Error("Backup storage is not connected (no BACKUPS binding).");
  const started = Date.now();
  const id = `${started.toString(36)}-${hex(crypto.getRandomValues(new Uint8Array(3)))}`;
  const bookmark = await ctx.storage.getCurrentBookmark();

  const pub = await crypto.subtle.importKey("spki", unb64(PUBLIC_KEY_SPKI_B64), { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
  const rawKey = crypto.getRandomValues(new Uint8Array(32));
  const aes = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["encrypt"]);
  const wrappedKey = new Uint8Array(await crypto.subtle.encrypt({ name: "RSA-OAEP" }, pub, rawKey));
  rawKey.fill(0);
  const ivPrefix = crypto.getRandomValues(new Uint8Array(8));

  let seg = [], segLen = 0, segN = 0, part = [], partLen = 0, partN = 0, bytes = 0, plainBytes = 0;
  const parts = [];
  const flushPart = async () => {
    if (!partLen) return;
    const buf = concat(part, partLen);
    await kv.put(`part:${id}:${partN}`, buf);
    parts.push({ n: partN, bytes: buf.length, sha256: await sha256(buf) });
    partN++; part = []; partLen = 0;
  };
  const seal = async (last) => {
    const plain = concat(seg, segLen);
    seg = []; segLen = 0;
    const iv = new Uint8Array(12);
    iv.set(ivPrefix);
    new DataView(iv.buffer).setUint32(8, segN);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(last ? "last" : "more") }, aes, plain));
    const head = new Uint8Array(5);
    new DataView(head.buffer).setUint32(0, ct.length);
    head[4] = last ? 1 : 0;
    part.push(head, ct);
    partLen += 5 + ct.length; bytes += 5 + ct.length; segN++;
    if (partLen >= PART) await flushPart();
  };

  const gz = new CompressionStream("gzip");
  const w = gz.writable.getWriter();
  const pump = (async () => {
    const r = gz.readable.getReader();
    for (;;) {
      const { value, done } = await r.read();
      if (done) break;
      seg.push(value); segLen += value.length;
      if (segLen >= SEGMENT) await seal(false);
    }
  })();
  const line = async (o) => {
    const b = enc.encode(JSON.stringify(o) + "\n");
    plainBytes += b.length;
    await w.write(b);
  };

  const tables = userTables(sql);
  const indexes = sql.exec("SELECT name, tbl_name, sql FROM sqlite_master WHERE type='index' AND sql IS NOT NULL AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\'").toArray();
  await line({ t: "$meta", format: "pwk-backup", v: 1, id, kind, created: started, bookmark, tables, indexes, excluded: [...EXCLUDE_ROWS] });

  const counts = {}, skipped = {};
  let blobBytes = 0;
  for (const t of tables) {
    if (EXCLUDE_ROWS.has(t.name)) { skipped[t.name] = sql.exec(`SELECT COUNT(*) AS n FROM "${t.name}"`).one().n; counts[t.name] = 0; continue; }
    let n = 0, after = -1e18;
    for (;;) {
      const rows = sql.exec(`SELECT rowid AS "__r", * FROM "${t.name}" WHERE rowid > ? ORDER BY rowid LIMIT ${ROWS_PER_QUERY}`, after).toArray();
      if (!rows.length) break;
      for (const row of rows) {
        after = row.__r;
        delete row.__r;
        for (const k in row) {
          const v = row[k];
          if (v instanceof ArrayBuffer) { const u = new Uint8Array(v); blobBytes += u.length; row[k] = { $b: b64(u) }; }
        }
        await line({ t: t.name, r: row });
        n++;
      }
    }
    counts[t.name] = n;
  }
  await line({ t: "$end", counts, skipped, blobBytes });
  await w.close();
  await pump;
  await seal(true);
  await flushPart();

  const meta = {
    format: "pwk-backup", v: 1, id, kind, note: String(note || "").slice(0, 200), by, created: started, finished: Date.now(),
    bookmark, keyId: KEY_ID, alg: "RSA-OAEP-4096-SHA256 + AES-256-GCM", wrappedKey: b64(wrappedKey), ivPrefix: b64(ivPrefix),
    segment: SEGMENT, segments: segN, bytes, plainBytes, blobBytes, parts, counts, skipped,
  };
  await kv.put(`meta:${id}`, JSON.stringify(meta), { metadata: { created: started, kind, bytes } });
  await prune(kv);
  return meta;
}

// Keep the newest few of each kind; delete the rest (their parts first, then the meta).
export async function prune(kv) {
  const all = await listBackups(kv);
  const seen = {};
  for (const m of all) {
    seen[m.kind] = (seen[m.kind] || 0) + 1;
    if (seen[m.kind] > (KEEP[m.kind] ?? 5)) {
      const full = await kv.get(`meta:${m.id}`, "json");
      for (const p of full?.parts || []) await kv.delete(`part:${m.id}:${p.n}`);
      await kv.delete(`meta:${m.id}`);
    }
  }
}

export async function listBackups(kv) {
  const out = [];
  let cursor;
  do {
    const r = await kv.list({ prefix: "meta:", cursor });
    for (const k of r.keys) out.push({ id: k.name.slice(5), ...(k.metadata || {}) });
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  return out.sort((a, b) => (b.created || 0) - (a.created || 0));
}

// Restore points are Cloudflare point-in-time bookmarks (kept by Cloudflare for 30 days). They are
// saved in KV, not in the database, so they survive a restore that rewinds the database.
export async function saveRestorePoint(obj, { label = "", by = null } = {}) {
  const kv = obj.env.BACKUPS;
  if (!kv) throw new Error("Backup storage is not connected (no BACKUPS binding).");
  const created = Date.now();
  const point = { id: `${created.toString(36)}-${hex(crypto.getRandomValues(new Uint8Array(3)))}`, created, by, label: String(label || "").slice(0, 120), bookmark: await obj.ctx.storage.getCurrentBookmark(), counts: tableCounts(obj.sql) };
  await kv.put(`rp:${point.id}`, JSON.stringify(point), { metadata: { created, label: point.label } });
  return point;
}

// Rewind the live database to a restore point. Switched off unless the ALLOW_RESTORE secret is "1".
// A restore point of the current state is saved first, so a restore can itself be undone.
export async function restoreTo(obj, { pointId, by = null }) {
  if (obj.env.ALLOW_RESTORE !== "1") throw new Error("Restoring is switched off. Set the ALLOW_RESTORE secret to 1 first.");
  const kv = obj.env.BACKUPS;
  const p = await kv.get(`rp:${pointId}`, "json");
  if (!p?.bookmark) throw new Error("Restore point not found.");
  if (Date.now() - p.created > 29 * 86400000) throw new Error("This restore point is older than Cloudflare's 30-day limit.");
  const before = await saveRestorePoint(obj, { label: `Automatic: before restoring to ${new Date(p.created).toISOString()}`, by });
  await obj.ctx.storage.onNextSessionRestoreBookmark(p.bookmark);
  obj.ctx.abort("Restoring to a saved restore point");
  return before;
}
