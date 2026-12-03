// Admin > Backups. Admins only. Downloading a backup needs the admin's password again, and every
// action is written to the audit log. Backup files are encrypted; the website cannot read them.
import { esc, field, empty } from "./ui.js";
import { html, redirect, checkPass } from "./auth.js";
import { listBackups, KEY_ID } from "./backup-core.js";

const NO_STORE = { "cache-control": "private, no-store, max-age=0", "x-robots-tag": "noindex, nofollow" };
const when = (t) => t ? new Date(t).toLocaleString("en-GB", { timeZone: "Africa/Nairobi", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " EAT" : "-";
const mb = (n) => (n / 1048576).toFixed(n < 10485760 ? 2 : 1) + " MB";
const KIND = { daily: "Daily (automatic)", manual: "Made by an admin", "before-launch": "Before a release" };

async function restorePoints(kv) {
  const out = [];
  let cursor;
  do {
    const r = await kv.list({ prefix: "rp:", cursor });
    for (const k of r.keys) out.push({ id: k.name.slice(3), ...(k.metadata || {}) });
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  return out.sort((a, b) => b.created - a.created);
}

export async function backupsTab(c, shell, msg = "") {
  const kv = c.env.BACKUPS;
  if (!kv) return shell(c, "backups", empty("Backup storage is not connected yet."));
  const [list, points] = await Promise.all([listBackups(kv), restorePoints(kv)]);
  const metas = await Promise.all(list.map((b) => kv.get(`meta:${b.id}`, "json")));
  const restoreOn = c.env.ALLOW_RESTORE === "1";
  const pw = field("Your password (needed to download)", `<input name="password" type="password" required autocomplete="current-password">`);
  const rows = metas.filter(Boolean).map((m) => {
    const photos = m.counts?.photos ?? 0, listings = m.counts?.listings ?? 0, users = m.counts?.users ?? 0;
    return `<tr><td>${when(m.created)}<br><span class="small muted">${esc(KIND[m.kind] || m.kind)}${m.note ? " · " + esc(m.note) : ""}</span></td>
<td>${listings} listings, ${photos} photos, ${users} users<br><span class="small muted">${Object.values(m.counts || {}).reduce((a, b) => a + b, 0)} rows in ${Object.keys(m.counts || {}).length} tables</span></td>
<td>${mb(m.bytes)}</td>
<td><form method="post" class="inline"><input type="hidden" name="act" value="download"><input type="hidden" name="id" value="${esc(m.id)}">
<details><summary class="btn btn-ghost sm">Download</summary>${pw}<button class="btn sm">Download encrypted file</button></details></form></td></tr>`;
  }).join("");
  const pts = points.map((p) => `<tr><td>${when(p.created)}</td><td>${esc(p.label || "")}</td><td>${Date.now() - p.created > 29 * 86400000 ? '<span class="muted">Expired (over 30 days)</span>' : restoreOn
    ? `<form method="post" class="inline"><input type="hidden" name="act" value="restore"><input type="hidden" name="id" value="${esc(p.id)}"><details><summary class="btn btn-ghost sm">Restore</summary>
<p class="small">This rewinds the whole live database to this moment. Anything added after it is removed from the live site (a restore point of the current state is saved first, so this can be undone).</p>
${field('Type RESTORE to confirm', '<input name="confirm" required autocomplete="off">')}${field("Your password", '<input name="password" type="password" required autocomplete="current-password">')}<button class="btn sm">Restore now</button></details></form>`
    : '<span class="small muted">Restoring is switched off</span>'}</td></tr>`).join("");
  return shell(c, "backups", `${msg ? `<p class="note">${esc(msg)}</p>` : ""}
<p class="muted">A full encrypted backup is made every day at about 3 am and kept for 7 days. Each backup holds every table, including listing photos. Login sessions are not copied, so after a restore from a file everyone signs in again. Files are encrypted with a key that is kept offline (key ID ${KEY_ID}); without that key a downloaded file cannot be opened, even by an admin.</p>
<form method="post" class="form narrow"><input type="hidden" name="act" value="backup">${field("Note (optional)", '<input name="note" maxlength="200" placeholder="e.g. before the redesign">')}<button class="btn">Make a backup now</button></form>
<h2 class="mt">Backups</h2>${rows ? `<table class="tbl"><tr><th>Made</th><th>Contents</th><th>Size</th><th></th></tr>${rows}</table>` : empty("No backups yet.")}
<h2 class="mt">Restore points</h2><p class="muted small">Cloudflare keeps a rolling 30-day history of the database. A restore point marks a moment you can rewind to.${restoreOn ? "" : " Rewinding is switched off for safety; it can be switched on by the site owner when needed."}</p>
<form method="post" class="form narrow"><input type="hidden" name="act" value="point">${field("Label", '<input name="label" maxlength="120" required placeholder="e.g. before the redesign launch">')}<button class="btn btn-ghost">Save a restore point now</button></form>
${pts ? `<table class="tbl"><tr><th>Saved</th><th>Label</th><th></th></tr>${pts}</table>` : empty("No restore points yet.")}`);
}

export async function backupsAct(c, shell) {
  const { db, user, env } = c;
  const f = await c.req.formData();
  const a = String(f.get("act") || ""), id = String(f.get("id") || "").slice(0, 40), now = Date.now();
  const log = (what) => db.run("INSERT INTO audit (admin_id,action,target,created) VALUES (?,?,?,?)", user.id, "backup:" + a, what, now);
  const passOk = async () => {
    const u = await db.one("SELECT pass FROM users WHERE id=?", user.id);
    return !!u && (await checkPass(String(f.get("password") || ""), u.pass));
  };
  if (a === "backup") {
    const m = await db.backupNow({ kind: "manual", by: user.id, note: String(f.get("note") || "") });
    await log(`backup ${m.id}`);
    return redirect("/admin/backups?done=backup");
  }
  if (a === "point") {
    const p = await db.restorePointNow({ label: String(f.get("label") || ""), by: user.id });
    await log(`restore point ${p.id}`);
    return redirect("/admin/backups?done=point");
  }
  if (a === "download") {
    if (!(await passOk())) { await log(`download refused (wrong password) ${id}`); return backupsTab(c, shell, "Wrong password. Nothing was downloaded."); }
    const m = await env.BACKUPS.get(`meta:${id}`, "json");
    if (!m) return backupsTab(c, shell, "That backup no longer exists.");
    await log(`download ${id}`);
    const metaBytes = new TextEncoder().encode(JSON.stringify(m));
    const head = new Uint8Array(6 + 4 + metaBytes.length);
    head.set(new TextEncoder().encode("PWKB1\n"));
    new DataView(head.buffer).setUint32(6, metaBytes.length);
    head.set(metaBytes, 10);
    let i = -1;
    const body = new ReadableStream({
      async pull(ctl) {
        if (i < 0) { i = 0; ctl.enqueue(head); return; }
        if (i >= m.parts.length) return ctl.close();
        const buf = await env.BACKUPS.get(`part:${id}:${m.parts[i].n}`, "arrayBuffer");
        if (!buf) return ctl.error(new Error("Backup part missing"));
        ctl.enqueue(new Uint8Array(buf));
        i++;
      },
    });
    const name = `plugwakeja-backup-${new Date(m.created).toISOString().slice(0, 16).replace(/[:T]/g, "-")}.pwkb`;
    return new Response(body, { headers: { ...NO_STORE, "content-type": "application/octet-stream", "content-disposition": `attachment; filename="${name}"`, "content-length": String(head.length + m.bytes) } });
  }
  if (a === "restore") {
    if (env.ALLOW_RESTORE !== "1") return backupsTab(c, shell, "Restoring is switched off.");
    if (String(f.get("confirm") || "") !== "RESTORE") return backupsTab(c, shell, "Type RESTORE in capitals to confirm. Nothing was changed.");
    if (!(await passOk())) { await log(`restore refused (wrong password) ${id}`); return backupsTab(c, shell, "Wrong password. Nothing was changed."); }
    await log(`restore to ${id}`); // written before the rewind, so it appears in the saved "before" point
    try { await db.restoreTo({ pointId: id, by: user.id }); } catch (e) { if (!/abort|reset|restor/i.test(String(e))) return backupsTab(c, shell, String(e.message || e)); }
    try { await log(`restored to ${id}`); } catch {} // record it again in the rewound database
    return redirect("/admin/backups?done=restore");
  }
  return null;
}

export const doneMsg = { backup: "Backup made.", point: "Restore point saved.", restore: "The database has been rewound. A restore point of the state just before was saved." };
export { NO_STORE };
