// Inbox: private chats about a property between a client (tenant or buyer) and whoever answers for the
// listing (the agent chosen for it, or the lister). One thread per listing and client.
import { page, esc, ago, listingUrl, empty } from "./ui.js";
import { redirect, html } from "./auth.js";
import { pushTo } from "./push.js";
import { send } from "./mail.js";
import { PUBLIC_STAY } from "./stays.js";

const MAX = 1500;
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const first = (n) => String(n || "").split(" ")[0] || "Someone";

// Copy the old one-off enquiries into threads, once.
async function migrate(db) {
  if (await db.one("SELECT 1 AS y FROM settings WHERE k='inbox_v1'")) return;
  const rows = await db.all("SELECT * FROM enquiries ORDER BY id");
  for (const e of rows) {
    if (!e.from_user || !e.to_user || e.from_user === e.to_user) continue;
    await db.run("INSERT OR IGNORE INTO threads (listing_id,client_id,owner_id,created,last_at,last_body,last_from,client_seen,owner_seen) VALUES (?,?,?,?,?,?,?,?,?)",
      e.listing_id, e.from_user, e.to_user, e.created, e.created, String(e.message || "").slice(0, 200), e.from_user, e.created, e.seen ? e.created : 0);
    const t = await db.one("SELECT id FROM threads WHERE listing_id=? AND client_id=?", e.listing_id, e.from_user);
    await db.run("INSERT INTO messages (thread_id,sender_id,body,created) VALUES (?,?,?,?)", t.id, e.from_user, e.message, e.created);
    await db.run("UPDATE threads SET last_at=MAX(last_at,?), last_body=?, last_from=? WHERE id=?", e.created, String(e.message || "").slice(0, 200), e.from_user, t.id);
  }
  await db.run("INSERT OR REPLACE INTO settings (k,v) VALUES ('inbox_v1','1')");
}

export async function unreadCount(db, uid) {
  const r = await db.one("SELECT COUNT(*) AS n FROM threads WHERE (owner_id=? AND last_from<>? AND last_at>owner_seen) OR (client_id=? AND last_from<>? AND last_at>client_seen)", uid, uid, uid, uid);
  return r?.n || 0;
}

async function threadFor(db, id, uid, admin) {
  const t = await db.one(`SELECT t.*, l.title, l.price, l.deal, l.cover, l.id AS lid, l.status AS lstatus, loc.name AS loc_name, loc.town, loc.town_slug,
    cu.name AS client_name, cu.phone AS client_phone, ou.name AS owner_name, COALESCE(ou.company, ou.name) AS owner_label, ou.phone AS owner_phone
    FROM threads t JOIN listings l ON l.id=t.listing_id JOIN locations loc ON loc.id=l.location_id JOIN users cu ON cu.id=t.client_id JOIN users ou ON ou.id=t.owner_id WHERE t.id=?`, id);
  if (!t || (t.client_id !== uid && t.owner_id !== uid && !admin)) return null;
  t.side = t.owner_id === uid ? "owner" : "client";
  t.other = t.side === "owner" ? first(t.client_name) : t.owner_label;
  t.otherPhone = t.side === "owner" ? t.client_phone : t.owner_phone;
  return t;
}

// Add a message and tell the other person (app notification always; email at most every 30 minutes).
async function addMessage(c, t, uid, body) {
  const now = Date.now();
  await c.db.run("INSERT INTO messages (thread_id,sender_id,body,created) VALUES (?,?,?,?)", t.id, uid, body, now);
  const mine = t.client_id === uid ? "client" : "owner";
  await c.db.run(`UPDATE threads SET last_at=?, last_body=?, last_from=?, ${mine}_seen=? WHERE id=?`, now, body.slice(0, 200), uid, now, t.id);
  const to = mine === "client" ? t.owner_id : t.client_id, toSide = mine === "client" ? "owner" : "client";
  const sender = first(c.user.name);
  c.ctx.waitUntil(pushTo(c, to, { title: `${sender} about "${t.title}"`, body: body.slice(0, 140), url: `/m/inbox/${t.id}` }));
  const cur = await c.db.one(`SELECT ${toSide}_mailed AS m FROM threads WHERE id=?`, t.id);
  if (now - (cur?.m || 0) > 30 * 60000) {
    const u = await c.db.one("SELECT email,name FROM users WHERE id=?", to);
    if (u?.email) {
      await c.db.run(`UPDATE threads SET ${toSide}_mailed=? WHERE id=?`, now, t.id);
      send(c, { to: u.email, subject: `New message about "${t.title}"`, title: "You have a new message",
        lines: [`${sender} wrote about "${t.title}":`, body.slice(0, 500), "Reply in your Plug wa Keja inbox. Quick replies get the deal."], cta: ["Open inbox", `/inbox/${t.id}`] });
    }
  }
}

async function tooMany(db, uid) {
  const r = await db.one("SELECT COUNT(*) AS n FROM messages WHERE sender_id=? AND created>?", uid, Date.now() - 3600000);
  return r.n >= 60;
}

