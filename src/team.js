// Staff daily checklist (/team/<token>) and its admin view. When every task of the day is ticked,
// the staff member is congratulated and the owner gets a push notification (ntfy) once per day.
import { page, esc, ago } from "./ui.js";
import { html, json, redirect, token } from "./auth.js";

// Weekly schedule (Mon=1 … Sat=6). Matches the Social Media Work Schedule.
const EVENING = [["ev-post", "7:30 pm", "Evening TikTok posted", "1 TikTok at 7:30–9:00 pm"], ["ev-reply", "7:30 pm", "Evening replies (30 min)", "All new comments and DMs answered"]];
const LOG = ["log", "2:45 pm", "Daily log sent", "Posted, filmed, edited, replies, contacts, problems"];
export const DAYS = {
  1: { name: "Monday – Plan + script day", tasks: [
    ["m-inbox", "9:00", "Weekend comments & DMs answered", "Every comment and message from Sat–Sun replied to"],
    ["m-review", "9:45", "Last week's numbers reviewed", "Best 3 and worst 3 videos noted with reasons"],
    ["m-plan", "10:30", "12 videos planned for the week", "From new listings, new blog posts and approved Mulika Mwizi stories"],
    ["m-scripts", "11:30", "12 scripts written", "Hook, key points, call to action, captions, hashtags, on-screen text"],
    ["m-video", "1:00", "1 tip video posted on all 4 platforms", "TikTok, Instagram Reels, Facebook Reels, YouTube Shorts"],
    ["m-carousel", "1:30", "Instagram carousel #1 posted", ""],
    ["m-wa", "2:15", "WhatsApp Channel update + 2 Facebook group shares", "Only in groups that allow it, one link each"],
    LOG, ...EVENING] },
  2: { name: "Tuesday – Filming day 1", tasks: [
    ["t-replies", "9:00", "Comments & DMs answered (30 min)", ""],
    ["t-shoot", "9:30", "2–3 listings filmed in one area", "All rooms, water, parking, estate, stage; no house numbers on agent listings"],
    ["t-talk", "11:30", "1 talking-to-camera clip about the area", "Price range, transport, water"],
    ["t-backup", "1:30", "Footage backed up to Google Drive", ""],
    ["t-tour", "2:00", "1 house tour posted on all 4 platforms", ""],
    ["t-stories", "2:45", "Behind-the-scenes Stories (IG + FB)", ""],
    LOG, ...EVENING] },
  3: { name: "Wednesday – Edit + YouTube day", tasks: [
    ["w-replies", "9:00", "Comments & DMs answered (30 min)", ""],
    ["w-edit3", "9:30", "3 shorts edited from Tuesday's footage", "Price + estate in first frame, subtitles, end card"],
    ["w-yt", "11:30", "Weekly YouTube video edited", "3–8 min, title, description with links, chapters, thumbnail"],
    ["w-ytup", "1:30", "YouTube video uploaded (scheduled Thursday 7 pm)", ""],
    ["w-video", "2:00", "1 price/area video posted on all 4 platforms", ""],
    ["w-carousel", "2:30", "Instagram carousel #2 posted", ""],
    LOG, ...EVENING] },
  4: { name: "Thursday – Filming day 2", tasks: [
    ["h-replies", "9:00", "Comments & DMs answered (30 min)", ""],
    ["h-shoot", "9:30", "Second shoot done", "New area, street explainer or 4–6 talking-head tips"],
    ["h-backup", "1:00", "Footage backed up to Google Drive", ""],
    ["h-video", "1:30", "1 Mulika Mwizi / safety video posted on all 4 platforms", "Only owner-approved stories, numbers partly hidden"],
    ["h-wa", "2:15", "WhatsApp Channel update + 2 Facebook group shares", ""],
    ["h-ytlive", "7:00 pm", "YouTube video live and shared on Facebook + Stories", ""],
    LOG, ...EVENING] },
  5: { name: "Friday – Supply + community day", tasks: [
    ["f-replies", "9:00", "Comments & DMs answered (30 min)", ""],
    ["f-recruit", "9:30", "20 landlords / caretakers / tenants / agents contacted", "Each contact logged with estate and outcome"],
    ["f-video", "11:30", "1 'list your house free' video posted on all 4 platforms", ""],
    ["f-live", "12:30", "20–30 min Live (TikTok or Instagram)", "Q&A about house hunting in one town"],
    ["f-queue", "1:30", "2 shorts edited for the weekend", ""],
    ["f-carousel", "2:30", "Instagram carousel #3 posted", ""],
    LOG, ...EVENING] },
  6: { name: "Saturday – Peak day + weekly report", tasks: [
    ["s-replies", "9:00", "Comments & DMs answered (30 min)", ""],
    ["s-tour", "9:30", "1 house tour posted (Saturday morning)", ""],
    ["s-sunday", "10:00", "2 posts scheduled for Sunday (12:30 pm and 7:30 pm)", ""],
    ["s-engage", "11:30", "60-min engagement block", "All week's comments replied; 15 helpful comments on others' posts"],
    ["s-tip", "12:30", "1 tip video posted + WhatsApp Channel update", ""],
    ["s-report", "1:00", "Weekly report sent to the owner", "Targets, numbers, best/worst posts, listings recruited, next week's 12 ideas"],
    ...EVENING] },
  0: { name: "Sunday – Day off", tasks: [] },
};

