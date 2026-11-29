// Public pages: home, search and location pages, listing details, info pages, sitemap.
import { latestPosts, blogCards } from "./blog.js";
import { sitemapUrls } from "./blog.js";
import { isSaved, myViewing, nextDays, SLOTS } from "./tenant.js";
import { page, card, esc, kes, ago, plural, listingUrl, empty, opts, SITE, TYPES, TYPE_ONE, TYPE_PLURAL, HOME_TYPES, AMENITIES, AMENITY, LISTER, ICON } from "./ui.js";

const LIVE = "l.status='live' AND l.expires>?";
export const LIST_COLS = "l.id,l.title,l.price,l.deal,l.type,l.bedrooms,l.lister,l.cover,l.created,l.viewing_fee,l.lat,l.lng,l.exact_pin,loc.name AS loc_name,loc.town";

export async function home(c) {
  const { db, user } = c;
  const now = Date.now();
  const latest = await db.all(`SELECT ${LIST_COLS} FROM listings l JOIN locations loc ON loc.id=l.location_id WHERE ${LIVE} ORDER BY l.featured DESC, l.created DESC LIMIT 8`, now);
  const towns = await db.all(`SELECT loc.town_slug AS slug, loc.town AS name, COUNT(l.id) AS n FROM locations loc LEFT JOIN listings l ON l.location_id=loc.id AND ${LIVE} GROUP BY loc.town_slug ORDER BY n DESC, loc.town LIMIT 12`, now);
  const locs = await db.all("SELECT slug,name,town FROM locations WHERE hidden=0 ORDER BY town='Nairobi' DESC, name");
  const counts = await db.one(`SELECT (SELECT COUNT(*) FROM locations WHERE hidden=0) AS locs, (SELECT COUNT(DISTINCT town_slug) FROM locations) AS towns, (SELECT COUNT(*) FROM listings l WHERE ${LIVE}) AS live`, now);
  const loc = (slug) => esc(locs.find((l) => l.slug === slug)?.name || slug);
  const strip = ["kilimani", "kileleshwa", "westlands", "lavington", "ruaka", "syokimau", "kasarani", "ongata-rongai", "kitengela", "nyali", "milimani", "south-b", "roysambu", "parklands", "embakasi", "karen", "runda", "juja", "ruiru", "langata"];
  const cats = [["apartments", "🏢", "Apartments", "rent"], ["bedsitters", "🛏️", "Bedsitters", "rent"], ["single-rooms", "🚪", "Single rooms", "rent"], ["studios", "🎨", "Studios", "rent"],
    ["bungalows", "🏡", "Bungalows", "rent"], ["maisonettes", "🏘️", "Maisonettes", "sale"], ["mansions", "🏰", "Mansions", "sale"], ["land", "🌳", "Land & plots", "sale"]];
  const quick = [["/bedsitters-for-rent/", "🛏️ Bedsitters"], ["/apartments-for-rent/kilimani/1-bedroom/", "1 bed in Kilimani"], ["/search?deal=rent&furnished=1", "🛋️ Furnished"],
    ["/search?deal=rent&lister=owner", "🙋 Direct from owners"], ["/land-for-sale/", "🌳 Land for sale"], ["/houses-for-rent/nyali/", "🌊 Nyali"]];
  const body = `
<section class="hp-hero"><div class="wrap hp-hero-in">
<div class="hp-top"><div>
<span class="hp-kicker">🇰🇪 Plugging Kenyans into better homes</span>
<h1>Find your next <span class="rot" data-words="apartment|bedsitter|bungalow|maisonette|mansion|plot|home">home</span><br>in Kenya.</h1>
<p class="lead">Houses for rent and sale from owners and checked agents. Every town, every budget, no fake listings.</p></div></div>
<form class="hp-search" action="/search" method="get">
<div class="hp-tabs" role="radiogroup" aria-label="Rent or buy"><label><input type="radio" name="deal" value="rent" checked><span>🔑 Rent</span></label><label><input type="radio" name="deal" value="sale"><span>🏠 Buy</span></label></div>
<div class="hp-fields">
<label class="hp-f hp-loc"><span>Where?</span><input name="loc" list="loclist" placeholder="Estate or town, e.g. Kilimani" autocomplete="off"></label>
<datalist id="loclist">${locs.map((l) => `<option value="${esc(l.name)}${l.name === l.town ? "" : ", " + esc(l.town)}">`).join("")}</datalist>
<label class="hp-f"><span>What?</span><select name="type">${opts(TYPES.map(([s, p]) => [s, p]), "houses")}</select></label>
<label class="hp-f"><span>Max budget</span><input name="max" inputmode="numeric" placeholder="KES"></label>
<button class="btn btn-sun hp-go">Search homes <span aria-hidden="true">→</span></button></div></form>
<div class="hp-quick">${quick.map(([h, t]) => `<a href="${h}">${esc(t)}</a>`).join("")}</div>
<div class="hp-check"><div><b>Check a number before you pay</b><span>Mulika Mwizi shows scam reports for any phone, till or paybill number.</span></div>
<form action="/mulika-mwizi" method="get"><input name="check" inputmode="tel" placeholder="e.g. 0712 345 678" aria-label="Phone, till or paybill number" required><button>Check</button></form></div>
</div>
<section class="wrap hp-sec"><div class="hp-h hp-row"><div><span class="hp-eyebrow">Fresh on the market</span><h2>Fresh homes</h2></div><a class="hp-more" href="/houses-for-rent/">See all →</a></div>
${latest.length ? `<div class="grid" id="feed" data-more="${counts.live > latest.length ? 1 : 0}">${latest.map(card).join("")}</div><p class="feed-end" id="feed-end" hidden>You have seen every home. New ones are added daily.</p>` : `<div class="hp-emptyc"><span>🏗️</span><div><b>We are just opening!</b><p>Be among the first landlords and agents to list in your area. It's free.</p></div><a class="btn btn-sun" href="/post">Post a property free</a></div>`}
<div class="hp-ask"><p>Can't find the right home? Tell us what you need and a verified agent in that area finds it for you.</p><a class="btn" href="/find-an-agent">Ask an agent</a></div></section>
<div class="wrap">${plannerHtml(false)}</div>
<section class="wrap hp-sec"><div class="hp-h"><span class="hp-eyebrow">Browse</span><h2>What kind of keja?</h2></div>
<div class="hp-cats">${cats.map(([t, e, n, d], i) => `<a class="hp-cat c${i % 4}" href="/${t}-for-${d}/"><span class="hp-ce">${e}</span><b>${n}</b><small>${d === "rent" ? "For rent" : "For sale"} →</small></a>`).join("")}</div></section>
<section class="hp-steps-w"><div class="wrap hp-sec">
<div class="hp-h"><span class="hp-eyebrow">How it works</span><h2>House hunting, minus the stress</h2></div>
<div class="hp-steps">
<div class="hp-step"><i>1</i><b>🔎 Search</b><p>Filter by estate, budget, bedrooms and must-haves like water, parking or a lift.</p></div>
<div class="hp-step"><i>2</i><b>✅ Check</b><p>Every listing is reviewed. Agents show their EARB number and viewing fee upfront.</p></div>
<div class="hp-step"><i>3</i><b>📞 Call or WhatsApp</b><p>Talk to the owner or agent directly, book a viewing and see the house yourself.</p></div>
<div class="hp-step"><i>4</i><b>🎉 Move in</b><p>Sign, pay safely after viewing, and book a checked mover if you need one.</p></div>
</div></div></section>
<section class="hp-stats"><div class="wrap hp-stats-in">
<div><b data-count="${counts.towns}">${counts.towns}</b><span>towns covered</span></div>
<div><b data-count="${counts.locs}">${counts.locs}</b><span>estates and areas</span></div>
<div><b>KES 0</b><span>to list or search</span></div>
<div><b>24h</b><span>listing review</span></div></div></section>
<section class="wrap hp-sec hp-kili"><div class="hp-h hp-row"><div><span class="hp-eyebrow">📍 Area spotlight</span><h2>Living in Kilimani</h2></div><a class="hp-more" href="/apartments-for-rent/kilimani/">Kilimani apartments →</a></div>
<p class="hp-kili-p">Leafy streets, modern towers with lifts, gyms and backup water, and a short ride to the CBD, Yaya Centre and Westlands. One of Nairobi's favourite places to rent.</p>
<div class="hp-mosaic">
<a class="m0" href="/apartments-for-rent/kilimani/"><img src="/img/kilimani-heights.webp" alt="Apartment blocks on a tree-lined street in Kilimani" loading="lazy" width="900" height="589"><span>Apartments for rent</span></a>
<a class="m1" href="/apartments-for-rent/kilimani/2-bedroom/"><img src="/img/kilimani-residence.webp" alt="High-rise residence with a gated entrance in Kilimani" loading="lazy" width="720" height="767"><span>2 bedrooms</span></a>
<a class="m2" href="/apartments-for-sale/kilimani/"><img src="/img/kilimani-tower-entrance.webp" alt="Lit lobby entrance of a Kilimani apartment tower" loading="lazy" width="720" height="754"><span>Apartments for sale</span></a>
<a class="m3" href="/apartments-for-rent/kilimani/1-bedroom/"><img src="/img/kilimani-apartments.webp" alt="Apartments behind jacaranda trees in Kilimani" loading="lazy" width="720" height="758"><span>1 bedroom</span></a>
<a class="m4" href="/apartments-for-rent/kilimani/3-bedroom/"><img src="/img/kilimani-towers.webp" alt="Residential tower with a landscaped gate in Kilimani" loading="lazy" width="900" height="548"><span>3 bedrooms</span></a>
</div></section>
<section class="wrap hp-sec"><div class="hp-h hp-row"><div><span class="hp-eyebrow">Near you</span><h2>Browse by town</h2></div><a class="hp-more" href="/locations/">All locations →</a></div>
<div class="hp-towns">${towns.map((t, i) => `<a class="t${i % 5}" href="/houses-for-rent/${t.slug}/"><b>${esc(t.name)}</b><span>${t.n ? plural(t.n, "home") : "Listings opening"}</span></a>`).join("")}</div></section>
${latestPosts(3).length ? `<section class="wrap hp-sec"><div class="hp-h hp-row"><div><span class="hp-eyebrow">Guides</span><h2>House hunting tips</h2></div><a class="hp-more" href="/blog/">All guides →</a></div>${blogCards(latestPosts(3))}</section>` : ""}
<section class="wrap"><div class="hp-cta hp-cta-img"><div class="hp-cta-txt"><h2>Got a house to rent or sell?</h2><p>List it free in minutes. Reach serious tenants and buyers across Kenya.</p><div class="hp-cta-btns"><a class="btn hp-cta-b" href="/post">Post a property free</a><a class="btn hp-cta-b2" href="/houses-for-rent/">Find a home</a></div></div></div></section>
<script src="/js/fx.js?v=2" defer></script>`;
  const ld = [{ "@context": "https://schema.org", "@type": "Organization", name: SITE.brand, alternateName: SITE.name, url: c.origin, logo: `${c.origin}/img/icon-512.png`, email: SITE.email, slogan: SITE.tagline, areaServed: "KE",
      parentOrganization: { "@type": "Organization", name: SITE.company } },
    { "@context": "https://schema.org", "@type": "WebSite", name: SITE.brand, alternateName: SITE.name, url: c.origin + "/", inLanguage: "en-KE",
      potentialAction: { "@type": "SearchAction", target: `${c.origin}/search?loc={search_term_string}`, "query-input": "required name=search_term_string" } }];
  return page({ body, user, canonical: "/", origin: c.origin, title: "", desc: "Plug wa Keja (House Hunting Kenya): verified houses, apartments, bedsitters and land for rent and sale in Nairobi, Mombasa, Kisumu, Nakuru and every major town. No fake listings.",
    head: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>` });
}

