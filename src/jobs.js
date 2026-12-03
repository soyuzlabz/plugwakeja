// Agent jobs: a tenant's request or a landlord's listing is offered to three verified agents near it.
// The first to accept gets the job. Also agent identity checks through Didit and founding membership.
import { page, esc, ago, empty, field, opts, SITE } from "./ui.js";
import { html, redirect } from "./auth.js";
import { send } from "./mail.js";
import { hostHook } from "./stays.js";

const MIN = 60000, DAY = 86400000;
const DEFAULTS = { job_offer_minutes: 30, job_cap: 5, job_contact_hours: 24, founding_limit: 100, founding_days: 90 };

export async function cfg(db) {
  const rows = await db.all("SELECT k,v FROM settings WHERE k IN ('job_offer_minutes','job_cap','job_contact_hours','founding_limit','founding_days','founding_start','fees_on')");
  const m = Object.fromEntries(rows.map((r) => [r.k, r.v]));
  const n = (k) => Math.max(1, parseInt(m[k]) || DEFAULTS[k]);
  return { offerMin: n("job_offer_minutes"), cap: n("job_cap"), contactHours: n("job_contact_hours"), foundingLimit: n("founding_limit"), foundingDays: n("founding_days"),
    foundingStart: +m.founding_start || 0, feesOn: m.fees_on === "1" };
}
// Offers go out between 7am and 8pm Nairobi time.
const inHours = (c, t = Date.now()) => { if (c.env && c.env.JOBS_ALL_HOURS === "1") return true; const h = new Date(t + 3 * 3600000).getUTCHours(); return h >= 7 && h < 20; };
const kycNeeded = (c) => !!(c.env && c.env.DIDIT_API_KEY && c.env.DIDIT_WORKFLOW_ID);
const first = (name) => String(name || "").split(" ")[0];

// ---------- Founding membership ----------
// Called when an admin approves an agent: the first agents, during the founding period, keep a Founding badge.
export async function markFounding(db, userId) {
  const s = await cfg(db), now = Date.now();
  if (!s.foundingStart) await db.run("INSERT OR REPLACE INTO settings (k,v) VALUES ('founding_start',?)", String(now));
  const start = s.foundingStart || now;
  const n = (await db.one("SELECT COUNT(*) AS n FROM agents WHERE founding=1")).n;
  if (n < s.foundingLimit && now < start + s.foundingDays * DAY) await db.run("UPDATE agents SET founding=1 WHERE user_id=?", userId);
}

// ---------- Choosing agents ----------
async function pickAgents(c, job, round, count = 3) {
  const { db } = c, s = await cfg(db), now = Date.now();
  const loc = await db.one("SELECT id, town_slug FROM locations WHERE id=?", job.location_id);
  if (!loc) return [];
  const townIds = (await db.all("SELECT id FROM locations WHERE town_slug=?", loc.town_slug)).map((r) => r.id);
  const townId = (await db.one("SELECT id FROM locations WHERE slug=?", loc.town_slug))?.id;
  const rows = await db.all(`SELECT a.user_id, a.areas, a.kyc_status, a.member_until,
    (SELECT COUNT(*) FROM jobs j WHERE j.agent_id=a.user_id AND j.status='assigned') AS open,
    (SELECT COUNT(*) FROM job_offers o WHERE o.agent_id=a.user_id AND o.status='accepted' AND o.offered_at>?) AS recent,
    (SELECT AVG(o.responded_at-o.offered_at) FROM job_offers o WHERE o.agent_id=a.user_id AND o.responded_at IS NOT NULL) AS speed,
    (SELECT COUNT(*) FROM job_offers o WHERE o.job_id=? AND o.agent_id=a.user_id) AS seen
    FROM agents a JOIN users u ON u.id=a.user_id WHERE a.status='approved' AND u.banned=0`, now - 7 * DAY, job.id);
  const ok = rows.filter((a) => {
    const areas = JSON.parse(a.areas || "[]");
    const near = round === 0 ? areas.includes(loc.id) || areas.includes(townId) : areas.some((x) => townIds.includes(x));
    return near && !a.seen && a.user_id !== job.owner_id && a.open < s.cap && (!kycNeeded(c) || a.kyc_status === "approved") && (!s.feesOn || a.member_until > now);
  });
  ok.forEach((a) => { a.rnd = Math.random(); });
  ok.sort((x, y) => (y.user_id === job.prefer) - (x.user_id === job.prefer) || x.recent - y.recent || (x.speed || 0) - (y.speed || 0) || x.rnd - y.rnd);
  return ok.slice(0, count);
}