const nairobiNow = () => new Date(Date.now() + 3 * 3600000);
const today = () => nairobiNow().toISOString().slice(0, 10);
const dow = (d) => new Date(d + "T12:00:00Z").getUTCDay();
const nice = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-KE", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const setting = async (db, k) => (await db.one("SELECT v FROM settings WHERE k=?", k))?.v || "";
const setSetting = (db, k, v) => db.run("INSERT OR REPLACE INTO settings (k,v) VALUES (?,?)", k, v);

async function notify(db, title, msg) {
  const topic = await setting(db, "ntfy_topic");
  if (!topic) return;
  let res = "";
  for (const base of ["https://ntfy.sh", "http://ntfy.sh"]) {
    try {
      const r = await fetch(`${base}/${topic}`, { method: "POST", body: msg, headers: { Title: title, Tags: "tada,house", Priority: "high", "User-Agent": "HouseHuntingKenya/1.0" } });
      if (r.ok) { res = `sent (${base})`; break; }
      res += `${base} answered ${r.status}; `;
    } catch (e) { res += `${base} unreachable: ${String(e).slice(0, 80)}; `; }
  }
  await setSetting(db, "ntfy_last", `${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC – ${res}`);
  return res;
}

async function state(db, date) {
  const tasks = DAYS[dow(date)].tasks;
  const rows = await db.all("SELECT task_id, done, note, at FROM team_checks WHERE date=?", date);
  const map = Object.fromEntries(rows.map((r) => [r.task_id, r]));
  const day = await db.one("SELECT * FROM team_days WHERE date=?", date);
  const done = tasks.filter(([id]) => map[id]?.done).length;
  return { tasks, map, day, done, total: tasks.length };
}