// The budget planner (homepage and /budget-planner). `full` adds the other-costs inputs.
export function plannerHtml(full) {
  return `<div class="kb" id="kb">
<div class="kb-l">
<span class="kb-k">🧮 Budget planner</span>
<h2>How much keja can you afford?</h2>
<p class="kb-sub">Slide to your monthly take-home pay. We'll suggest a rent limit and the cash you need to move in.</p>
<label class="kb-lab" for="kb-inc">Monthly take-home pay</label>
<div class="kb-inc"><b id="kb-incv">KES 60,000</b></div>
<input type="range" id="kb-inc" min="10000" max="500000" step="5000" value="60000" aria-describedby="kb-out">
<div class="kb-row"><span>How much of your pay for rent?</span><div class="kb-seg" role="radiogroup" aria-label="Share of pay for rent">
<button type="button" data-p="25">25%</button><button type="button" data-p="30" class="on">30%</button><button type="button" data-p="35">35%</button></div></div>
<div class="kb-row"><span>Deposit the landlord asks for</span><div class="kb-seg" role="radiogroup" aria-label="Deposit months">
<button type="button" data-d="1" class="on">1 month</button><button type="button" data-d="2">2 months</button><button type="button" data-d="3">3 months</button></div></div>
${full ? `<div class="kb-xs"><span class="kb-lab">Your other monthly costs (optional)</span><div class="kb-xg">
<label>Transport<input class="kb-x" inputmode="numeric" placeholder="KES"></label><label>Food<input class="kb-x" inputmode="numeric" placeholder="KES"></label>
<label>Power and water<input class="kb-x" inputmode="numeric" placeholder="KES"></label><label>Everything else<input class="kb-x" inputmode="numeric" placeholder="KES"></label></div>
<p class="kb-left" id="kb-left" hidden></p></div>` : ""}
<div class="kb-out" id="kb-out" aria-live="polite">
<div><small>Aim for rent up to</small><b id="kb-rent">KES 18,000</b><i>per month</i></div>
<div><small>Cash to move in</small><b id="kb-cash">KES 36,000</b><i id="kb-cashi">1st month + 1 month deposit</i></div></div>
<a class="btn btn-sun kb-go" id="kb-go" href="/search?deal=rent&amp;max=18000">Show homes up to <span id="kb-gov">KES 18,000</span> →</a>
<p class="kb-note">A common rule of thumb is to keep rent to about a third of your pay or less. Always confirm the deposit and any viewing fee before you pay.</p>
</div>
<div class="kb-r" aria-hidden="true"><svg viewBox="0 0 420 400" class="kb-svg">
<circle class="kb-sun" cx="340" cy="70" r="34" fill="#E0A93B"/>
<g class="kb-cloud c1"><ellipse cx="80" cy="70" rx="38" ry="16" fill="#fff"/><ellipse cx="105" cy="60" rx="26" ry="18" fill="#fff"/></g>
<g class="kb-cloud c2"><ellipse cx="250" cy="40" rx="30" ry="12" fill="#fff"/><ellipse cx="270" cy="33" rx="20" ry="13" fill="#fff"/></g>
<rect x="0" y="330" width="420" height="70" fill="#9DB07A"/><rect x="0" y="352" width="420" height="26" fill="#4A4A4A"/>
<g class="kb-dash"><rect x="10" y="363" width="26" height="4" fill="#CFE3D6"/><rect x="70" y="363" width="26" height="4" fill="#CFE3D6"/><rect x="130" y="363" width="26" height="4" fill="#CFE3D6"/><rect x="190" y="363" width="26" height="4" fill="#CFE3D6"/><rect x="250" y="363" width="26" height="4" fill="#CFE3D6"/><rect x="310" y="363" width="26" height="4" fill="#CFE3D6"/><rect x="370" y="363" width="26" height="4" fill="#CFE3D6"/></g>
<g id="kb-bld"></g>
<g class="kb-tree"><rect x="52" y="290" width="8" height="42" fill="#8a5a2b"/><circle cx="56" cy="282" r="24" fill="#7E9663"/></g>
<g class="kb-tree"><rect x="358" y="296" width="7" height="36" fill="#8a5a2b"/><circle cx="361" cy="288" r="20" fill="#7E9663"/></g>
<g class="kb-mat"><rect x="0" y="336" width="64" height="24" rx="6" fill="#2E9469"/><rect x="6" y="340" width="12" height="9" rx="2" fill="#EEF5F0"/><rect x="22" y="340" width="12" height="9" rx="2" fill="#EEF5F0"/><rect x="38" y="340" width="12" height="9" rx="2" fill="#EEF5F0"/><rect x="0" y="352" width="64" height="3" fill="#CFE3D6"/><circle cx="14" cy="361" r="5" fill="#1D2A23"/><circle cx="50" cy="361" r="5" fill="#1D2A23"/></g>
<g class="kb-tag"><rect id="kb-tagbg" x="0" y="0" width="150" height="34" rx="17" fill="#1D2A23"/><text id="kb-tagt" x="75" y="22" text-anchor="middle" fill="#fff" font-size="14" font-weight="800" font-family="Outfit,sans-serif">Your keja</text></g>
</svg></div>
</div>${full ? "" : `<p class="kb-note"><a href="/budget-planner">Open the full budget planner</a> to add transport, food and bills.</p>`}`;
}