async function giveUp(c, job, round) {
  await c.db.run("UPDATE jobs SET status='unassigned', round=? WHERE id=?", round, job.id);
  send(c, { to: SITE.email, subject: "A job needs an agent assigned by hand", title: "No agent took this job", lines: [job.title, "No verified agent accepted it, or none covers the area. Assign one in the admin panel."], cta: ["Open jobs", "/admin/jobs"] });
}

async function offerRound(c, job) {
  const { db } = c, s = await cfg(db), now = Date.now();
  if (!inHours(c, now)) { await db.run("UPDATE jobs SET status='queued' WHERE id=?", job.id); return; }
  let round = job.round || 0, picks = await pickAgents(c, job, round);
  if (!picks.length && round === 0) { round = 1; picks = await pickAgents(c, job, 1); }
  if (!picks.length) return giveUp(c, job, round);
  await db.run("UPDATE jobs SET status='offering', round=? WHERE id=?", round, job.id);
  for (const a of picks) {
    await db.run("INSERT INTO job_offers (job_id,agent_id,round,status,offered_at,expires_at) VALUES (?,?,?,'offered',?,?)", job.id, a.user_id, round, now, now + s.offerMin * MIN);
    const u = await db.one("SELECT email,name FROM users WHERE id=?", a.user_id);
    if (u) send(c, { to: u.email, subject: `New job: ${job.title}`, title: "New job offer", lines: [`Hello ${first(u.name)}, a new job is open to you: ${job.title}.`, `It is offered to up to three agents. The first to accept within ${s.offerMin} minutes gets it.`], cta: ["Open my jobs", "/agents/jobs"] });
  }
}

export async function createJob(c, j) {
  const { db } = c;
  if (await db.one("SELECT id FROM jobs WHERE kind=? AND ref_id=? AND status NOT IN ('closed','done')", j.kind, j.ref)) return;
  const { id } = await db.run("INSERT INTO jobs (kind,ref_id,location_id,owner_id,prefer,status,round,title,detail,created) VALUES (?,?,?,?,?,'queued',0,?,?,?)",
    j.kind, j.ref, j.loc, j.owner, j.prefer || null, j.title, j.detail || "", Date.now());
  await offerRound(c, await db.one("SELECT * FROM jobs WHERE id=?", id));
}

// A landlord asked for an agent on this listing and it is now live: open the job once.
export async function listingJob(c, listingId) {
  const l = await c.db.one("SELECT l.id,l.title,l.price,l.deal,l.user_id,l.location_id,l.want_agent,l.agent_id,l.status,loc.name AS loc FROM listings l JOIN locations loc ON loc.id=l.location_id WHERE l.id=?", listingId);
  if (!l || !l.want_agent || l.agent_id || l.status !== "live") return;
  await createJob(c, { kind: "listing", ref: l.id, loc: l.location_id, owner: l.user_id, title: `Handle viewings: ${l.title}, ${l.loc}`, detail: `Landlord wants a verified agent to show the house. KES ${Number(l.price).toLocaleString("en-KE")}${l.deal === "rent" ? " a month" : ""}.` });
}

// Move every job along: queued jobs go out when the day starts, expired rounds roll on, silent agents lose the job.
export async function advance(c) {
  const { db } = c, s = await cfg(db), now = Date.now();
  if (inHours(c, now)) for (const j of await db.all("SELECT * FROM jobs WHERE status='queued' LIMIT 20")) await offerRound(c, j);
  const stuck = await db.all("SELECT * FROM jobs j WHERE j.status='offering' AND NOT EXISTS (SELECT 1 FROM job_offers o WHERE o.job_id=j.id AND o.status='offered' AND o.expires_at>?) LIMIT 20", now);
  for (const j of stuck) {
    await db.run("UPDATE job_offers SET status='expired' WHERE job_id=? AND status='offered'", j.id);
    if ((j.round || 0) === 0) await offerRound(c, { ...j, round: 1 });
    else await giveUp(c, j, 1); // no third round: an admin assigns by hand
  }
  const silent = await db.all("SELECT * FROM jobs WHERE status='assigned' AND contacted_at IS NULL AND assigned_at<? LIMIT 20", now - s.contactHours * 3600000);
  for (const j of silent) {
    await db.run("UPDATE job_offers SET status='lost' WHERE job_id=? AND agent_id=? AND status='accepted'", j.id, j.agent_id);
    if (j.kind === "listing") await db.run("UPDATE listings SET agent_id=NULL WHERE id=? AND agent_id=?", j.ref_id, j.agent_id);
    await db.run("UPDATE jobs SET agent_id=NULL, assigned_at=NULL WHERE id=?", j.id);
    await offerRound(c, { ...j, agent_id: null });
  }
}

