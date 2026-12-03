// Push notifications to the Android app through Firebase Cloud Messaging (HTTP v1).
// Switched on only when the FCM_SERVICE_ACCOUNT secret (the Firebase service-account JSON) is set.
// The app sends its device token to /m/api/push-token after the user allows notifications.
const enc = new TextEncoder();
const b64u = (b) => btoa(typeof b === "string" ? b : String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
let cached = null; // { token, exp } for this Worker instance

export const pushOn = (env) => !!(env && env.FCM_SERVICE_ACCOUNT);
const account = (env) => { try { return JSON.parse(env.FCM_SERVICE_ACCOUNT); } catch { return null; } };

async function accessToken(env) {
  if (cached && cached.exp > Date.now() + 60000) return cached.token;
  const sa = account(env);
  if (!sa?.private_key || !sa?.client_email) return null;
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64u(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(`${head}.${claim}`));
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${claim}.${b64u(sig)}` }) });
  const d = r.ok ? await r.json() : null;
  if (!d?.access_token) { console.error("fcm token failed", r.status); return null; }
  cached = { token: d.access_token, exp: Date.now() + (d.expires_in || 3600) * 1000 };
  return cached.token;
}

// Send to every phone this user has signed in on. Never throws; dead tokens are removed.
export async function pushTo(c, userId, { title, body, url = "/m/" }) {
  try {
    if (!pushOn(c.env) || !userId) return;
    const toks = await c.db.all("SELECT token FROM push_tokens WHERE user_id=?", userId);
    if (!toks.length) return;
    const at = await accessToken(c.env);
    const sa = account(c.env);
    if (!at || !sa?.project_id) return;
    for (const { token } of toks) {
      const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: "POST", headers: { authorization: `Bearer ${at}`, "content-type": "application/json" },
        body: JSON.stringify({ message: { token, notification: { title: String(title).slice(0, 80), body: String(body).slice(0, 180) }, data: { url },
          android: { priority: "high", notification: { channel_id: "default", color: "#005BD6" } } } }) });
      if (r.status === 404 || r.status === 400) {
        const e = await r.json().catch(() => ({}));
        if (r.status === 404 || JSON.stringify(e).includes("UNREGISTERED") || JSON.stringify(e).includes("INVALID_ARGUMENT")) await c.db.run("DELETE FROM push_tokens WHERE token=?", token);
      }
    }
  } catch (e) { console.error("push failed", e.message); }
}

// The app registers its device token here (signed-in users only).
export async function saveToken(c) {
  if (!c.user) return Response.json({ error: "sign_in" }, { status: 401 });
  if (c.req.method !== "POST") return Response.json({ error: "post" }, { status: 405 });
  const b = await c.req.json().catch(() => ({}));
  const t = String(b.token || "");
  if (!/^[\w:.-]{20,300}$/.test(t)) return Response.json({ error: "bad_token" }, { status: 400 });
  if (b.off) { await c.db.run("DELETE FROM push_tokens WHERE token=?", t); return Response.json({ ok: true }); }
  await c.db.run("INSERT INTO push_tokens (token,user_id,created,seen) VALUES (?,?,?,?) ON CONFLICT(token) DO UPDATE SET user_id=excluded.user_id, seen=excluded.seen", t, c.user.id, Date.now(), Date.now());
  return Response.json({ ok: true });
}