// Parse /{type}-for-{deal}/{loc}/{n}-bedroom/ or /search?...
export function parseSearch(url, segs) {
  const q = url.searchParams;
  const s = { deal: "rent", type: "houses", loc: "", beds: "", min: q.get("min") || "", max: q.get("max") || "", furnished: q.get("furnished") || "",
    lister: q.get("lister") || "", amen: q.getAll("amen"), sort: q.get("sort") || "new", page: Math.max(1, parseInt(q.get("page")) || 1), text: q.get("q") || "" };
  if (segs) {
    const m = segs[0].match(/^([a-z-]+)-for-(rent|sale)$/);
    s.type = m[1]; s.deal = m[2];
    s.loc = segs[1] || "";
    const b = segs[2]?.match(/^(\d)-bedroom$/);
    if (b) s.beds = b[1];
    if (q.get("beds")) s.beds = q.get("beds");
  } else {
    s.deal = q.get("deal") === "sale" ? "sale" : "rent";
    s.type = TYPE_ONE[q.get("type")] ? q.get("type") : "houses";
    s.beds = q.get("beds") || "";
  }
  s.min = s.min.replace(/\D/g, ""); s.max = s.max.replace(/\D/g, "");
  return s;
}

export function searchPath(s, extra = {}) {
  const t = { ...s, ...extra };
  let p = `/${t.type}-for-${t.deal}/`;
  if (t.loc) p += `${t.loc}/`;
  if (t.loc && t.beds && t.beds !== "0") p += `${t.beds}-bedroom/`;
  const q = new URLSearchParams();
  if (t.beds && (!t.loc || t.beds === "0")) q.set("beds", t.beds);
  for (const k of ["min", "max", "furnished", "lister"]) if (t[k]) q.set(k, t[k]);
  for (const a of t.amen || []) q.append("amen", a);
  if (t.sort && t.sort !== "new") q.set("sort", t.sort);
  if (t.page > 1) q.set("page", t.page);
  const qs = q.toString();
  return p + (qs ? "?" + qs : "");
}

export function searchWhere(s, loc) {
  const where = ["l.status='live'", "l.expires>?", "l.deal=?"], p = [Date.now(), s.deal];
  if (s.type === "houses") where.push(`l.type IN (${HOME_TYPES.map(() => "?").join(",")})`), p.push(...HOME_TYPES);
  else where.push("l.type=?"), p.push(s.type);
  if (loc) {
    if (loc.level === "town") where.push("loc.town_slug=?"), p.push(loc.town_slug);
    else where.push("l.location_id=?"), p.push(loc.id);
  }
  if (s.beds !== "" && s.beds != null) { if (s.beds === "4") where.push("l.bedrooms>=4"); else where.push("l.bedrooms=?"), p.push(+s.beds); }
  if (s.min) where.push("l.price>=?"), p.push(+s.min);
  if (s.max) where.push("l.price<=?"), p.push(+s.max);
  if (s.furnished) where.push("l.furnished=1");
  if (LISTER[s.lister]) where.push("l.lister=?"), p.push(s.lister);
  for (const a of s.amen || []) if (AMENITY[a]) where.push("l.amenities LIKE ?"), p.push(`%"${a}"%`);
  return { W: where.join(" AND "), p };
}