async function assign(c, job, agentId) {
  const { db } = c, now = Date.now();
  await db.run("UPDATE job_offers SET status='lost' WHERE job_id=? AND status='offered'", job.id);
  await db.run("UPDATE jobs SET status='assigned', agent_id=?, assigned_at=?, contacted_at=NULL WHERE id=?", agentId, now, job.id);
  if (job.kind === "listing") await db.run("UPDATE listings SET agent_id=? WHERE id=?", agentId, job.ref_id);
  const owner = await db.one("SELECT email,name FROM users WHERE id=?", job.owner_id), a = await db.one("SELECT name,company FROM users WHERE id=?", agentId);
  if (owner && a) send(c, { to: owner.email, subject: "A verified agent has taken your request", title: "Your agent is assigned",
    lines: [`Hello ${first(owner.name)}, ${a.company || a.name} has accepted: ${job.title}.`, "They will contact you within 24 hours. Their details are in your account.", "Agree any fee in writing before you pay, and never pay a deposit before you have seen the house."],
    cta: job.kind === "request" ? ["Open my request", `/find-an-agent/${job.ref_id}`] : ["Open my listings", "/account#listings"] });
}

// ---------- Agent pages ----------
export async function agentJobs(c) {
  const { db, user } = c;
  if (!user) return redirect("/login?next=/agents/jobs");
  const a = await db.one("SELECT * FROM agents WHERE user_id=?", user.id);
  if (!a) return redirect("/agents/join");
  const now = Date.now(), s = await cfg(db);

  if (c.req.method === "POST") {
    const f = await c.req.formData(), act = String(f.get("act") || ""), id = +f.get("id") || 0;
    if (act === "accept" || act === "pass") {
      const o = await db.one("SELECT o.*, j.status AS jstatus FROM job_offers o JOIN jobs j ON j.id=o.job_id WHERE o.id=? AND o.agent_id=?", id, user.id);
      if (o && o.status === "offered" && o.expires_at > now && o.jstatus === "offering" && a.status === "approved") {
        await db.run("UPDATE job_offers SET status=?, responded_at=? WHERE id=?", act === "accept" ? "accepted" : "passed", now, id);
        if (act === "accept") await assign(c, await db.one("SELECT * FROM jobs WHERE id=?", o.job_id), user.id);
        else await advance(c);
        return redirect("/agents/jobs?" + (act === "accept" ? "got=1" : "passed=1"));
      }
      return redirect("/agents/jobs?gone=1");
    }
    if (act === "contacted") await db.run("UPDATE jobs SET contacted_at=? WHERE id=? AND agent_id=? AND status='assigned'", now, id, user.id);
    if (act === "done") await db.run("UPDATE jobs SET status='done', done_at=? WHERE id=? AND agent_id=? AND status='assigned'", now, id, user.id);
    return redirect("/agents/jobs");
  }

  if (c.url.searchParams.get("kyc")) await kycRefresh(c, user.id);
  await advance(c);
  const ag = await db.one("SELECT * FROM agents WHERE user_id=?", user.id);
  const offers = await db.all("SELECT o.id, o.expires_at, j.title, j.detail, j.kind FROM job_offers o JOIN jobs j ON j.id=o.job_id WHERE o.agent_id=? AND o.status='offered' AND o.expires_at>? AND j.status='offering' ORDER BY o.expires_at", user.id, now);
  const open = await db.all("SELECT j.*, u.name AS oname, u.phone AS ophone, u.email AS oemail FROM jobs j JOIN users u ON u.id=j.owner_id WHERE j.agent_id=? AND j.status='assigned' ORDER BY j.assigned_at DESC", user.id);
  const done = await db.all("SELECT title, done_at FROM jobs WHERE agent_id=? AND status='done' ORDER BY done_at DESC LIMIT 10", user.id);
  const q = c.url.searchParams;
  const note = q.get("got") ? "The job is yours. Contact the client within 24 hours." : q.get("passed") ? "You passed on that job. Passing does not lower your place for the next offer."
    : q.get("gone") ? "That offer is no longer open. Another agent accepted it or the time ran out." : "";
  const kyc = ag.kyc_status || "none", needK = kycNeeded(c);
  const kycBox = !needK ? `<p class="small muted">Online identity checks are being set up. For now our team verifies agents by hand.</p>`
    : kyc === "approved" ? `<p><b>Identity verified.</b> <span class="muted small">Checked ${ag.kyc_at ? ago(ag.kyc_at) : ""}</span></p>`
    : `<p>${{ none: "Verify your identity to receive jobs. You will scan your ID and take a selfie. It takes about two minutes.", started: "Your identity check is not finished yet. You can continue or start again.", review: "Your identity check is being reviewed. You do not need to do anything.", declined: "Your identity check was not approved. You can try again with a clearer photo of your ID." }[kyc] || ""}</p>
${kyc === "review" ? "" : `<form method="post" action="/kyc/start"><button class="btn btn-sun">${kyc === "none" ? "Verify my identity" : "Try the identity check again"}</button></form>`}`;
  const ready = ag.status === "approved" && (!needK || kyc === "approved");
  const member = s.feesOn ? (ag.member_until > now ? `Membership active until ${new Date(ag.member_until).toLocaleDateString("en-KE")}.` : "Your membership has lapsed, so new job offers are paused.") : "Membership is free during the founding period.";
  const body = `<div class="wrap narrow-l"><div class="acc-h"><h1>Agent jobs</h1>${ag.founding ? `<span class="tag tag-owner">Founding agent</span>` : ""}</div>
${note ? `<p class="note">${note}</p>` : ""}
${ag.status !== "approved" ? `<p class="note">Your agent application is <b>${esc(ag.status)}</b>. Job offers start once our team approves it. <a href="/agents/join">Check your details</a></p>` : ""}
<section class="sec"><h2>New offers</h2>
${offers.length ? offers.map((o) => `<div class="job job-new"><div class="job-top"><span class="job-k">New job offer</span><b class="job-clock" data-exp="${o.expires_at}">${Math.max(1, Math.round((o.expires_at - now) / MIN))} min left</b></div>
<h3>${esc(o.title)}</h3>${o.detail ? `<p>${esc(o.detail)}</p>` : ""}<p class="small muted">Offered to up to three verified agents near this area. The first to accept gets the job.</p>
<form method="post" class="job-act"><input type="hidden" name="id" value="${o.id}"><button class="btn btn-ghost" name="act" value="pass">Pass</button><button class="btn btn-sun" name="act" value="accept">Accept job</button></form></div>`).join("")
    : empty(ready ? `No open offers right now. Offers go out between 7am and 8pm and stay open for ${s.offerMin} minutes, and we email you each one.` : "Offers appear here once you are approved and verified.")}</section>
<section class="sec"><h2>Your open jobs</h2>
${open.length ? open.map((j) => `<div class="job"><h3>${esc(j.title)}</h3>${j.detail ? `<p>${esc(j.detail)}</p>` : ""}
<p><b>${esc(j.oname)}</b> · <a href="tel:+${j.ophone}">+${j.ophone}</a> · <a href="https://wa.me/${j.ophone}" target="_blank" rel="noopener">WhatsApp</a> · <a href="mailto:${esc(j.oemail)}">${esc(j.oemail)}</a></p>
<p class="small ${j.contacted_at ? "muted" : "warn-t"}">${j.contacted_at ? `You made contact ${ago(j.contacted_at)}.` : `Accepted ${ago(j.assigned_at)}. Make contact within ${s.contactHours} hours or the job is offered again.`}</p>
<form method="post" class="job-act"><input type="hidden" name="id" value="${j.id}">${j.contacted_at ? "" : `<button class="btn btn-sun" name="act" value="contacted">I have contacted them</button>`}<button class="btn btn-ghost" name="act" value="done" data-confirm="Mark this job as finished?">Mark finished</button>
${j.kind === "request" ? `<a class="btn btn-ghost" href="/find-an-agent/${j.ref_id}">See the request</a>` : `<a class="btn btn-ghost" href="/listing/${j.ref_id}">See the listing</a>`}</form></div>`).join("") : empty("Jobs you accept appear here with the client's contact details.")}
${done.length ? `<h3 class="mt">Finished</h3><div class="rows">${done.map((j) => `<div class="row"><div class="row-b"><b>${esc(j.title)}</b><span class="small muted">${ago(j.done_at)}</span></div></div>`).join("")}</div>` : ""}</section>
<section class="sec"><h2>Membership and verification</h2><div class="box">${kycBox}<p class="small">${member} You can hold up to ${s.cap} open jobs at once.</p>
<p class="small"><a href="/agents/join">Update my agent details and areas</a></p></div></section></div>`;
  return html(page({ title: "Agent jobs", body, user, noindex: true }));
}

