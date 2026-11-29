// Email from plugwakeja.com through Resend. Does nothing until the RESEND_API_KEY secret is set
// (npx wrangler secret put RESEND_API_KEY) and the domain is verified in Resend.
import { SITE, esc } from "./ui.js";

export const FROM = {
  hello: "Plug wa Keja <hello@plugwakeja.com>", // messages people reply to
  alerts: "Plug wa Keja <alerts@plugwakeja.com>", // notifications
};

const wrap = (title, lines, cta) => `<!doctype html><html><body style="margin:0;background:#F3F6F1;font-family:Arial,Helvetica,sans-serif;color:#1D2A23">
<div style="max-width:560px;margin:0 auto;padding:28px 20px">
<p style="font-size:20px;font-weight:800;margin:0 0 20px">Plug wa <span style="color:#1E6B49">Keja</span></p>
<div style="background:#ffffff;border:1px solid #D6DFD6;border-radius:16px;padding:24px">
<h1 style="font-size:20px;margin:0 0 12px">${esc(title)}</h1>
${lines.map((l) => `<p style="font-size:15px;line-height:1.55;margin:0 0 12px">${esc(l)}</p>`).join("")}
${cta ? `<p style="margin:18px 0 0"><a href="${esc(cta[1])}" style="display:inline-block;background:#1E6B49;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 18px;border-radius:12px">${esc(cta[0])}</a></p>` : ""}
</div>
<p style="font-size:12px;line-height:1.5;color:#55635B;margin:16px 0 0">Pay viewing fees only to verified agents, and never pay a deposit before you have seen the house and signed an agreement.<br>${esc(SITE.full)} · ${esc(SITE.company)}</p>
</div></body></html>`;

// send(c, { to, subject, title, lines: [..], cta: [label, path], from: "hello" | "alerts" })
// Never throws and never blocks the page: it runs after the response has been sent.
export function send(c, m) {
  const key = c.env && c.env.RESEND_API_KEY;
  if (!key || !m.to) return false;
  const cta = m.cta ? [m.cta[0], SITE.origin + m.cta[1]] : null;
  const text = [m.title, "", ...m.lines, ...(cta ? ["", `${cta[0]}: ${cta[1]}`] : [])].join("\n");
  const job = fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from: FROM[m.from] || FROM.alerts, to: [m.to], reply_to: SITE.email, subject: m.subject, html: wrap(m.title, m.lines, cta), text }),
  }).then((r) => { if (!r.ok) return r.text().then((t) => console.error("mail failed", r.status, t.slice(0, 200))); })
    .catch((e) => console.error("mail error", e.message));
  if (c.ctx && c.ctx.waitUntil) c.ctx.waitUntil(job);
  return true;
}