// Start (or continue) a chat from a listing. Used by the website's /enquire form and the app.
export async function startChat(c, listingId, body) {
  const { db, user } = c;
  await migrate(db);
  body = String(body || "").trim().slice(0, MAX);
  const l = await db.one(`SELECT l.id,l.title,COALESCE(l.agent_id,l.user_id) AS owner FROM listings l WHERE l.id=? AND l.status='live' AND ${PUBLIC_STAY}`, listingId);
  if (!l || !body) return { error: "This property is not available." };
  if (l.owner === user.id) return { error: "This is your own listing." };
  if (await tooMany(db, user.id)) return { error: "You have sent many messages in the last hour. Please try again later." };
  const now = Date.now();
  await db.run("INSERT OR IGNORE INTO threads (listing_id,client_id,owner_id,created,last_at,last_from) VALUES (?,?,?,?,?,?)", l.id, user.id, l.owner, now, now, user.id);
  const t = await threadFor(db, (await db.one("SELECT id FROM threads WHERE listing_id=? AND client_id=?", l.id, user.id)).id, user.id);
  // Keep the old enquiries table filled too: listing stats and the admin overview count it.
  await db.run("INSERT INTO enquiries (listing_id,to_user,from_user,message,created) VALUES (?,?,?,?,?)", l.id, l.owner, user.id, body, now);
  await addMessage(c, t, user.id, body);
  return { thread: t.id };
}

export async function threadIdFor(db, listingId, uid) {
  return (await db.one("SELECT id FROM threads WHERE listing_id=? AND client_id=?", listingId, uid))?.id || 0;
}

async function listThreads(db, uid) {
  return db.all(`SELECT t.id, t.last_at, t.last_body, t.last_from, t.client_id, t.owner_id, t.client_seen, t.owner_seen, l.title, l.cover, l.price, l.deal,
    CASE WHEN t.owner_id=? THEN cu.name ELSE COALESCE(ou.company, ou.name) END AS other
    FROM threads t JOIN listings l ON l.id=t.listing_id JOIN users cu ON cu.id=t.client_id JOIN users ou ON ou.id=t.owner_id
    WHERE t.owner_id=? OR t.client_id=? ORDER BY t.last_at DESC LIMIT 200`, uid, uid, uid);
}
const isUnread = (t, uid) => t.last_from !== uid && t.last_at > (t.owner_id === uid ? t.owner_seen : t.client_seen);

// ---------- Website ----------
export async function inboxPage(c) {
  const { db, user } = c;
  if (!user) return redirect("/login?next=/inbox");
  await migrate(db);
  const rows = await listThreads(db, user.id);
  const body = `<div class="wrap narrow"><h1>Inbox</h1><p class="muted">Chats with clients, agents and listers about specific properties.</p>
${rows.length ? `<div class="threads">${rows.map((t) => `<a class="thread${isUnread(t, user.id) ? " new" : ""}" href="/inbox/${t.id}">${t.cover ? `<img src="/photo/${t.cover}" alt="" loading="lazy">` : `<div class="noimg sm"></div>`}
<div class="tb"><div class="tt"><b>${esc(t.owner_id === user.id ? first(t.other) : t.other)}</b><span class="muted small">${ago(t.last_at)}</span></div><div class="small muted">${esc(t.title)}</div>
<div class="tl">${t.last_from === user.id ? "You: " : ""}${esc(t.last_body || "")}</div></div></a>`).join("")}</div>`
    : empty("No chats yet. When you message about a property, or someone messages you about yours, the chat appears here.", `<a class="btn" href="/houses-for-rent/">Browse homes</a>`)}</div>`;
  return html(page({ title: "Inbox", body, user, noindex: true }));
}

function bubbles(msgs, uid) {
  return msgs.map((m) => `<div class="bub ${m.sender_id === uid ? "me" : "them"}" data-id="${m.id}"><div>${esc(m.body).replace(/\n/g, "<br>")}</div><time>${ago(m.created)}</time></div>`).join("");
}

