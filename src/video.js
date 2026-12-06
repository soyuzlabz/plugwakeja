// Short property videos: one per listing, at most VIDEO_MAX bytes and VIDEO_SECONDS long.
// SQLite in a Durable Object holds at most 2 MB per row, so a video is stored in PART-sized pieces
// (video_parts) and put back together when it is played. Players ask for byte ranges, so we answer
// those too: phones (and Safari) will not play a video without them.

export const VIDEO_MAX = 25 * 1024 * 1024;
export const VIDEO_SECONDS = 90;
const PART = 1536 * 1024;
const TYPES = ["video/mp4", "video/webm", "video/quicktime", "video/3gpp"];

// Returns an error message, or "" if the file is fine.
export function checkVideo(file, seconds) {
  if (!file) return "";
  if (!TYPES.includes(file.type) && !/\.(mp4|mov|webm|3gp)$/i.test(file.name || "")) return "The video must be an MP4, MOV or WebM file.";
  if (file.size > VIDEO_MAX) return `The video is too large. Please keep it under ${VIDEO_MAX / 1048576} MB (about a minute of phone video).`;
  if (seconds > VIDEO_SECONDS + 1) return `The video is too long. Please keep it under ${VIDEO_SECONDS} seconds.`;
  return "";
}

export async function saveVideo(db, listingId, file, seconds) {
  await deleteVideo(db, listingId);
  const buf = new Uint8Array(await file.arrayBuffer());
  const parts = Math.ceil(buf.length / PART);
  const mime = TYPES.includes(file.type) ? file.type : /\.mov$/i.test(file.name || "") ? "video/quicktime" : /\.webm$/i.test(file.name || "") ? "video/webm" : "video/mp4";
  const vid = (await db.run("INSERT INTO videos (listing_id,mime,size,seconds,parts,created) VALUES (?,?,?,?,?,?)", listingId, mime, buf.length, Math.round(seconds) || null, parts, Date.now())).id;
  for (let n = 0; n < parts; n++) await db.run("INSERT INTO video_parts (video_id,n,data) VALUES (?,?,?)", vid, n, buf.slice(n * PART, (n + 1) * PART).buffer);
  return vid;
}

export async function deleteVideo(db, listingId) {
  const v = await db.one("SELECT id FROM videos WHERE listing_id=?", listingId);
  if (!v) return;
  await db.tx([["DELETE FROM video_parts WHERE video_id=?", v.id], ["DELETE FROM videos WHERE id=?", v.id]]);
}

export const videoFor = (db, listingId) => db.one("SELECT id,mime,size,seconds FROM videos WHERE listing_id=?", listingId);

export async function serveVideo(c, id) {
  const v = await c.db.one("SELECT id,mime,size,parts FROM videos WHERE id=?", id);
  if (!v) return new Response("Not found", { status: 404 });
  let start = 0, end = v.size - 1, partial = false;
  const m = /^bytes=(\d*)-(\d*)$/.exec(c.req.headers.get("range") || "");
  if (m) {
    partial = true;
    if (m[1] === "") { start = Math.max(0, v.size - (+m[2] || 0)); }
    else { start = +m[1]; if (m[2] !== "") end = Math.min(+m[2], v.size - 1); }
    if (start > end || start >= v.size) return new Response(null, { status: 416, headers: { "content-range": `bytes */${v.size}` } });
    end = Math.min(end, start + 4 * PART - 1); // send at most 6 MB per request; the player asks for the rest
  }
  const first = Math.floor(start / PART), last = Math.floor(end / PART);
  const rows = await c.db.all("SELECT n,data FROM video_parts WHERE video_id=? AND n BETWEEN ? AND ? ORDER BY n", id, first, last);
  if (rows.length !== last - first + 1) return new Response("Video unavailable", { status: 404 });
  const out = new Uint8Array(end - start + 1);
  let o = 0;
  for (const r of rows) {
    const u = new Uint8Array(r.data), base = r.n * PART;
    const a = Math.max(start, base) - base, b = Math.min(end + 1, base + u.length) - base;
    out.set(u.subarray(a, b), o); o += b - a;
  }
  const h = { "content-type": v.mime, "accept-ranges": "bytes", "content-length": String(out.length), "cache-control": "public, max-age=86400" };
  if (partial) h["content-range"] = `bytes ${start}-${end}/${v.size}`;
  return new Response(out, { status: partial ? 206 : 200, headers: h });
}