// Shown to the tenant on their request page, and to the landlord on their listings.
export async function jobStatus(c, kind, ref) {
  const { db } = c;
  await advance(c);
  const j = await db.one("SELECT j.*, u.name, u.company, u.phone FROM jobs j LEFT JOIN users u ON u.id=j.agent_id WHERE j.kind=? AND j.ref_id=? ORDER BY j.id DESC LIMIT 1", kind, ref);
  if (!j) return "";
  if (j.status === "assigned" || j.status === "done") return `<div class="job"><span class="job-k">Your agent</span><h3><a href="/agents/${j.agent_id}">${esc(j.company || j.name)}</a></h3>
<p><a class="btn btn-sun sm" href="tel:+${j.phone}">Call +${j.phone}</a> <a class="btn btn-wa sm" href="https://wa.me/${j.phone}" target="_blank" rel="noopener">WhatsApp</a></p>
<p class="small muted">${j.status === "done" ? "This job is finished." : "They accepted " + ago(j.assigned_at) + " and should contact you within 24 hours."} Agree any fee in writing before you pay.</p></div>`;
  return `<div class="job"><span class="job-k">Finding your agent</span><p>${{ queued: "Your request goes out to verified agents at 7am. Offers are sent between 7am and 8pm.", offering: "Your request is with verified agents who cover this area. The first to accept will contact you.", unassigned: "No agent has accepted yet. Our team is assigning one by hand and will email you.", closed: "This request is closed." }[j.status] || ""}</p></div>`;
}

