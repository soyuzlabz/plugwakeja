// Shared page shell, constants and small HTML helpers.
export const SITE = {
  name: "Plug wa Keja",
  full: "House Hunting Kenya – Plug wa Keja",
  brand: "House Hunting Kenya",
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
  ["mansions", "Mansions & villas", "Mansion / villa"],
  ["commercial", "Commercial property", "Commercial"],
];
export const TYPE_ONE = Object.fromEntries(TYPES.map(([s, , one]) => [s, one]));
export const TYPE_PLURAL = Object.fromEntries(TYPES.map(([s, pl]) => [s, pl]));
export const HOME_TYPES = ["apartments", "bedsitters", "single-rooms", "studios", "maisonettes", "bungalows", "townhouses", "mansions"];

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
export const plural = (n, w, p) => `${n} ${n == 1 ? w : p || w + "s"}`;
export const ago = (t) => {
  const d = Math.floor((Date.now() - t) / 86400000);
  return d < 1 ? "today" : d == 1 ? "yesterday" : d < 30 ? `${d} days ago` : new Date(t).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });
};
export const listingUrl = (l) => `/listing/${l.id}-${String(l.title || "home").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60)}`;

const LOGO = `<img class="logo-mark" src="/img/icon.svg" alt="" width="44" height="44">`;

export function page({ title, desc = "Find verified houses, apartments, bedsitters and land for rent and sale across Kenya. Owners and registered agents, checked.", body, user, canonical, noindex, head = "", origin = "", ogType = "website" }) {
  origin = origin || "https://househuntingkenya.com";
  const t = title ? `${title} | ${SITE.brand}` : `${SITE.full} | ${SITE.tagline}`;
  const nav = user
    ? `<a href="/account">My account</a>${user.admin ? `<a href="/admin">Admin</a>` : ""}<a class="btn btn-sun" href="/post">Post a property</a>`
    : `<a href="/login">Sign in</a><a class="btn btn-sun" href="/post">Post a property</a>`;
  return `<!doctype html><html lang="en-KE" data-theme="__THEME__"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t)}</title><meta name="description" content="${esc(desc)}">
${canonical ? `<link rel="canonical" href="${origin}${canonical}">` : ""}${noindex ? `<meta name="robots" content="noindex">` : ""}
<meta property="og:title" content="${esc(t)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:site_name" content="${SITE.brand}"><meta property="og:type" content="${ogType}"><meta property="og:locale" content="en_KE">${canonical ? `<meta property="og:url" content="${origin}${canonical}">` : ""}<meta property="og:image" content="${origin}/img/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">__VERIFY__
<meta name="theme-color" content="#0f2c5c"><link rel="icon" href="/img/icon.svg" type="image/svg+xml"><link rel="manifest" href="/manifest.json">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
__FONTS__
<link rel="stylesheet" href="/css/site.css?v=15">${head}</head><body>
<header class="top"><div class="wrap top-in">
<a class="brand" href="/">${LOGO}<span><b>House Hunting Kenya</b><small>Plug wa Keja</small></span></a>
<nav class="nav" id="nav"><a href="/houses-for-rent/">Rent</a><a href="/houses-for-sale/">Buy</a><a href="/agents/">Agents</a><a href="/movers/">Movers</a><a href="/blog/">Blog</a><a class="nav-mm" href="/mulika-mwizi">Mulika Mwizi</a>${nav}</nav>
<button class="menu" aria-label="Menu" aria-expanded="false" onclick="this.setAttribute('aria-expanded',document.getElementById('nav').classList.toggle('open'))"><span></span><span></span><span></span></button>
</div></header>
<main>${body}</main>
<footer class="foot"><div class="wrap foot-in">
<div><a class="brand" href="/">${LOGO}<span><b>House Hunting Kenya</b><small>Plug wa Keja</small></span></a><p>${SITE.tagline}.</p>
<p class="safe">Pay viewing fees only to verified agents, and never pay a deposit before you have seen the house and signed an agreement. <a href="/safety">Stay safe</a></p></div>
<div><h4>Find</h4><a href="/houses-for-rent/">Houses for rent</a><a href="/houses-for-sale/">Houses for sale</a><a href="/land-for-sale/">Land for sale</a><a href="/locations/">All locations</a></div>
<div><h4>Get help</h4><a href="/find-an-agent">Hire an agent</a><a href="/movers/">Verified movers</a><a href="/moving-request">Request a move</a><a href="/safety">Avoid scams</a><a href="/mulika-mwizi">Mulika Mwizi: report a scammer</a></div>
<div><h4>For professionals</h4><a href="/post">List a property</a><a href="/agents/join">Join as an agent</a><a href="/movers/join">Join as a mover</a></div>
<div><h4>Company</h4><a href="/about">About</a><a href="/blog/">Blog</a><a href="/terms">Terms</a><a href="/privacy">Privacy</a><a href="/delete-account">Delete account</a><a href="/contact">Contact us</a>__WA_FOOTER__<a href="mailto:${SITE.email}">${SITE.email}</a></div>
</div><div class="wrap small">© ${new Date().getFullYear()} ${SITE.company}. ${SITE.full}.</div></footer>
<script src="/js/app.js?v=2" defer></script></body></html>`;
}

export const THEMES = {
  night: { name: "Nairobi Blue & Red", fonts: "family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Public+Sans:wght@400;500;600;700", color: "#0f2c5c" },
  jacaranda: { name: "Jacaranda", fonts: "family=DM+Serif+Display&family=Manrope:wght@400;500;600;700;800", color: "#2e1a47" },
  fresh: { name: "Fresh Green", fonts: "family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Public+Sans:wght@400;500;600;700", color: "#ffffff" },
  emerald: { name: "Emerald & White", fonts: "family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Public+Sans:wght@400;500;600;700", color: "#ffffff" },
  coast: { name: "Coast Daylight", fonts: "family=Manrope:wght@400;500;600;700;800", color: "#0b3c49" },
};
export const themeHead = (t) => `<link href="https://fonts.googleapis.com/css2?${THEMES[t].fonts}&display=swap" rel="stylesheet">`;

export function card(l) {
  const photo = l.cover ? `<img src="/photo/${l.cover}" alt="" loading="lazy">` : `<div class="noimg">No photo yet</div>`;
  const beds = l.type === "land" || l.type === "commercial" ? TYPE_ONE[l.type] : l.bedrooms == 0 ? TYPE_ONE[l.type] : `${l.bedrooms} bed ${TYPE_ONE[l.type]?.toLowerCase()}`;
  return `<article class="card"><a href="${listingUrl(l)}"><div class="card-img">${photo}<span class="tag tag-${l.lister}">${LISTER[l.lister] || ""}</span></div>
<div class="card-b"><div class="price">${kes(l.price)}${l.deal === "rent" ? "<small>/month</small>" : ""}</div>
<h3>${esc(l.title)}</h3><p class="muted">${esc(beds)} · ${esc(l.loc_name)}, ${esc(l.town)}</p><p class="vfee">${l.lister === "agent" && l.viewing_fee ? `Viewing fee ${kes(l.viewing_fee)}` : "Free viewing"}</p></div></a></article>`;
}

export const empty = (msg, cta = "") => `<div class="empty"><p>${msg}</p>${cta}</div>`;
export const field = (label, input, hint = "") => `<label class="f"><span>${label}</span>${input}${hint ? `<small>${hint}</small>` : ""}</label>`;
export const opts = (list, sel) => list.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(sel ?? "") ? " selected" : ""}>${esc(t)}</option>`).join("");