export async function results(c, s) {
  const { db, user } = c;
  let loc = null;
  if (s.loc) {
    loc = await db.one("SELECT * FROM locations WHERE slug=?", s.loc);
    if (!loc) return null;
  }
  const { W, p } = searchWhere(s, loc);
  const order = { new: "l.featured DESC, l.created DESC", cheap: "l.price ASC", dear: "l.price DESC", views: "l.views DESC" }[s.sort] || "l.created DESC";
  const total = (await db.one(`SELECT COUNT(*) AS n FROM listings l JOIN locations loc ON loc.id=l.location_id WHERE ${W}`, ...p)).n;
  const per = 24;
  const rows = await db.all(`SELECT ${LIST_COLS} FROM listings l JOIN locations loc ON loc.id=l.location_id WHERE ${W} ORDER BY ${order} LIMIT ${per} OFFSET ${(s.page - 1) * per}`, ...p);

  const what = s.beds && s.beds !== "0" ? `${s.beds === "4" ? "4+" : s.beds}-bedroom ${TYPE_PLURAL[s.type].toLowerCase()}` : s.beds === "0" ? "Bedsitters and studios" : TYPE_PLURAL[s.type];
  const where_ = loc ? (loc.level === "town" ? loc.name : `${loc.name}, ${loc.town}`) : "Kenya";
  const h1 = `${what} for ${s.deal === "rent" ? "rent" : "sale"} in ${where_}`;
  const desc = `${total ? plural(total, "verified listing") : "Verified listings"} of ${what.toLowerCase()} for ${s.deal} in ${where_}. Posted by owners and registered agents on ${SITE.brand}.`;
  const estates = loc?.level === "town" ? await db.all("SELECT slug,name FROM locations WHERE town_slug=? AND level='estate' AND hidden=0 ORDER BY name", loc.town_slug) : [];
  const locs = await db.all("SELECT slug,name,town,level FROM locations WHERE hidden=0 ORDER BY town, level DESC, name");
  const filters = `<form class="filters" method="get" action="/search" id="filters">
<input type="hidden" name="sort" value="${esc(s.sort)}">
<div class="seg"><label><input type="radio" name="deal" value="rent"${s.deal === "rent" ? " checked" : ""}><span>Rent</span></label><label><input type="radio" name="deal" value="sale"${s.deal === "sale" ? " checked" : ""}><span>Buy</span></label></div>
<label class="f"><span>Location</span><select name="loc"><option value="">All of Kenya</option>${groupLocs(locs, s.loc)}</select></label>
<label class="f"><span>Property type</span><select name="type">${opts(TYPES.map(([a, b]) => [a, b]), s.type)}</select></label>
<label class="f"><span>Bedrooms</span><select name="beds">${opts([["", "Any"], ["0", "Bedsitter / studio"], ["1", "1"], ["2", "2"], ["3", "3"], ["4", "4 or more"]], s.beds)}</select></label>
<div class="f2"><label class="f"><span>Min KES</span><input name="min" inputmode="numeric" value="${esc(s.min)}"></label><label class="f"><span>Max KES</span><input name="max" inputmode="numeric" value="${esc(s.max)}"></label></div>
<label class="f"><span>Listed by</span><select name="lister">${opts([["", "Anyone"], ["owner", "Owner (no agent)"], ["caretaker", "Caretaker"], ["tenant", "Outgoing tenant"], ["agent", "Registered agent"]], s.lister)}</select></label>
<label class="chk"><input type="checkbox" name="furnished" value="1"${s.furnished ? " checked" : ""}> Furnished only</label>
<details${s.amen.length ? " open" : ""}><summary>Amenities</summary><div class="amen">${AMENITIES.map(([k, t]) => `<label class="chk"><input type="checkbox" name="amen" value="${k}"${s.amen.includes(k) ? " checked" : ""}> ${t}</label>`).join("")}</div></details>
<button class="btn btn-sun">Show homes</button></form>`;
  const word = s.deal === "rent" ? "rent" : "buy";
  const intro = !loc || loc.level === "town" ? `<div class="guide"><h2>${esc(what)} for ${s.deal} in ${esc(where_)}</h2>
<p>Looking to ${word} in ${esc(where_)}? ${SITE.brand} lists ${esc(what.toLowerCase())} posted by owners, outgoing tenants and EARB-registered agents, and our team checks every listing before it goes live.${estates.length ? ` Popular areas include ${estates.slice(0, 8).map((e) => `<a href="/${s.type}-for-${s.deal}/${e.slug}/">${esc(e.name)}</a>`).join(", ")}.` : ""}</p>
<p>Filter by price, bedrooms, furnishing and amenities such as reliable water, backup power, parking and security. Agents show their viewing fee up front, and you can <a href="/mulika-mwizi">check any phone or M-Pesa number</a> before you pay. Too busy to search? <a href="/find-an-agent">Hire a verified agent</a> to find a home for you, and read our <a href="/blog/">house hunting guides</a>.</p></div>` : "";
  const saved = await isSaved(c, s);
  const pager = total > per ? `<nav class="pager">${s.page > 1 ? `<a href="${searchPath(s, { page: s.page - 1 })}">Previous</a>` : ""}<span>Page ${s.page} of ${Math.ceil(total / per)}</span>${s.page * per < total ? `<a href="${searchPath(s, { page: s.page + 1 })}">Next</a>` : ""}</nav>` : "";
  const sorts = [["new", "Newest"], ["cheap", "Cheapest"], ["dear", "Most expensive"], ["views", "Most viewed"]];
  const body = `<div class="wrap crumbs"><a href="/">Home</a> › <a href="/${s.type}-for-${s.deal}/">${esc(TYPE_PLURAL[s.type])} for ${s.deal}</a>${loc ? (loc.level === "estate" ? ` › <a href="/${s.type}-for-${s.deal}/${loc.town_slug}/">${esc(loc.town)}</a> › ${esc(loc.name)}` : ` › ${esc(loc.name)}`) : ""}</div>
<div class="wrap results"><aside><button class="btn btn-ghost show-f" onclick="document.getElementById('filters').classList.toggle('open')">Filters</button>${filters}</aside>
<section id="results"><div class="r-head"><div><h1>${esc(h1)}</h1><p class="muted">${plural(total, "home")} found</p></div>
<div class="sort">${sorts.map(([k, t]) => `<a href="${searchPath(s, { sort: k, page: 1 })}"${s.sort === k ? ' aria-current="true"' : ""}>${t}</a>`).join("")}</div></div>
${estates.length ? `<div class="chips chips-l">${estates.map((e) => `<a href="/${s.type}-for-${s.deal}/${e.slug}/">${esc(e.name)}</a>`).join("")}</div>` : ""}
<div class="r-tools"><form method="post" action="/save-search"><input type="hidden" name="path" value="${esc(searchPath(s, { sort: "new", page: 1 }))}"><input type="hidden" name="label" value="${esc(h1 + (s.max ? ", up to " + kes(s.max) : ""))}">
<button class="btn btn-ghost sm r-save"${saved ? ' aria-pressed="true"' : ""}>${ICON.bell}${saved ? "Alert on: we email you new matches" : "Save this search and get alerts"}</button></form>
${rows.length ? `<button type="button" class="btn btn-ghost sm" id="map-btn" aria-expanded="false">${ICON.pin}Map</button>` : ""}</div>
${rows.length ? `<div id="rmap" class="map rmap" hidden></div><script type="application/json" id="pts">${JSON.stringify(rows.map((l) => { const pt = publicPoint(l); return { u: listingUrl(l), t: l.title, p: kes(l.price), lat: pt.lat, lng: pt.lng, x: pt.exact ? 1 : 0 }; })).replace(/</g, "\\u003c")}</script>` : ""}
${rows.length ? `<div class="grid">${rows.map(card).join("")}</div>${pager}` : empty(`No ${what.toLowerCase()} for ${s.deal} in ${esc(where_)} yet.`, `<a class="btn" href="/find-an-agent${loc ? "?loc=" + loc.slug : ""}">Ask a verified agent to find one</a> <a class="btn btn-ghost" href="/post">List a property here</a>`)}
${loc?.guide ? `<div class="guide"><h2>Living in ${esc(loc.name)}</h2>${esc(loc.guide).replace(/\n/g, "<br>")}</div>` : intro}
</section></div>`;
  const filtered = s.min || s.max || s.furnished || s.lister || s.amen.length || s.sort !== "new" || s.page > 1;
  const core = ["houses", "land", "commercial", "apartments", "bedsitters"].includes(s.type) && !s.beds && (!loc || loc.level === "town");
  const cpath = searchPath({ ...s, min: "", max: "", furnished: "", lister: "", amen: [], sort: "new", page: 1 });
  const crumbs = [["Home", "/"], [`${TYPE_PLURAL[s.type]} for ${s.deal}`, `/${s.type}-for-${s.deal}/`]];
  if (loc) { if (loc.level === "estate") crumbs.push([loc.town, `/${s.type}-for-${s.deal}/${loc.town_slug}/`]); crumbs.push([loc.name, `/${s.type}-for-${s.deal}/${loc.slug}/`]); }
  const ld = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs.map(([n, u], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: c.origin + u })) };
  return page({ title: h1, desc, body, user, canonical: cpath, noindex: filtered || (!total && !core), origin: c.origin,
    head: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>` });
}

function groupLocs(locs, sel) {
  let out = "", town = null;
  for (const l of locs) {
    if (l.town !== town) { if (town) out += "</optgroup>"; town = l.town; out += `<optgroup label="${esc(town)}">`; }
    out += `<option value="${l.slug}"${l.slug === sel ? " selected" : ""}>${l.level === "town" ? "All of " + esc(l.name) : esc(l.name)}</option>`;
  }
  return out + "</optgroup>";
}

// Turn the home search box (free text) into a location page.
export async function searchRedirect(c, url) {
  const q = url.searchParams;
  const raw = (q.get("loc") || "").split(",")[0].trim().toLowerCase();
  let slug = q.get("loc") && /^[a-z0-9-]+$/.test(q.get("loc")) ? q.get("loc") : "";
  if (raw && !slug) {
    const m = await c.db.one("SELECT slug FROM locations WHERE lower(name)=? ORDER BY level='town' DESC LIMIT 1", raw)
      || await c.db.one("SELECT slug FROM locations WHERE lower(name) LIKE ? ORDER BY level='town' DESC LIMIT 1", `%${raw}%`);
    slug = m?.slug || "";
  }
  const s = parseSearch(url, null);
  s.loc = slug;
  return searchPath(s);
}

// Agent listings never send the exact point to the browser: the circle centre is moved
// 120-220 m in a direction fixed per listing, and the circle (400 m) still covers the building.
export function publicPoint(l) {
  if (l.exact_pin) return { lat: l.lat, lng: l.lng, exact: true };
  const ang = ((l.id * 137.508) % 360) * Math.PI / 180, d = 120 + (l.id * 53) % 100;
  return {
    lat: +(l.lat + (d * Math.cos(ang)) / 111320).toFixed(5),
    lng: +(l.lng + (d * Math.sin(ang)) / (111320 * Math.cos(l.lat * Math.PI / 180))).toFixed(5),
    exact: false,
  };
}

export async function listing(c, id) {
  const { db, user } = c;
  const l = await db.one(`SELECT l.*, loc.name AS loc_name, loc.town, loc.town_slug, loc.slug AS loc_slug, u.name AS u_name, COALESCE((SELECT phone FROM users ag WHERE ag.id=l.agent_id), u.phone) AS u_phone, (SELECT COALESCE(company,name) FROM users ag WHERE ag.id=l.agent_id) AS ag_name, u.company AS u_company, u.verified AS u_verified, u.created AS u_created
    FROM listings l JOIN locations loc ON loc.id=l.location_id JOIN users u ON u.id=l.user_id WHERE l.id=?`, id);
  const mine = user && (user.id === l?.user_id || user.admin);
  if (!l || (!["live", "taken"].includes(l.status) && !mine)) return null;
  if (!mine) c.ctx.waitUntil(db.run("UPDATE listings SET views=views+1 WHERE id=?", id));
  const photos = await db.all("SELECT id FROM photos WHERE listing_id=? ORDER BY ord", id);
  const pt = publicPoint(l);
  const amen = JSON.parse(l.amenities || "[]");
  const fav = user ? await db.one("SELECT 1 AS y FROM favourites WHERE user_id=? AND listing_id=?", user.id, id) : null;
  const mm = l.u_phone ? await db.one("SELECT (SELECT COUNT(*) FROM scam_reports WHERE number=? AND status='verified') AS bad, (SELECT COUNT(*) FROM scam_reports WHERE number=? AND status='pending') AS pending", l.u_phone, l.u_phone) : null;
  const mmLine = !mm ? "" : mm.bad
    ? `<p class="l-check bad">${ICON.shield}<span>Warning: this lister's number has ${plural(mm.bad, "confirmed scam story", "confirmed scam stories")} on Mulika Mwizi. Do not send money. <a href="/mulika-mwizi?check=${l.u_phone}">See details</a></span></p>`
    : mm.pending ? `<p class="l-check bad">${ICON.shield}<span>This lister's number has a story waiting for review on Mulika Mwizi. Be very careful. <a href="/mulika-mwizi?check=${l.u_phone}">See details</a></span></p>`
    : `<p class="l-check">${ICON.shield}<span>Lister's number checked on Mulika Mwizi: no scam stories. That does not prove it is safe, so view first and pay later.</span></p>`;
  const facts = [
    ["Type", TYPE_ONE[l.type]],
    ...(["land", "commercial"].includes(l.type) ? [] : [["Bedrooms", l.bedrooms || "Bedsitter / studio"], ["Bathrooms", l.bathrooms || "–"], ["Furnished", l.furnished ? "Yes" : "No"]]),
    ["Location", `${l.loc_name}, ${l.town}`],
    ["Listed", ago(l.created)],
    ["Listed by", LISTER[l.lister]],
    ...(l.deal === "rent" && l.deposit ? [["Deposit", plural(l.deposit, "month") + " rent"]] : []),
    ["Viewing", l.lister === "agent" && l.viewing_fee ? `${kes(l.viewing_fee)} viewing fee, paid to the agent` : "Free viewing"],
  ];
  const ex = (() => { try { return JSON.parse(l.extras || "{}") || {}; } catch { return {}; } })();
  const exRows = [["Water (estimate)", ex.water], ["Garbage", ex.garbage], ["Service charge", ex.service]].filter(([, v]) => v > 0);
  const exSum = exRows.reduce((a, [, v]) => a + v, 0);
  const cost = l.deal !== "rent" ? "" : `<div class="box cost" data-total="${l.price + exSum}"><h2>True monthly cost</h2>
<div><span>Rent</span><span>${kes(l.price)}</span></div>${exRows.map(([k, v]) => `<div><span>${k}</span><span>${kes(v)}</span></div>`).join("")}
<div class="cost-t"><span>Total each month</span><span>${kes(l.price + exSum)}</span></div>
${l.deposit ? `<div class="cost-m"><span>Cash to move in (first month + ${plural(l.deposit, "month")} deposit)</span><span>${kes(l.price * (1 + l.deposit))}</span></div>` : ""}
<p class="small muted">${exRows.length ? "Extras are the lister's own figures. Power tokens are not included." : `The lister has not given water, garbage or service charges. <a href="/blog/hidden-charges-nairobi-rentals/">Ask about these before you pay</a>.`}</p>
<p class="small cost-fit" id="cost-fit" hidden></p></div>`;
  const mine2 = user && (user.id === l.user_id || user.id === l.agent_id);
  const view = l.status !== "live" || mine2 ? "" : await (async () => {
    const v = await myViewing(c, l.id), fee = l.lister === "agent" && l.viewing_fee ? `Viewing fee ${kes(l.viewing_fee)}, paid to the agent at the viewing.` : "Viewing is free.";
    if (v) return `<div class="box" id="viewing"><b>Your viewing</b><p>${esc(v.when)}</p><p class="small"><b>${v.state}</b>. ${fee}</p>
<form method="post" action="/viewing-action"><input type="hidden" name="id" value="${v.id}"><button class="btn btn-ghost sm" name="act" value="cancel">Cancel viewing</button></form></div>`;
    return `<div class="box" id="viewing"><b>Book a viewing</b>
${user ? `<form method="post" action="/viewing" class="enq"><input type="hidden" name="listing" value="${l.id}">
<label class="f"><span>Day</span><select name="day">${opts(nextDays(), "")}</select></label>
<label class="f"><span>Time</span><select name="slot">${opts(SLOTS, "morning")}</select></label>
<p class="small muted">${fee} Never pay a deposit before you have seen the house.</p>
<button class="btn btn-sun wide">Request this viewing</button></form>` : `<p class="small muted">${fee}</p><a class="btn btn-sun wide" href="/login?next=${encodeURIComponent(listingUrl(l))}">Sign in to book a viewing</a>`}</div>`;
  })();
  const flash = c.url.searchParams.get("booked") ? `<div class="note">Viewing requested. The lister will confirm, and this home is now in your Saved list.</div>` : c.url.searchParams.get("sent") ? `<div class="note">Message sent.</div>` : "";
  const expired = l.status === "live" && l.expires < Date.now();
  const status = l.status === "taken" ? `<div class="note note-warn">This home has been let or sold.</div>`
    : expired ? `<div class="note note-warn">This listing has not been confirmed in the last 30 days and may no longer be available.</div>`
    : l.status !== "live" ? `<div class="note">Only you can see this listing. Status: <b>${esc(l.status)}</b>${l.note ? ` — ${esc(l.note)}` : ""}</div>` : "";
  const msg = encodeURIComponent(`Hi, I saw your listing "${l.title}" on House Hunting Kenya (${c.origin}${listingUrl(l)}). Is it still available?`);
  const contact = !user
    ? `<a class="btn btn-sun wide" href="/login?next=${encodeURIComponent(listingUrl(l))}">Sign in to contact</a><p class="muted small">A free account keeps scammers out and lets you save homes.</p>`
    : user.id === l.user_id ? `<a class="btn wide" href="/post?edit=${l.id}">Edit listing</a>`
    : `<form method="post" action="/enquire" class="enq"><input type="hidden" name="listing" value="${l.id}">
<label class="f"><span>Message ${esc((l.ag_name || l.u_name).split(" ")[0])}</span><textarea name="message" rows="4" required>Hi, is this home still available? I would like to book a viewing.</textarea></label>
<button class="btn btn-sun wide">Send message</button></form>
${l.u_phone ? `<div class="reveal"><a class="btn btn-ghost wide" href="tel:+${l.u_phone}">Call +${l.u_phone}</a><a class="btn btn-wa wide" href="https://wa.me/${l.u_phone}?text=${msg}" target="_blank" rel="noopener">WhatsApp</a></div>` : ""}`;
  const body = `<div class="wrap crumbs"><a href="/">Home</a> › <a href="/${l.type === "land" || l.type === "commercial" ? l.type : "houses"}-for-${l.deal}/${l.town_slug}/">${esc(l.town)}</a> › <a href="/${l.type === "land" || l.type === "commercial" ? l.type : "houses"}-for-${l.deal}/${l.loc_slug}/">${esc(l.loc_name)}</a></div>
<div class="wrap">${status}${flash}
<div class="gallery" id="gallery">${photos.length ? photos.map((p, i) => `<img src="/photo/${p.id}" alt="${esc(l.title)} photo ${i + 1}"${i ? ' loading="lazy"' : ""}>`).join("") : `<div class="noimg big">No photos yet</div>`}</div>
<div class="detail"><div>
<div class="d-head"><div><span class="tag tag-${l.lister}">${LISTER[l.lister]}</span><h1>${esc(l.title)}</h1><p class="muted">${esc(l.loc_name)}, ${esc(l.town)}</p></div>
<div class="price big">${kes(l.price)}${l.deal === "rent" ? "<small>/month</small>" : ""}</div></div>
<dl class="facts">${facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl>
${cost}
<h2>About this ${l.type === "land" ? "land" : "property"}</h2><div class="desc">${esc(l.description).replace(/\n/g, "<br>")}</div>
${amen.length ? `<h2>Amenities</h2><ul class="amen-list">${amen.map((a) => `<li>${esc(AMENITY[a] || a)}</li>`).join("")}</ul>` : ""}
<h2>Location</h2><div class="map" id="map" data-lat="${pt.lat}" data-lng="${pt.lng}" data-exact="${pt.exact ? 1 : 0}"></div>
<p class="muted small">${pt.exact ? "The pin shows the exact building." : "The circle shows the general area. The agent shares the exact building when you book a viewing."}</p>
</div><aside class="side">${view}<div class="box" id="contact">${contact}
<form method="post" action="/favourite"><input type="hidden" name="listing" value="${l.id}"><button class="btn btn-ghost wide" data-save="${l.id}"${fav ? ' aria-pressed="true"' : ""}>${ICON.heart}<span>${fav ? "Saved" : "Save home"}</span></button></form></div>
<div class="box warn"><b>Stay safe.</b> Pay a viewing fee only to the verified agent, and only the amount shown on the listing. Never pay a deposit or booking fee before you have seen the house and signed an agreement. <a href="/mulika-mwizi">Check a number on Mulika Mwizi</a> before you pay.</div>
<div class="box">${l.ag_name ? `<p class="small"><b>Viewings by <a href="/agents/${l.agent_id}">${esc(l.ag_name)}</a></b>, a verified agent chosen for this home. Messages and calls go to them.</p>` : ""}<p class="small"><b>${esc(l.u_company || l.u_name)}</b><br>${LISTER[l.lister]}${l.u_verified ? " · ID checked" : ""} · on House Hunting Kenya since ${new Date(l.u_created).getFullYear()}</p>${mmLine}
<details><summary class="small">Report this listing</summary><form method="post" action="/report" class="small"><input type="hidden" name="kind" value="listing"><input type="hidden" name="target" value="${l.id}">
<select name="reason">${opts([["fee", "Asked me to pay before viewing"], ["fake", "Fake or not available"], ["wrong", "Wrong price or details"], ["agent", "Agent posing as owner"], ["other", "Something else"]])}</select>
<button class="btn btn-ghost">Send report</button></form></details></div></aside></div></div>
<div class="wrap"><div class="box l-links mt"><b>Before you decide</b>
<a href="/blog/house-viewing-checklist-kenya/">What to check when viewing a house</a>
${l.deal === "rent" ? `<a href="/blog/hidden-charges-nairobi-rentals/">Extra charges to ask about: water, garbage, service charge</a><a href="/blog/get-rent-deposit-back-kenya/">How to protect your deposit from day one</a>` : `<a href="/blog/land-search-kenya-ardhisasa-steps/">How to do a land search before you buy</a>`}
<a href="/moving-request">Moving soon? Get quotes from verified movers</a></div></div>
<div class="sticky-cta"><div class="price">${kes(l.price)}${l.deal === "rent" ? "<small>/month</small>" : ""}</div><a class="btn btn-sun" href="#contact">${user && user.id === l.user_id ? "Manage" : "Contact"}</a></div>`;
  const ld = { "@context": "https://schema.org", "@type": "Offer", name: l.title, price: l.price, priceCurrency: "KES", url: c.origin + listingUrl(l), image: photos[0] ? `${c.origin}/photo/${photos[0].id}` : undefined };
  return page({
    title: `${l.title}, ${l.loc_name}`, desc: `${kes(l.price)}${l.deal === "rent" ? " a month" : ""}. ${String(l.description).slice(0, 130)}`, body, user,
    canonical: listingUrl(l), noindex: l.status !== "live", origin: c.origin,
    head: `<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" defer></script><script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
  });
}

export async function locationsIndex(c) {
  const locs = await c.db.all("SELECT slug,name,town,town_slug,level FROM locations WHERE hidden=0 ORDER BY town, level DESC, name");
  const byTown = {};
  for (const l of locs) (byTown[l.town] ||= []).push(l);
  const body = `<div class="wrap sec"><h1>Houses for rent and sale across Kenya</h1><p class="lead">Pick a town or estate.</p>
<div class="loc-index">${Object.entries(byTown).map(([t, ls]) => `<section><h2><a href="/houses-for-rent/${ls[0].town_slug}/">${esc(t)}</a></h2>
<p>${ls.filter((l) => l.level === "estate").map((l) => `<a href="/houses-for-rent/${l.slug}/">${esc(l.name)}</a>`).join(" · ")}</p>
<p class="small"><a href="/houses-for-sale/${ls[0].town_slug}/">Houses for sale in ${esc(t)}</a> · <a href="/land-for-sale/${ls[0].town_slug}/">Land for sale</a></p></section>`).join("")}</div></div>`;
  return page({ title: "All locations", desc: "Browse homes for rent and sale in every major Kenyan town and estate.", body, user: c.user, canonical: "/locations/", origin: c.origin });
}

const INFO = {
  safety: ["Avoid house hunting scams", "How to spot fake listings and fee scams when looking for a house in Kenya.", `
<p class="lead">Most house hunting scams follow the same pattern: pay first, see nothing. These rules keep you safe on House Hunting Kenya and anywhere else.</p>
<ol class="rules"><li><b>Pay viewing fees only to verified agents.</b> Agents set their own viewing fee and show it on the listing. Pay only that amount, only to the agent named on the listing. Owners and outgoing tenants should not charge you to view.</li>
<li><b>View before you pay anything.</b> No deposit, booking fee or "goodwill" until you have seen the house in person.</li>
<li><b>Check the agent.</b> Real estate agents must be registered with the Estate Agents Registration Board (EARB). Ask for their registration number and confirm it on the EARB register.</li>
<li><b>Pay to the right name.</b> Rent and deposits should go to the landlord or the management company, against a signed agreement and a receipt. Be careful if the M-Pesa name does not match.</li>
<li><b>Meet the caretaker and neighbours.</b> Ask a tenant in the building who the landlord is.</li>
<li><b>Too cheap is a warning.</b> A two-bedroom in Kilimani for half the usual rent is almost always a scam.</li>
<li><b>Get it in writing.</b> Agree in writing how and when your deposit will be refunded, and photograph the house when you move in.</li></ol>
<p>Lost money or nearly did? <a href="/mulika-mwizi/report">Report the scammer on Mulika Mwizi</a> so others are warned, and <a href="/mulika-mwizi">check any number</a> before you pay.</p>`],
  about: ["About House Hunting Kenya", "House Hunting Kenya (Plug wa Keja) connects tenants and buyers with checked owners, outgoing tenants and registered agents.", `
<p class="lead">${SITE.tagline}.</p>
<p>Kenyans find homes on Facebook groups, WhatsApp, Telegram and TikTok, but those places are full of fake listings, unknown agents taking viewing fees, and houses that are suddenly "taken". House Hunting Kenya keeps what works about them, people sharing real homes, and adds the checks that keep you safe.</p>
<ul><li>Every listing is reviewed before it goes live.</li><li>Agents must be registered with EARB before they can be hired.</li><li>Agents show their viewing fee up front, so you know the cost before you go.</li><li>Listings expire unless the lister confirms they are still available.</li></ul>
<p>House Hunting Kenya is free for everyone while we grow. It is run by ${SITE.company}, Nairobi.</p>`],
  terms: ["Terms of use", "Terms of use for House Hunting Kenya.", `
<p>By using House Hunting Kenya you agree to these terms. The service is run by ${SITE.company} ("we").</p>
<h2>Listings</h2><p>You may only list a property you own, manage, are leaving as a tenant with the landlord's knowledge, or are authorised to market as a registered estate agent. Listings must be accurate, show the real property and the real price. We may edit, pause or remove any listing.</p>
<h2>Fees</h2><p>Using House Hunting Kenya is currently free. Agents may charge a viewing fee that they set themselves. They must show it on the listing and must not charge more than the amount shown. Owners and outgoing tenants must not charge a viewing fee.</p>
<h2>Agents and movers</h2><p>Agents offering to find homes for clients must hold a valid EARB registration and practising certificate. Movers must be registered businesses. We check documents but do not guarantee anyone's work; agreements are between you and them.</p>
<h2>Your account</h2><p>Keep your password private. We may suspend accounts that post fake listings, ask for fees, harass users or break the law.</p>
<h2>Liability</h2><p>House Hunting Kenya is a listings platform. We are not a party to rental or sale agreements. Always view a property and confirm ownership before paying.</p>`],
  privacy: ["Privacy notice", "How House Hunting Kenya collects and uses personal data under Kenya's Data Protection Act, 2019.", `
<p>${SITE.company} is the data controller for House Hunting Kenya and handles personal data under Kenya's Data Protection Act, 2019.</p>
<h2>What we collect</h2><p>Your name, email, phone number and password (stored scrambled), the listings, photos and messages you post, and for agents and movers the registration details you send for checking. We also keep basic logs to keep the service secure.</p>
<h2>Why</h2><p>To run your account, show your listings, pass your messages to the person you contact, check agents and movers, and stop fraud.</p>
<h2>Who sees it</h2><p>Your name is shown on your listings. Your phone number is shown only to signed-in users who open your listing. We do not sell your data.</p>
<h2>Your rights</h2><p>You can ask to see, correct or delete your data at any time from your account or by emailing <a href="mailto:${SITE.email}">${SITE.email}</a>. Deleting your account removes your listings and photos.</p>`],
  "delete-account": ["Delete your account", "How to delete your House Hunting Kenya (Plug wa Keja) account and data.", `
<p class="lead">You can delete your House Hunting Kenya account and data at any time, on the website or in the House Hunting Kenya app.</p>
<h2>Delete it yourself</h2><ol class="rules"><li>Sign in at <a href="/login?next=/account%23profile">plugwakeja.com/login</a> (or in the app).</li><li>Open <b>My account</b>, then <b>Profile</b>.</li><li>Open <b>Delete my account</b>, type <b>DELETE</b> and confirm.</li></ol>
<h2>Or ask us</h2><p>Email <a href="mailto:${SITE.email}">${SITE.email}</a> from the email address on your account and ask us to delete it. We do this within 7 days.</p>
<h2>What is deleted</h2><p>Your account (name, email, phone number, password), your listings and their photos, your saved homes, and your agent or mover profile are deleted straight away.</p>
<h2>What is kept</h2><p>Messages you already sent stay with the people you sent them to. Stories you shared on Mulika Mwizi stay published as “Anonymous” without your name or contact details; ask us if you want them removed too. Records of admin actions are kept for up to 12 months for security.</p>
<h2>Delete only some data</h2><p>You can delete any single listing from <b>My account</b>, or email us to remove a specific story, comment or message.</p>`],
  contact: ["Contact us", "Contact House Hunting Kenya (Plug wa Keja) by email or WhatsApp.", `
<p class="lead">Questions about a listing, your account, agents, movers or Mulika Mwizi? We are happy to help.</p>
<div class="contact-cards"><div class="box"><h3>Email</h3><p><a href="mailto:${SITE.email}">${SITE.email}</a></p><p class="small muted">We reply within one working day.</p></div>
<div class="box"><h3>WhatsApp</h3>__WA_CONTACT__<p class="small muted">Monday to Saturday, 8 am – 6 pm.</p></div></div>
<p class="small">To report a scam, use <a href="/mulika-mwizi/report">Mulika Mwizi</a>. To report a listing, open it and tap "Report this listing". We never ask for your password or for payment by phone.</p>
<h2>Send us a message</h2>
<form method="post" action="/contact" class="form"><label class="f"><span>Your name</span><input name="name" required></label>
<label class="f"><span>Email or phone</span><input name="reply" required></label><label class="f"><span>Message</span><textarea name="message" rows="5" required></textarea></label>
<button class="btn btn-sun">Send</button></form>`],
};

export function info(c, key) {
  const [title, desc, html] = INFO[key];
  return page({ title, desc, body: `<div class="wrap prose"><h1>${title}</h1>${html}</div>`, user: c.user, canonical: "/" + key, origin: c.origin });
}

export async function sitemap(c) {
  const now = Date.now();
  const urls = ["/", "/locations/", "/agents/", "/movers/", "/find-an-agent", "/safety", "/about"];
  for (const [t] of [["houses"], ["land"], ["commercial"]]) for (const d of ["rent", "sale"]) urls.push(`/${t}-for-${d}/`);
  const have = await c.db.all(`SELECT DISTINCT loc.slug, loc.town_slug, l.deal, l.type FROM listings l JOIN locations loc ON loc.id=l.location_id WHERE ${LIVE}`, now);
  const set = new Set();
  for (const h of have) {
    const t = HOME_TYPES.includes(h.type) ? "houses" : h.type;
    set.add(`/${t}-for-${h.deal}/${h.slug}/`); set.add(`/${t}-for-${h.deal}/${h.town_slug}/`);
    if (t === "houses") set.add(`/${h.type}-for-${h.deal}/${h.slug}/`);
  }
  urls.push(...set);
  const towns = await c.db.all("SELECT slug FROM locations WHERE level='town' AND hidden=0");
  for (const t of towns) for (const d of ["rent", "sale"]) urls.push(`/houses-for-${d}/${t.slug}/`);
  for (const t of ["apartments", "bedsitters"]) urls.push(`/${t}-for-rent/`);
  urls.push("/mulika-mwizi", "/movers/", "/moving-request", "/terms", "/privacy", "/contact");
  const ls = await c.db.all(`SELECT id,title,updated FROM listings l WHERE ${LIVE} ORDER BY id DESC LIMIT 20000`, now);
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...new Set(urls)].map((u) => `<url><loc>${c.origin}${u}</loc></url>`).join("")}${sitemapUrls(c.origin).join("")}${ls.map((l) => `<url><loc>${c.origin}${listingUrl(l)}</loc><lastmod>${new Date(l.updated).toISOString().slice(0, 10)}</lastmod></url>`).join("")}</urlset>`;
  return new Response(xml, { headers: { "content-type": "application/xml" } });
}
