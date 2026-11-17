import { currentUser, html, redirect, sameOrigin } from "./auth.js";
import { page, empty, TYPE_ONE } from "./ui.js";
import * as P from "./pages.js";
import * as A from "./account.js";
import * as S from "./services.js";
import { admin, claim } from "./admin.js";
export { Database } from "./db.js";

const notFound = (c) => html(page({ title: "Page not found", user: c.user, noindex: true,
  body: `<div class="wrap narrow">${empty("We could not find that page. The home may have been let or the link may be wrong.", `<a class="btn" href="/">Search homes</a>`)}</div>` }), 404);

const SEC = {
  "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin", "x-frame-options": "SAMEORIGIN",
  "permissions-policy": "camera=(), microphone=(), geolocation=(self)",
};

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const path = url.pathname;
    // Static files
    if (/^\/(css|js|img)\/|^\/(manifest\.json|favicon\.ico|[a-f0-9]{32}\.txt|google[a-z0-9]+\.html)$/.test(path)) return env.ASSETS.fetch(req);
    if (path === "/robots.txt") return new Response(`User-agent: *\nDisallow: /admin\nDisallow: /account\nDisallow: /search\nSitemap: ${url.origin}/sitemap.xml\n`);
    // Canonical host: drop www.
    if (url.hostname.startsWith("www.")) { url.hostname = url.hostname.slice(4); return Response.redirect(url.toString(), 301); }

    const db = env.DB.get(env.DB.idFromName("main"));
    const c = { req, env, ctx, url, db, origin: url.origin, secure: url.protocol === "https:" };
    if (req.method === "POST" && !sameOrigin(req)) return new Response("Bad origin", { status: 403 });
    c.user = await currentUser(req, db);

    let res;
    try { res = await route(c, path); } catch (e) {
      console.error(e.stack || e);
      res = html(page({ title: "Something went wrong", user: c.user, noindex: true, body: `<div class="wrap narrow">${empty("Something went wrong on our side. Please try again.", `<a class="btn" href="/">Home</a>`)}</div>` }), 500);
    }
    res = res || notFound(c);
    const r = new Response(res.body, res);
    for (const [k, v] of Object.entries(SEC)) r.headers.set(k, v);
    if (c.user && (r.headers.get("content-type") || "").includes("text/html")) r.headers.set("cache-control", "private, no-store");
    return r;
  },
};

async function route(c, path) {
  const m = (re) => path.match(re);
  const M = c.req.method;
  let x;
  if (path === "/") return html(await P.home(c));
  if (path === "/search") return redirect(await P.searchRedirect(c, c.url));
  if ((x = m(/^\/([a-z-]+-for-(?:rent|sale))\/(?:([a-z0-9-]+)\/)?(?:(\d-bedroom)\/)?$/))) {
    const s = P.parseSearch(c.url, [x[1], x[2], x[3]]);
    if (!TYPE_ONE[s.type]) return null;
    const out = await P.results(c, s);
    return out ? html(out) : null;
  }
  if ((x = m(/^\/([a-z-]+-for-(?:rent|sale))(\/[a-z0-9-]+)?$/))) return redirect(path + "/" + c.url.search);
  if ((x = m(/^\/listing\/(\d+)(?:-[a-z0-9-]*)?$/))) { const out = await P.listing(c, +x[1]); return out ? html(out) : null; }
  if ((x = m(/^\/photo\/(\d+)$/))) return A.photo(c, +x[1]);
  if (path === "/locations/" || path === "/locations") return html(await P.locationsIndex(c));
  if (["/safety", "/about", "/terms", "/privacy"].includes(path)) return html(P.info(c, path.slice(1)));
  if (path === "/contact") return M === "POST" ? A.contactSave(c) : html(P.info(c, "contact"));
  if (path === "/sitemap.xml") return P.sitemap(c);

  if (path === "/login") return A.login(c);
  if (path === "/signup") return A.signup(c);
  if (path === "/logout" && M === "POST") return A.logout(c);
  if (path === "/account") return A.account(c);
  if (path === "/profile" && M === "POST") return A.profileSave(c);
  if (path === "/post") return M === "POST" ? A.postSave(c) : A.postForm(c);
  if (path === "/listing-action" && M === "POST") return A.listingAction(c);
  if (path === "/enquire" && M === "POST") return A.enquire(c);
  if (path === "/favourite" && M === "POST") return A.favourite(c);
  if (path === "/report" && M === "POST") return A.report(c);

  if (path === "/agents/" || path === "/agents") return S.agentsDir(c);
  if (path === "/agents/join") return S.agentJoin(c);
  if (path === "/agents/requests") return S.agentInbox(c);
  if (path === "/agents/offer" && M === "POST") return S.agentOffer(c);
  if ((x = m(/^\/agents\/(\d+)$/))) return S.agentProfile(c, +x[1]);
  if (path === "/find-an-agent") return S.agentRequestForm(c);
  if ((x = m(/^\/find-an-agent\/(\d+)$/))) return S.agentRequestView(c, +x[1]);
  if (path === "/movers/" || path === "/movers") return S.moversDir(c);
  if (path === "/movers/join") return S.moverJoin(c);
  if (path === "/movers/requests") return S.moverInbox(c);
  if (path === "/moving-request") return S.moveRequestForm(c);
  if ((x = m(/^\/moving-request\/(\d+)$/))) return S.moveRequestView(c, +x[1]);

  if (path === "/admin/claim") return claim(c);
  if ((x = m(/^\/admin(?:\/([a-z]+))?\/?$/))) return admin(c, x[1] || "");
  return null;
}