// ---------- Staff page ----------
export async function staff(c, tok) {
  const { db } = c;
  const real = await setting(db, "team_token");
  if (!real || tok !== real) return null;
  const date = today();
  if (c.req.method === "POST") {
    const b = await c.req.json().catch(() => ({}));
    const st0 = await state(db, date);
    if (b.task && st0.tasks.some(([id]) => id === b.task))
      await db.run("INSERT OR REPLACE INTO team_checks (date,task_id,done,note,at) VALUES (?,?,?,?,?)", date, b.task, b.done ? 1 : 0, String(b.note || "").slice(0, 500), Date.now());
    if (typeof b.log === "string") await db.run("INSERT INTO team_days (date,log) VALUES (?,?) ON CONFLICT(date) DO UPDATE SET log=excluded.log", date, b.log.slice(0, 3000));
    const st = await state(db, date);
    let complete = st.total > 0 && st.done === st.total;
    let push = null;
    if (complete && !st.day?.completed_at) {
      await db.run("INSERT INTO team_days (date,completed_at) VALUES (?,?) ON CONFLICT(date) DO UPDATE SET completed_at=excluded.completed_at", date, Date.now());
      const who = (await setting(db, "team_name")) || "Your social media officer";
      const title = `All tasks done – ${nice(date)}`, msg = `${who} finished all ${st.total} tasks for ${DAYS[dow(date)].name.split(" – ")[0]}. Open Admin > Team to see notes and links.`;
      c.ctx.waitUntil(notify(db, title, msg));
      // ntfy.sh can't be reached from Cloudflare Workers, so the officer's browser also sends it.
      const topic = await setting(db, "ntfy_topic");
      if (topic) push = { url: `https://ntfy.sh/${topic}`, title, msg };
    }
    return json({ done: st.done, total: st.total, complete, push });
  }
  const st = await state(db, date);
  const name = (await setting(db, "team_name")) || "";
  const d = DAYS[dow(date)];
  const body = `<div class="wrap narrow-l team"><p class="mm-kicker">Team checklist</p>
<h1>${name ? `Hi ${esc(name.split(" ")[0])}, ` : ""}${esc(nice(date))}</h1><p class="lead">${esc(d.name)}</p>
${st.total ? `<div class="tprog"><div class="tbar"><span id="tbarfill" style="width:${Math.round(st.done / st.total * 100)}%"></span></div><b id="tcount">${st.done} / ${st.total}</b></div>
<div id="tdone" class="tdone"${st.done === st.total ? "" : " hidden"}><div class="tconf">🎉</div><h2>Well done${name ? ", " + esc(name.split(" ")[0]) : ""}! Every task for today is complete.</h2><p>Your manager has been notified. Great work – see you tomorrow.</p></div>
<ol class="tlist">${st.tasks.map(([id, time, title, detail]) => { const r = st.map[id]; return `<li class="titem${r?.done ? " ok" : ""}" data-id="${id}">
<label class="tchk"><input type="checkbox"${r?.done ? " checked" : ""}><span class="ttime">${esc(time)}</span><span class="ttitle">${esc(title)}${detail ? `<small>${esc(detail)}</small>` : ""}</span></label>
<input class="tnote" placeholder="Link or note (optional)" value="${esc(r?.note || "")}"></li>`; }).join("")}</ol>
<label class="f"><span>Daily log / problems for the manager</span><textarea id="tlog" rows="4" placeholder="Posted…, filmed…, contacts…, problems…">${esc(st.day?.log || "")}</textarea></label>
<button class="btn" id="tlogsave">Save log</button> <span id="tsaved" class="small muted"></span>`
    : `<div class="empty"><p>Sunday is your day off. Two posts go out automatically. Rest well!</p></div>`}
<p class="small muted mt">Bookmark this page. It resets every morning (Nairobi time). Ticks are saved instantly.</p></div>
<script>
(()=>{const post=(b)=>fetch(location.pathname,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}).then(r=>r.json());
const ping=(p)=>{if(p)fetch(p.url,{method:"POST",body:p.msg,headers:{Title:p.title,Tags:"tada,house",Priority:"high"}}).catch(()=>{});};
const upd=(s)=>{ping(s.push);document.getElementById("tcount").textContent=s.done+" / "+s.total;document.getElementById("tbarfill").style.width=Math.round(s.done/s.total*100)+"%";const d=document.getElementById("tdone");if(s.complete){if(d.hidden){d.hidden=false;d.scrollIntoView({behavior:"smooth"});}}else d.hidden=true;};
document.querySelectorAll(".titem").forEach(li=>{const cb=li.querySelector("input[type=checkbox]"),nt=li.querySelector(".tnote");
const send=()=>{li.classList.toggle("ok",cb.checked);post({task:li.dataset.id,done:cb.checked,note:nt.value}).then(upd);};
cb.addEventListener("change",send);nt.addEventListener("change",send);});
const lb=document.getElementById("tlogsave");lb&&lb.addEventListener("click",()=>post({log:document.getElementById("tlog").value}).then(()=>{document.getElementById("tsaved").textContent="Saved";}));})();
</script>`;
  return html(page({ title: "Team checklist", body, user: null, noindex: true }));
}

