// Shared page shell, constants and small HTML helpers.
export const SITE = {
  name: "Plug wa Keja",
  full: "House Hunting Kenya – Plug wa Keja",
  tagline: "Plugging Kenyans into better homes",
  company: "Soyuz Developers",
  email: "househuntingkenya.help@gmail.com",
};

export const TYPES = [
  ["houses", "Houses", "All homes"],
  ["apartments", "Apartments", "Apartment"],
  ["bedsitters", "Bedsitters", "Bedsitter"],
  ["single-rooms", "Single rooms", "Single room"],
  ["studios", "Studios", "Studio"],
  ["maisonettes", "Maisonettes", "Maisonette"],
  ["bungalows", "Bungalows", "Bungalow"],
  ["townhouses", "Townhouses", "Townhouse"],
  ["land", "Land", "Land"],
  ["commercial", "Commercial property", "Commercial"],
];
export const TYPE_ONE = Object.fromEntries(TYPES.map(([s, , one]) => [s, one]));
export const TYPE_PLURAL = Object.fromEntries(TYPES.map(([s, pl]) => [s, pl]));
export const HOME_TYPES = ["apartments", "bedsitters", "single-rooms", "studios", "maisonettes", "bungalows", "townhouses"];

export const AMENITIES = [
  ["water", "Reliable water"], ["borehole", "Borehole"], ["backup", "Backup power"], ["parking", "Parking"],
  ["security", "24h security"], ["cctv", "CCTV"], ["lift", "Lift"], ["gym", "Gym"], ["pool", "Swimming pool"],
  ["internet", "Internet ready"], ["balcony", "Balcony"], ["garden", "Garden"], ["pets", "Pets allowed"],
  ["sq", "Servant quarter"], ["solar", "Solar water heating"],
];
export const AMENITY = Object.fromEntries(AMENITIES);

export const LISTER = { owner: "Owner", agent: "Registered agent", tenant: "Outgoing tenant" };

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const kes = (n) => "KES " + Number(n || 0).toLocaleString("en-KE");
export const plural = (n, w) => `${n} ${w}${n == 1 ? "" : "s"}`;
export const ago = (t) => {
  const d = Math.floor((Date.now() - t) / 86400000);
  return d < 1 ? "today" : d == 1 ? "yesterday" : d < 30 ? `${d} days ago` : new Date(t).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });
};
export const listingUrl = (l) => `/listing/${l.id}-${String(l.title || "home").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60)}`;

const LOGO = `<svg class="logo-mark" viewBox="0 0 40 40" aria-hidden="true"><path d="M6 19 20 7l14 12v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2Z" fill="var(--ink)"/><path d="M16 22v-5M24 22v-5" stroke="var(--sun)" stroke-width="3" stroke-linecap="round"/><path d="M13 22h14v3a7 7 0 0 1-14 0Z" fill="var(--sun)"/><path d="M20 32v3" stroke="var(--sun)" stroke-width="3" stroke-linecap="round"/></svg>`;

export function page({ title, desc = SITE.tagline + ". Verified homes for rent and sale across Kenya.", body, user, canonical, noindex, head = "", origin = "" }) {
  const t = title ? `${title} | ${SITE.name}` : `${SITE.full} | ${SITE.tagline}`;
  const nav = user
    ? `<a href="/account">My account</a>${user.admin ? `<a href="/admin">Admin</a>` : ""}<a class="btn btn-sun" href="/post">Post a property</a>`
    : `<a href="/login">Sign in</a><a class="btn btn-sun" href="/post">Post a property</a>`;
  return `<!doctype html><html lang="en-KE"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t)}</title><meta name="description" content="${esc(desc)}">
${canonical ? `<link rel="canonical" href="${origin}${canonical}">` : ""}${noindex ? `<meta name="robots" content="noindex">` : ""}
<meta property="og:title" content="${esc(t)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:site_name" content="${SITE.name}">
<meta name="theme-color" content="#14213d"><link rel="icon" href="/img/icon.svg" type="image/svg+xml"><link rel="manifest" href="/manifest.json">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Public+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/site.css?v=2">${head}</head><body>
<header class="top"><div class="wrap top-in">
<a class="brand" href="/">${LOGO}<span><b>Plug wa Keja</b><small>House Hunting Kenya</small></span></a>
<nav class="nav" id="nav"><a href="/houses-for-rent/">Rent</a><a href="/houses-for-sale/">Buy</a><a href="/agents/">Agents</a><a href="/movers/">Movers</a>${nav}</nav>
<button class="menu" aria-label="Menu" aria-expanded="false" onclick="this.setAttribute('aria-expanded',document.getElementById('nav').classList.toggle('open'))"><span></span><span></span><span></span></button>
</div></header>
<main>${body}</main>
<footer class="foot"><div class="wrap foot-in">
<div><a class="brand" href="/">${LOGO}<span><b>Plug wa Keja</b><small>House Hunting Kenya</small></span></a><p>${SITE.tagline}.</p>
<p class="safe">Never pay a viewing fee or deposit before you have seen the house and signed an agreement. <a href="/safety">Stay safe</a></p></div>
<div><h4>Find</h4><a href="/houses-for-rent/">Houses for rent</a><a href="/houses-for-sale/">Houses for sale</a><a href="/land-for-sale/">Land for sale</a><a href="/locations/">All locations</a></div>
<div><h4>Get help</h4><a href="/find-an-agent">Hire an agent</a><a href="/movers/">Verified movers</a><a href="/moving-request">Request a move</a><a href="/safety">Avoid scams</a></div>
<div><h4>For professionals</h4><a href="/post">List a property</a><a href="/agents/join">Join as an agent</a><a href="/movers/join">Join as a mover</a></div>
<div><h4>Company</h4><a href="/about">About</a><a href="/contact">Contact</a><a href="/terms">Terms</a><a href="/privacy">Privacy</a><a href="mailto:${SITE.email}">${SITE.email}</a></div>
</div><div class="wrap small">© ${new Date().getFullYear()} ${SITE.company}. ${SITE.full}.</div></footer>
<script src="/js/app.js?v=2" defer></script></body></html>`;
}

export function card(l) {
  const photo = l.cover ? `<img src="/photo/${l.cover}" alt="" loading="lazy">` : `<div class="noimg">No photo yet</div>`;
  const beds = l.type === "land" || l.type === "commercial" ? TYPE_ONE[l.type] : l.bedrooms == 0 ? TYPE_ONE[l.type] : `${l.bedrooms} bed ${TYPE_ONE[l.type]?.toLowerCase()}`;
  return `<article class="card"><a href="${listingUrl(l)}"><div class="card-img">${photo}<span class="tag tag-${l.lister}">${LISTER[l.lister] || ""}</span></div>
<div class="card-b"><div class="price">${kes(l.price)}${l.deal === "rent" ? "<small>/month</small>" : ""}</div>
<h3>${esc(l.title)}</h3><p class="muted">${esc(beds)} · ${esc(l.loc_name)}, ${esc(l.town)}</p></div></a></article>`;
}

export const empty = (msg, cta = "") => `<div class="empty"><p>${msg}</p>${cta}</div>`;
export const field = (label, input, hint = "") => `<label class="f"><span>${label}</span>${input}${hint ? `<small>${hint}</small>` : ""}</label>`;
export const opts = (list, sel) => list.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(sel ?? "") ? " selected" : ""}>${esc(t)}</option>`).join("");