export async function threadPage(c, id) {
  const { db, user } = c;
  if (!user) return redirect(`/login?next=/inbox/${id}`);
  await migrate(db);
  const t = await threadFor(db, id, user.id, user.admin);
  if (!t) return redirect("/inbox");
  const msgs = await db.all("SELECT id,sender_id,body,created FROM messages WHERE thread_id=? ORDER BY id DESC LIMIT 200", id);
  msgs.reverse();
  if (t.client_id === user.id || t.owner_id === user.id) {
    if (t.last_from !== user.id && t.last_at > t[`${t.side}_seen`] && user.unread) user.unread--; // the header badge was counted before this chat was opened
    await db.run(`UPDATE threads SET ${t.side}_seen=? WHERE id=?`, Date.now(), id);
  }
  const lu = listingUrl({ id: t.lid, title: t.title });
  const err = c.url.searchParams.get("err");
  const body = `<div class="wrap narrow chat">
<p class="small"><a href="/inbox">‹ Inbox</a></p>
<a class="chat-head" href="${lu}">${t.cover ? `<img src="/photo/${t.cover}" alt="">` : `<div class="noimg sm"></div>`}<div><b>${esc(t.title)}</b><span class="small muted">${esc(t.loc_name)}, ${esc(t.town)} · chatting with ${esc(t.other)}</span></div></a>
${t.lstatus !== "live" ? `<p class="note small">This property is no longer advertised. You can still finish your conversation.</p>` : ""}
${err ? `<p class="note note-warn">${esc(err)}</p>` : ""}
<div class="msgs" id="msgs" data-thread="${id}" data-me="${user.id}">${bubbles(msgs, user.id) || `<p class="muted small">No messages yet.</p>`}</div>
<form method="post" action="/inbox/${id}" class="reply" id="replyform"><textarea name="body" rows="2" maxlength="${MAX}" required placeholder="Write a message"></textarea><button class="btn btn-sun">Send</button></form>
<p class="small muted">Keep your money safe: never pay a deposit or booking fee before you have seen the house and signed an agreement.${t.otherPhone ? ` You can also call ${esc(t.other)} on <a href="tel:+${esc(t.otherPhone)}">+${esc(t.otherPhone)}</a>.` : ""}</p>
<details class="small"><summary>Report this chat</summary><form method="post" action="/report"><input type="hidden" name="kind" value="user"><input type="hidden" name="target" value="${t.side === "owner" ? t.client_id : t.owner_id}">
<input name="reason" maxlength="280" placeholder="What happened? (e.g. asked for money before viewing)" required><button class="btn btn-ghost">Send report</button></form></details></div>`;
  return html(page({ title: `Chat: ${t.title}`, body, user, noindex: true }));
}

export async function threadReply(c, id) {
  const { db, user } = c;
  if (!user) return redirect("/login");
  const t = await threadFor(db, id, user.id);
  if (!t) return redirect("/inbox");
  const isJson = (c.req.headers.get("content-type") || "").includes("application/json");
  const body = String((isJson ? (await c.req.json()).body : (await c.req.formData()).get("body")) || "").trim().slice(0, MAX);
  const fail = (m) => (isJson ? json({ error: m }, 400) : redirect(`/inbox/${id}?err=${encodeURIComponent(m)}`));
  if (!body) return fail("Write a message first.");
  if (await tooMany(db, user.id)) return fail("You have sent many messages in the last hour. Please try again later.");
  await addMessage(c, t, user.id, body);
  return isJson ? threadPoll(c, id) : redirect(`/inbox/${id}#replyform`);
}

// New messages after ?after=<id>, for live updates on the website and in the app.
export async function threadPoll(c, id) {
  const { db, user } = c;
  if (!user) return json({ error: "Sign in" }, 401);
  const t = await threadFor(db, id, user.id);
  if (!t) return json({ error: "Not found" }, 404);
  const after = +c.url.searchParams.get("after") || 0;
  const msgs = await db.all("SELECT id,sender_id,body,created FROM messages WHERE thread_id=? AND id>? ORDER BY id LIMIT 200", id, after);
  if (msgs.length) await db.run(`UPDATE threads SET ${t.side}_seen=? WHERE id=?`, Date.now(), id);
  return json({ me: user.id, messages: msgs.map((m) => ({ id: m.id, mine: m.sender_id === user.id, body: m.body, created: m.created })) });
}

// ---------- App API ----------
export async function inboxApi(c) {
  const { db, user } = c;
  if (!user) return json({ error: "Sign in" }, 401);
  await migrate(db);
  const rows = await listThreads(db, user.id);
  return json({ threads: rows.map((t) => ({ id: t.id, title: t.title, cover: t.cover ? `/photo/${t.cover}` : null, with: t.owner_id === user.id ? first(t.other) : t.other,
    role: t.owner_id === user.id ? "client" : "lister", last: t.last_body || "", mine: t.last_from === user.id, at: t.last_at, unread: isUnread(t, user.id) })) });
}

export async function threadApi(c, id) {
  const { db, user } = c;
  if (!user) return json({ error: "Sign in" }, 401);
  const t = await threadFor(db, id, user.id);
  if (!t) return json({ error: "Not found" }, 404);
  const msgs = await db.all("SELECT id,sender_id,body,created FROM messages WHERE thread_id=? ORDER BY id DESC LIMIT 200", id);
  msgs.reverse();
  await db.run(`UPDATE threads SET ${t.side}_seen=? WHERE id=?`, Date.now(), id);
  return json({ id: t.id, listing: { id: t.lid, title: t.title, cover: t.cover ? `/photo/${t.cover}` : null, place: `${t.loc_name}, ${t.town}`, live: t.lstatus === "live" },
    with: t.other, phone: t.otherPhone || null, messages: msgs.map((m) => ({ id: m.id, mine: m.sender_id === user.id, body: m.body, created: m.created })) });
}

export async function chatStartApi(c) {
  if (!c.user) return json({ error: "Sign in" }, 401);
  const d = await c.req.json().catch(() => ({}));
  const r = await startChat(c, +d.listing, d.body);
  return r.error ? json(r, 400) : json(r);
}