// ---------- Admin tab ----------
export async function adminTab(c) {
  const { db } = c;
  let tok = await setting(db, "team_token");
  if (!tok) { tok = token().slice(0, 20); await setSetting(db, "team_token", tok); }
  let topic = await setting(db, "ntfy_topic");
  if (!topic) { topic = "hhk-team-" + token().slice(0, 16); await setSetting(db, "ntfy_topic", topic); }
  const name = await setting(db, "team_name");
  const view = c.url.searchParams.get("day") || today();
  const st = await state(db, view);
  const days = await db.all("SELECT date, MAX(c) AS completed_at, SUM(n) AS n FROM (SELECT date, NULL AS c, done AS n FROM team_checks UNION ALL SELECT date, completed_at AS c, 0 AS n FROM team_days) GROUP BY date ORDER BY date DESC LIMIT 30");
  const link = `${c.origin}/team/${tok}`;
  return `<div class="two"><section><h2>Staff checklist link</h2>
<p>Send this private link to your social media officer. She ticks each task as she finishes it.</p>
<p><input readonly value="${esc(link)}" onclick="this.select()"></p>
<form method="post" class="form"><input type="hidden" name="act" value="teamname">
<label class="f"><span>Her name (shown on her page and in notifications)</span><input name="name" value="${esc(name)}"></label>
<button class="btn btn-ghost sm">Save name</button></form>
<form method="post"><input type="hidden" name="act" value="newlink"><button class="btn btn-ghost sm" data-confirm="Make a new link? The old link will stop working.">Make a new link</button></form></section>
<section><h2>Get notified on your phone</h2>
<ol class="small"><li>Install the free app <b>ntfy</b> from Google Play.</li><li>Tap <b>+</b> (Subscribe to topic) and type exactly: <b>${esc(topic)}</b></li><li>Leave server as default (ntfy.sh) and tap Subscribe.</li></ol>
<p class="small muted">You get a notification the moment she completes every task of the day. Keep this topic name private.</p>
<button type="button" class="btn btn-ghost sm" id="ntest" data-url="https://ntfy.sh/${esc(topic)}">Send a test notification</button> <span id="ntestr" class="small muted"></span>
<script>document.getElementById("ntest").addEventListener("click",function(){const r=document.getElementById("ntestr");r.textContent="Sending…";fetch(this.dataset.url,{method:"POST",body:"Notifications are working. You'll get one when your officer completes all daily tasks.",headers:{Title:"Test from House Hunting Kenya",Tags:"tada,house",Priority:"high"}}).then(x=>{r.textContent=x.ok?"Sent – check your phone.":"ntfy answered "+x.status;}).catch(()=>{r.textContent="Could not reach ntfy from this browser.";});});</script>${(await setting(c.db, "ntfy_last")) ? `<p class="small muted">Last notification: ${esc(await setting(c.db, "ntfy_last"))}</p>` : ""}</section></div>
<h2 class="mt">${esc(nice(view))} – ${st.done} / ${st.total} done${st.day?.completed_at ? " ✓ complete" : ""}</h2>
${st.total ? `<table class="tbl">${st.tasks.map(([id, time, title]) => { const r = st.map[id]; return `<tr><td>${r?.done ? "✅" : "⬜"}</td><td>${esc(time)}</td><td>${esc(title)}${r?.note ? `<br><span class="small">${/^https?:\/\//.test(r.note) ? `<a href="${esc(r.note)}" target="_blank" rel="noopener">${esc(r.note)}</a>` : esc(r.note)}</span>` : ""}</td><td class="small muted">${r?.at ? ago(r.at) + " " + new Date(r.at + 3 * 3600000).toISOString().slice(11, 16) : ""}</td></tr>`; }).join("")}</table>
${st.day?.log ? `<h3>Daily log</h3><p>${esc(st.day.log).replace(/\n/g, "<br>")}</p>` : ""}` : `<p class="muted">Day off.</p>`}
<h2 class="mt">Last 30 days</h2>${days.length ? `<table class="tbl"><tr><th>Day</th><th>Ticked</th><th>Complete</th></tr>${days.map((d) => `<tr><td><a href="/admin/team?day=${d.date}">${esc(nice(d.date))}</a></td><td>${d.n} / ${DAYS[dow(d.date)].tasks.length}</td><td>${d.completed_at ? "✅" : "–"}</td></tr>`).join("")}</table>` : `<p class="muted">No activity yet.</p>`}`;
}

export async function adminAct(c, f) {
  const a = String(f.get("act"));
  if (a === "teamname") await setSetting(c.db, "team_name", String(f.get("name") || "").slice(0, 60));
  if (a === "newlink") await setSetting(c.db, "team_token", token().slice(0, 20));
  if (a === "testnotify") await notify(c.db, "Test from House Hunting Kenya", "Notifications are working. You'll get one when your officer completes all daily tasks.");
}
