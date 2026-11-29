// Plug wa Keja service worker: keeps styles, scripts and photos on the phone so pages open faster,
// and shows a friendly page when there is no connection. Pages themselves always come from the network.
const V = "pk-v1";
const KEEP = /^\/(css|js|img|photo)\//;
self.addEventListener("install", (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(["/offline", "/img/logo.svg", "/img/favicon.svg"])).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  if (KEEP.test(u.pathname)) {
    e.respondWith(caches.open(V).then((c) => c.match(r).then((hit) => {
      const net = fetch(r).then((res) => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    })));
    return;
  }
  if (r.mode === "navigate") e.respondWith(fetch(r).catch(() => caches.match("/offline")));
});
