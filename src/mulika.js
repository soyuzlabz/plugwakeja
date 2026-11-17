// Mulika Mwizi: report house-hunting scammers and check a number before paying.
// Reports are reviewed by the admin team before they count. Public pages never show names,
// only masked numbers, so the page warns people without publishing anyone's identity.
import { page, esc, kes, ago, field, opts, empty, plural } from "./ui.js";
import { html, redirect, cleanPhone } from "./auth.js";

export const KINDS = [
  ["viewing", "Took a viewing fee, then disappeared"], ["deposit", "Took a deposit for a house that was not theirs"],
  ["fake", "Fake or non-existent house"], ["agent", "Fake agent or caretaker"], ["booking", "Booking or “goodwill” fee scam"],
  ["sale", "Land or house sale fraud"], ["mover", "Moving scam"], ["other", "Other"],
];
const KIND = Object.fromEntries(KINDS);
export const WHERE = [["facebook", "Facebook"], ["whatsapp", "WhatsApp"], ["tiktok", "TikTok"], ["telegram", "Telegram"], ["instagram", "Instagram"], ["x", "X (Twitter)"], ["site", "House Hunting Kenya"], ["street", "In person / signboard"], ["other", "Other"]];
const WHERE_ = Object.fromEntries(WHERE);

// Phone numbers become 2547XXXXXXXX; till and paybill numbers stay as digits.
export const normNumber = (v) => cleanPhone(v) || (String(v || "").replace(/\D/g, "").length >= 5 && String(v).replace(/\D/g, "").length <= 8 ? String(v).replace(/\D/g, "") : "");
const show = (n) => (n.startsWith("254") ? "0" + n.slice(3) : n);
const mask = (n) => { const s = show(n); return s.length > 6 ? `${s.slice(0, 4)} ••• ${s.slice(-3)}` : `${s.slice(0, 2)}•••`; };

export async function page_(c) {
  const { db, user } = c;
  const raw = c.url.searchParams.get("check") || "";
  const num = raw ? normNumber(raw) : "";
  let result = "";
  if (raw) {
    if (!num) result = `<div class="note note-warn">That does not look like a Kenyan phone, till or paybill number. Try again, e.g. 0712 345 678.</div>`;
    else {
      const v = await db.one("SELECT COUNT(*) AS n, COALESCE(SUM(amount),0) AS lost, MAX(created) AS last, GROUP_CONCAT(DISTINCT kind) AS kinds FROM scam_reports WHERE number=? AND status='verified'", num);
      const p = (await db.one("SELECT COUNT(*) AS n FROM scam_reports WHERE number=? AND status='pending'", num)).n;
      result = v.n
        ? `<div class="mm-result bad"><h2>Warning: ${esc(show(num))} has ${plural(v.n, "verified report")}</h2><p>People reported losing about <b>${kes(v.lost)}</b> to this number, most recently ${ago(v.last)}. Reported as: ${String(v.kinds).split(",").map((k) => esc(KIND[k] || k)).join("; ")}.</p><p><b>Do not send money to this number.</b> If you have already paid, report it to the police and to us.</p></div>`
        : p ? `<div class="mm-result mid"><h2>${esc(show(num))} has reports waiting for review</h2><p>Our team has not confirmed them yet. Be very careful, and do not pay before you view the house and sign an agreement.</p></div>`
        : `<div class="mm-result ok"><h2>No reports for ${esc(show(num))} yet</h2><p>That does not prove the number is safe. Never pay a viewing fee, and never pay a deposit before you have seen the house and signed an agreement.</p></div>`;
    }
  }
  const recent = await db.all("SELECT r.number, r.kind, r.amount, r.created, r.platform, loc.name AS loc FROM scam_reports r LEFT JOIN locations loc ON loc.id=r.location_id WHERE r.status='verified' ORDER BY r.verified_at DESC LIMIT 20");
  const stats = await db.one("SELECT COUNT(*) AS n, COALESCE(SUM(amount),0) AS lost FROM scam_reports WHERE status='verified'");
  const body = `<section class="mm-hero"><div class="wrap"><p class="mm-kicker">Mulika Mwizi</p><h1>Report scammers. Check a number before you pay.</h1>
<p class="lead">House hunting scams spread on Facebook, WhatsApp, TikTok and Telegram. Shine a light on them so the next person does not lose their rent.</p>
<form class="mm-check" method="get" action="/mulika-mwizi"><input name="check" inputmode="tel" placeholder="Phone, till or paybill number" value="${esc(raw)}" aria-label="Number to check" required><button class="btn btn-sun">Check number</button></form>
<a class="btn btn-ghost mm-rep" href="/mulika-mwizi/report">Report a scammer</a></div></section>
<div class="wrap sec">${result}
<div class="mm-grid"><section><h2>Recently confirmed scam numbers</h2>
${stats.n ? `<p class="muted">${plural(stats.n, "confirmed report")}, about ${kes(stats.lost)} reported lost.</p>` : ""}
${recent.length ? `<div class="rows">${recent.map((r) => `<div class="row"><div class="row-b"><b class="mm-num">${esc(mask(r.number))}</b><span>${esc(KIND[r.kind] || r.kind)}${r.loc ? " · " + esc(r.loc) : ""}</span><span class="small muted">Found on ${esc(WHERE_[r.platform] || r.platform)} · ${r.amount ? kes(r.amount) + " lost · " : ""}${ago(r.created)}</span></div></div>`).join("")}</div>`
    : empty("No confirmed reports yet. Use the check box above before you send any money.")}
<p class="small muted">Numbers are partly hidden here. Type a full number in the check box to see if it has been reported. Only reports our team has reviewed are shown.</p></section>
<aside class="side"><div class="box warn"><h3>Signs of a house hunting scam</h3><ul class="small"><li>Asks for a viewing, booking or “goodwill” fee before you see the house</li><li>The house is suddenly “taken” after you pay</li><li>Rent far below other homes in the area</li><li>Pressure to pay today because “many people want it”</li><li>The M-Pesa name does not match the landlord or agency</li><li>Refuses to show ID or an EARB registration number</li></ul></div>
<div class="box"><h3>Also report to the police</h3><p class="small">Fichua kwa DCI (free, anonymous): call <a href="tel:0800722203">0800 722 203</a> or WhatsApp <a href="https://wa.me/254709570000" target="_blank" rel="noopener">0709 570 000</a>. You can also report at any police station. Forward scam SMS to <b>333</b> if you use Safaricom.</p></div>
<div class="box"><h3>Listed by mistake?</h3><p class="small">If your number was reported wrongly, <a href="/contact">contact us</a> with proof. We review every complaint and remove reports that are not true.</p></div></aside></div></div>`;
  return html(page({ title: "Mulika Mwizi: report house hunting scammers", desc: "Check a phone or M-Pesa number before paying for a house, and report house hunting scammers in Kenya.", body, user, canonical: "/mulika-mwizi", origin: c.origin, noindex: !!raw }));
}

