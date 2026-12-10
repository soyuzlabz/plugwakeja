// Blog: /blog/, /blog/<category>/, /blog/<slug>/, /blog/feed.xml
import { POSTS } from "./blog-data.js";
import { page, esc, SITE, appPromo } from "./ui.js";

export const CATS = {
  renting: "Renting", buying: "Buying", scams: "Avoiding scams", moving: "Moving house", areas: "Areas & estates",
  landlords: "For landlords", agents: "For agents", money: "Costs & money", news: "Property news",
};
const fmt = (d) => new Date(d + "T09:00:00+03:00").toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" });
const mins = (w) => Math.max(2, Math.round(w / 220));
const live = () => { const today = new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10); return POSTS.filter((p) => p.date <= today); };
export const latestPosts = (n = 3) => live().slice(0, n);

const cardP = (p) => `<article class="bcard"><a href="/blog/${p.slug}/"><span class="bcat">${esc(CATS[p.category])}</span><h3>${esc(p.title)}</h3><p>${esc(p.description)}</p><span class="muted small">${fmt(p.date)} · ${mins(p.words)} min read</span></a></article>`;
export const blogCards = (list) => `<div class="bgrid">${list.map(cardP).join("")}</div>`;

export function index(c, cat) {
  if (cat && !CATS[cat]) return null;
  const pg = Math.max(1, parseInt(c.url.searchParams.get("page")) || 1), per = 18;
  const all = live().filter((p) => !cat || p.category === cat);
  const list = all.slice((pg - 1) * per, pg * per);
  const title = cat ? `${CATS[cat]}: house hunting guides` : "House hunting blog: guides for renting and buying in Kenya";
  const body = `<div class="wrap sec"><p class="crumbs"><a href="/">Home</a> › ${cat ? `<a href="/blog/">Blog</a> › ${esc(CATS[cat])}` : "Blog"}</p>
<h1>${cat ? esc(CATS[cat]) : "The House Hunting Kenya blog"}</h1>
<p class="lead">Practical, honest guides to renting, buying and moving in Kenya, from how much things cost to how to spot a scam.</p>
<nav class="sort">${[["", "All"], ...Object.entries(CATS)].map(([k, t]) => `<a href="/blog/${k ? k + "/" : ""}"${(cat || "") === k ? ' aria-current="true"' : ""}>${t}</a>`).join("")}</nav>
${list.length ? blogCards(list) : `<div class="empty">No posts here yet.</div>`}
${all.length > per ? `<nav class="pager">${pg > 1 ? `<a href="?page=${pg - 1}">Newer</a>` : ""}${pg * per < all.length ? `<a href="?page=${pg + 1}">Older</a>` : ""}</nav>` : ""}</div>`;
  return page({ title, desc: cat ? `${CATS[cat]}: practical guides for house hunters in Kenya from Plug wa Keja, covering costs, estates, your rights and how to avoid scams.` : "Guides for house hunters in Kenya: renting, buying, moving, costs, estates and how to avoid scams.", body, user: c.user,
    canonical: cat ? `/blog/${cat}/` : "/blog/", origin: c.origin, noindex: pg > 1 || !list.length,
    head: `<link rel="alternate" type="application/rss+xml" title="House Hunting Kenya blog" href="/blog/feed.xml">` });
}

export function post(c, slug) {
  const p = live().find((x) => x.slug === slug);
  if (!p) return null;
  const related = live().filter((x) => x.slug !== slug && x.category === p.category).slice(0, 3);
  const more = related.length < 3 ? live().filter((x) => x.slug !== slug && !related.includes(x)).slice(0, 3 - related.length) : [];
  const locLinks = p.locations.length ? p.locations : ["nairobi"];
  const cta = `<aside class="bcta"><h2>Looking for a home?</h2><p>Browse verified listings from owners and registered agents.</p>
<p>${locLinks.map((l) => `<a class="btn btn-sun sm" href="/houses-for-rent/${esc(l)}/">Houses for rent in ${esc(l.replace(/-/g, " ").replace(/\b\w/g, (x) => x.toUpperCase()))}</a>`).join(" ")}</p>
<p class="small"><a href="/find-an-agent">Hire a verified agent</a> · <a href="/mulika-mwizi">Check a number on Mulika Mwizi</a></p></aside>`;
  const url = `${c.origin}/blog/${p.slug}/`;
  const ld = [
    { "@context": "https://schema.org", "@type": "BlogPosting", headline: p.title, description: p.description, datePublished: p.date, dateModified: p.date,
      mainEntityOfPage: url, url, inLanguage: "en-KE", wordCount: p.words, articleSection: CATS[p.category],
      author: { "@type": "Organization", name: SITE.brand, url: c.origin }, publisher: { "@type": "Organization", name: SITE.brand, logo: { "@type": "ImageObject", url: `${c.origin}/img/icon-512.png` } } },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: c.origin + "/" }, { "@type": "ListItem", position: 2, name: "Blog", item: c.origin + "/blog/" },
      { "@type": "ListItem", position: 3, name: CATS[p.category], item: `${c.origin}/blog/${p.category}/` }, { "@type": "ListItem", position: 4, name: p.title, item: url }] },
  ];
  const body = `<div class="wrap narrow-l bpost"><p class="crumbs"><a href="/">Home</a> › <a href="/blog/">Blog</a> › <a href="/blog/${p.category}/">${esc(CATS[p.category])}</a></p>
<article><span class="bcat">${esc(CATS[p.category])}</span><h1>${esc(p.title)}</h1>
<p class="muted small">By the ${SITE.brand} team · ${fmt(p.date)} · ${mins(p.words)} min read</p>
<div class="bbody">${p.html}</div></article>${appPromo("blog", "House hunting is easier on the app")}${cta}
<p class="small"><a href="https://wa.me/?text=${encodeURIComponent(p.title + " " + url)}" target="_blank" rel="noopener">Share on WhatsApp</a> · <a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener">Share on Facebook</a> · <a href="https://x.com/intent/post?url=${encodeURIComponent(url)}&text=${encodeURIComponent(p.title)}" target="_blank" rel="noopener">Share on X</a></p>
${[...related, ...more].length ? `<section class="sec"><h2>Keep reading</h2>${blogCards([...related, ...more])}</section>` : ""}</div>`;
  return page({ title: p.title, desc: p.description, body, user: c.user, canonical: `/blog/${p.slug}/`, origin: c.origin, ogType: "article",
    head: `<meta property="article:published_time" content="${p.date}"><script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>` });
}

export function feed(c) {
  const items = live().slice(0, 30).map((p) => `<item><title>${esc(p.title)}</title><link>${c.origin}/blog/${p.slug}/</link><guid>${c.origin}/blog/${p.slug}/</guid><pubDate>${new Date(p.date + "T06:00:00+03:00").toUTCString()}</pubDate><description>${esc(p.description)}</description></item>`).join("");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${SITE.brand} blog</title><link>${c.origin}/blog/</link><description>House hunting guides for Kenya</description><language>en-ke</language>${items}</channel></rss>`,
    { headers: { "content-type": "application/rss+xml; charset=utf-8" } });
}

export const sitemapUrls = (origin) => [
  `<url><loc>${origin}/blog/</loc></url>`,
  ...Object.keys(CATS).filter((k) => live().some((p) => p.category === k)).map((k) => `<url><loc>${origin}/blog/${k}/</loc></url>`),
  ...live().map((p) => `<url><loc>${origin}/blog/${p.slug}/</loc><lastmod>${p.date}</lastmod></url>`),
];