// ---------- Identity check with Didit ----------
const DIDIT = "https://verification.didit.me/v3/session/";
const KMAP = { Approved: "approved", Declined: "declined", "In Review": "review" };

export async function kycStart(c) {
  const { db, user } = c;
  if (!user) return redirect("/login?next=/agents/jobs");
  if (c.req.method !== "POST" || !kycNeeded(c) || !(await db.one("SELECT 1 AS y FROM agents WHERE user_id=?", user.id))) return redirect("/agents/jobs");
  const r = await fetch(DIDIT, { method: "POST", headers: { "x-api-key": c.env.DIDIT_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({ workflow_id: c.env.DIDIT_WORKFLOW_ID, vendor_data: String(user.id), callback: SITE.origin + "/agents/jobs?kyc=1" }) }).catch(() => null);
  const d = r && r.ok ? await r.json().catch(() => null) : null;
  if (!d || !d.url || !d.session_id) { console.error("didit start failed", r && r.status); return html(page({ title: "Identity check", user, noindex: true, body: `<div class="wrap narrow">${empty("We could not start the identity check. Please try again in a few minutes.", `<a class="btn" href="/agents/jobs">Back</a>`)}</div>` }), 502); }
  await db.run("UPDATE agents SET kyc_session=?, kyc_status='started' WHERE user_id=?", d.session_id, user.id);
  return redirect(d.url);
}

// Ask Didit for the decision on the session we stored. The answer comes straight from Didit with our key.
export async function kycRefresh(c, userId) {
  const { db } = c;
  const a = await db.one("SELECT kyc_session, kyc_status FROM agents WHERE user_id=?", userId);
  if (!a || !a.kyc_session || !kycNeeded(c)) return;
  const r = await fetch(`${DIDIT}${encodeURIComponent(a.kyc_session)}/decision/`, { headers: { "x-api-key": c.env.DIDIT_API_KEY } }).catch(() => null);
  const d = r && r.ok ? await r.json().catch(() => null) : null;
  const st = d && KMAP[d.status];
  if (st && st !== a.kyc_status) await db.run("UPDATE agents SET kyc_status=?, kyc_at=? WHERE user_id=?", st, Date.now(), userId);
}

// Didit calls this when a check changes. The message itself is never trusted: it only tells us which
// stored session to ask Didit about, so a forged call cannot change anyone's result.
export async function kycHook(c) {
  if (c.req.method !== "POST") return new Response("ok");
  const b = await c.req.json().catch(() => null);
  const sid = b && typeof b.session_id === "string" ? b.session_id : "";
  const a = sid ? await c.db.one("SELECT user_id FROM agents WHERE kyc_session=?", sid) : null;
  if (a) await kycRefresh(c, a.user_id);
  else await hostHook(c, sid); // short-stay host checks
  return new Response("ok");
}

// ---------- Admin ----------
export async function adminTab(c) {
  const { db } = c;
  await advance(c);
  const s = await cfg(db);
  const jobs = await db.all("SELECT j.*, o.name AS oname, a.name AS aname, (SELECT COUNT(*) FROM job_offers x WHERE x.job_id=j.id) AS sent FROM jobs j LEFT JOIN users o ON o.id=j.owner_id LEFT JOIN users a ON a.id=j.agent_id ORDER BY (j.status='unassigned') DESC, j.created DESC LIMIT 100");
  const agents = await db.all("SELECT a.user_id, u.name, u.company FROM agents a JOIN users u ON u.id=a.user_id WHERE a.status='approved' AND u.banned=0 ORDER BY u.name");
  const label = { queued: "Waiting for 7am", offering: "Offered to agents", assigned: "Assigned", unassigned: "Needs an agent", done: "Finished", closed: "Closed" };
  return `<p class="muted">Jobs are offered to three verified agents near the area. The first to accept gets the job. A job with no taker after two rounds lands here.</p>
${jobs.length ? `<div class="rows">${jobs.map((j) => `<div class="row"><div class="row-b"><b>${esc(j.title)}</b><span class="small muted">${label[j.status] || j.status} · from ${esc(j.oname || "deleted user")} · ${ago(j.created)} · offered to ${j.sent} · round ${(j.round || 0) + 1}${j.aname ? " · agent " + esc(j.aname) : ""}</span></div>
${["unassigned", "offering", "queued"].includes(j.status) ? `<form method="post" class="row-a"><input type="hidden" name="id" value="${j.id}"><select name="agent">${opts([["", "Choose agent…"], ...agents.map((a) => [a.user_id, a.company || a.name])], "")}</select><button class="btn btn-sun sm" name="act" value="assign">Assign</button><button class="btn btn-ghost sm" name="act" value="closejob">Close</button></form>` : ""}</div>`).join("")}</div>` : empty("No jobs yet.")}
<h2 class="mt">Job rules</h2><form method="post" class="form narrow"><input type="hidden" name="act" value="jobrules">
<div class="f2">${field("Minutes an offer stays open", `<input name="job_offer_minutes" inputmode="numeric" value="${s.offerMin}">`)}${field("Open jobs an agent can hold", `<input name="job_cap" inputmode="numeric" value="${s.cap}">`)}</div>
${field("Hours to contact the client", `<input name="job_contact_hours" inputmode="numeric" value="${s.contactHours}">`)}
<label class="chk"><input type="checkbox" name="fees_on" value="1"${s.feesOn ? " checked" : ""}> Require a paid membership to receive jobs (leave off until payments are set up)</label>
<button class="btn">Save rules</button></form>`;
}

export async function adminAct(c, f) {
  const { db } = c, act = String(f.get("act") || ""), id = +f.get("id") || 0;
  if (act === "assign") {
    const j = await db.one("SELECT * FROM jobs WHERE id=?", id), agentId = +f.get("agent") || 0;
    if (j && agentId && await db.one("SELECT 1 AS y FROM agents WHERE user_id=? AND status='approved'", agentId)) {
      await db.run("INSERT INTO job_offers (job_id,agent_id,round,status,offered_at,expires_at,responded_at) VALUES (?,?,9,'accepted',?,?,?)", id, agentId, Date.now(), Date.now(), Date.now());
      await assign(c, j, agentId);
      const u = await db.one("SELECT email,name FROM users WHERE id=?", agentId);
      if (u) send(c, { to: u.email, subject: `You have been given a job: ${j.title}`, title: "A job has been assigned to you", lines: [`Hello ${first(u.name)}, our team assigned you: ${j.title}.`, "Contact the client within 24 hours. Their details are in your jobs."], cta: ["Open my jobs", "/agents/jobs"] });
    }
  }
  if (act === "closejob") { await db.run("UPDATE job_offers SET status='expired' WHERE job_id=? AND status='offered'", id); await db.run("UPDATE jobs SET status='closed' WHERE id=?", id); }
  if (act === "jobrules") {
    for (const k of ["job_offer_minutes", "job_cap", "job_contact_hours"]) { const v = parseInt(String(f.get(k) || "").replace(/\D/g, "")); if (v > 0) await db.run("INSERT OR REPLACE INTO settings (k,v) VALUES (?,?)", k, String(v)); }
    await db.run("INSERT OR REPLACE INTO settings (k,v) VALUES ('fees_on',?)", f.get("fees_on") ? "1" : "0");
  }
}