export async function report(c) {
  const { db, user } = c;
  if (!user) return redirect("/login?next=/mulika-mwizi/report");
  if (c.req.method === "POST") {
    const f = await c.req.formData();
    const g = (k, n = 200) => String(f.get(k) || "").trim().slice(0, n);
    const number = normNumber(g("number"));
    const files = f.getAll("evidence").filter((x) => typeof x === "object" && x.size > 0).slice(0, 3);
    const err = !number ? "Please enter the scammer's phone, till or paybill number." : g("story", 3000).length < 30 ? "Please describe what happened (at least 30 characters)." : !f.get("truth") ? "Please confirm the report is true." : files.some((x) => x.size > 1900000 || !/^image\//.test(x.type)) ? "Screenshots must be images under 2 MB." : "";
    if (err) return reportForm(c, err);
    const recent = (await db.one("SELECT COUNT(*) AS n FROM scam_reports WHERE reporter_id=? AND created>?", user.id, Date.now() - 86400000)).n;
    if (recent >= 5) return reportForm(c, "You have sent several reports today. Please try again tomorrow.");
    const { id } = await db.run("INSERT INTO scam_reports (number,used_name,kind,platform,link,location_id,amount,happened,story,reporter_id,created) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
      number, g("used_name", 100), KIND[g("kind")] ? g("kind") : "other", WHERE_[g("platform")] ? g("platform") : "other", g("link", 300), +g("location_id") || null,
      parseInt(g("amount").replace(/\D/g, "")) || 0, g("happened", 20), g("story", 3000), user.id, Date.now());
    for (const x of files) await db.run("INSERT INTO scam_evidence (report_id,mime,data) VALUES (?,?,?)", id, x.type, await x.arrayBuffer());
    return html(page({ title: "Report received", user, noindex: true, body: `<div class="wrap narrow">${empty("Thank you for speaking up. Our team will review your report. Once confirmed, the number will show a warning to everyone who checks it.", `<a class="btn" href="/mulika-mwizi">Back to Mulika Mwizi</a>`)}<p class="small">Please also report to Fichua kwa DCI on 0800 722 203 (free).</p></div>` }));
  }
  return reportForm(c);
}

async function reportForm(c, err = "") {
  const locs = await c.db.all("SELECT id,name,town,level FROM locations WHERE hidden=0 ORDER BY town, level DESC, name");
  let lo = "", town = null;
  for (const o of locs) { if (o.town !== town) { if (town) lo += "</optgroup>"; town = o.town; lo += `<optgroup label="${esc(town)}">`; } lo += `<option value="${o.id}">${o.level === "town" ? "Other area in " + esc(o.name) : esc(o.name)}</option>`; }
  const body = `<div class="wrap narrow-l"><p class="mm-kicker">Mulika Mwizi</p><h1>Report a scammer</h1>
<p class="muted">Your name is never shown. Our team checks every report before it appears as a warning. False reports lead to your account being closed.</p>
${err ? `<p class="note note-warn">${esc(err)}</p>` : ""}
<form method="post" enctype="multipart/form-data" class="form">
${field("Scammer's phone, till or paybill number", `<input name="number" inputmode="tel" required placeholder="e.g. 0712 345 678">`)}
${field("Name they used or the M-Pesa name shown", `<input name="used_name" maxlength="100">`, "Only our review team sees this.")}
<div class="f2">${field("What happened", `<select name="kind">${opts(KINDS)}</select>`)}${field("Where you found them", `<select name="platform">${opts(WHERE)}</select>`)}</div>
${field("Link to the post or profile (optional)", `<input name="link" type="url" placeholder="https://">`)}
<div class="f2">${field("Area of the house", `<select name="location_id"><option value="">Not sure</option>${lo}</select>`)}${field("Amount lost (KES)", `<input name="amount" inputmode="numeric" placeholder="0 if you did not pay">`)}</div>
${field("When it happened", `<input name="happened" type="date">`)}
${field("Tell us what happened", `<textarea name="story" rows="6" required placeholder="How you found the house, what they asked for, what you paid and what happened after."></textarea>`)}
${field("Screenshots (up to 3)", `<input type="file" name="evidence" accept="image/*" multiple>`, "M-Pesa messages, chats or the advert. Only our review team sees them.")}
<label class="chk"><input type="checkbox" name="truth" value="1" required> This report is true to the best of my knowledge.</label>
<button class="btn btn-sun wide">Send report</button></form></div>`;
  return html(page({ title: "Report a scammer", body, user: c.user, noindex: true }), err ? 400 : 200);
}

export async function evidence(c, id) {
  if (!c.user?.admin) return null;
  const e = await c.db.one("SELECT mime,data FROM scam_evidence WHERE id=?", id);
  return e ? new Response(e.data, { headers: { "content-type": e.mime, "cache-control": "private, no-store" } }) : null;
}

// ---- Admin ----
export async function adminTab(c) {
  const st = c.url.searchParams.get("status") || "pending";
  const rows = await c.db.all(`SELECT r.*, u.name AS reporter, u.phone AS rphone, loc.name AS loc,
    (SELECT GROUP_CONCAT(id) FROM scam_evidence e WHERE e.report_id=r.id) AS ev,
    (SELECT id FROM users x WHERE x.phone=r.number) AS match_id,
    (SELECT COUNT(*) FROM scam_reports z WHERE z.number=r.number) AS same
    FROM scam_reports r LEFT JOIN users u ON u.id=r.reporter_id LEFT JOIN locations loc ON loc.id=r.location_id WHERE r.status=? ORDER BY r.created DESC LIMIT 100`, st);
  return `<form class="inline-f" method="get"><select name="status">${opts([["pending", "Waiting for review"], ["verified", "Confirmed"], ["rejected", "Rejected"]], st)}</select><button class="btn">Show</button></form>
<p class="small muted">Confirm a report only when the evidence (M-Pesa message, chats) supports it. Confirmed numbers show a warning to anyone who checks them, with the number partly hidden in the public list.</p>
${rows.length ? `<div class="rows">${rows.map((r) => `<div class="row"><div class="row-b"><b>${esc(show(r.number))}</b>${r.used_name ? ` <span class="small">used name: ${esc(r.used_name)}</span>` : ""}
<span>${esc(KIND[r.kind] || r.kind)} · ${esc(WHERE_[r.platform] || r.platform)}${r.loc ? " · " + esc(r.loc) : ""} · ${kes(r.amount)} · happened ${esc(r.happened || "?")}</span>
<span class="small">${esc(r.story)}</span>${r.link ? `<span class="small"><a href="${esc(r.link)}" target="_blank" rel="noopener nofollow">${esc(r.link)}</a></span>` : ""}
<span class="small muted">Reported by ${esc(r.reporter || "deleted user")} (+${esc(r.rphone || "")}) · ${ago(r.created)} · ${plural(r.same, "report")} on this number${r.match_id ? ` · <b class="warn-t">matches user #${r.match_id}</b> <a href="/admin/users?q=${esc(r.number.slice(3))}">open</a>` : ""}</span>
${r.ev ? `<span class="thumbs">${r.ev.split(",").map((e) => `<a href="/mulika-mwizi/evidence/${e}" target="_blank"><img src="/mulika-mwizi/evidence/${e}" alt="evidence"></a>`).join("")}</span>` : ""}</div>
<form method="post" class="row-a"><input type="hidden" name="id" value="${r.id}">${r.status !== "verified" ? `<button class="btn btn-sun sm" name="act" value="verify">Confirm</button>` : ""}${r.status !== "rejected" ? `<button class="btn btn-ghost sm" name="act" value="reject">Reject</button>` : ""}</form></div>`).join("")}</div>` : empty("Nothing here.")}`;
}

export async function adminAct(c, f) {
  const a = String(f.get("act")), id = +f.get("id");
  if (a === "verify") await c.db.run("UPDATE scam_reports SET status='verified', verified_at=? WHERE id=?", Date.now(), id);
  if (a === "reject") await c.db.run("UPDATE scam_reports SET status='rejected' WHERE id=?", id);
}
