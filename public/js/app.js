const PAL = document.documentElement.classList.contains("pal-coast") ? { c: "#1D4FD0", f: "#C9D8F7" } : { c: "#1E6B49", f: "#CFE3D6" };
// Plug wa Keja: small enhancements. Everything still works without JavaScript.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // Confirm destructive buttons
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-confirm]");
    if (b && !confirm(b.dataset.confirm)) e.preventDefault();
  });

  // ---- Saved homes: hearts on cards and listings, without leaving the page ----
  const markSaved = (root = document) => {
    if (!$("[data-save]", root)) return;
    (markSaved.p = markSaved.p || fetch("/saved.json").then((r) => r.json()).catch(() => ({ ids: [] }))).then((d) => {
      markSaved.ids = markSaved.ids || new Set(d.ids);
      $$("[data-save]", root).forEach((b) => setSaved(b, markSaved.ids.has(+b.dataset.save)));
    });
  };
  const setSaved = (b, on) => { b.setAttribute("aria-pressed", on ? "true" : "false"); const t = $("span", b); if (t) t.textContent = on ? "Saved" : "Save home"; else b.setAttribute("aria-label", on ? "Remove from saved homes" : "Save this home"); };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-save]");
    if (!b) return;
    e.preventDefault();
    const fd = new FormData(); fd.append("listing", b.dataset.save);
    fetch("/favourite", { method: "POST", body: fd, headers: { "x-fetch": "1" } }).then((r) => {
      if (r.status === 401) { location.href = "/login?next=" + encodeURIComponent(location.pathname + location.search); return; }
      return r.json().then((d) => { if (markSaved.ids) markSaved.ids[d.saved ? "add" : "delete"](+b.dataset.save); $$('[data-save="' + b.dataset.save + '"]').forEach((x) => setSaved(x, d.saved)); });
    }).catch(() => b.closest("form") && b.closest("form").submit());
  });

  // ---- Budget from the planner: mark homes that fit ----
  const budget = () => { try { return +localStorage.getItem("pk_budget") || 0; } catch { return 0; } };
  const markBudget = (root = document) => {
    const b = budget(); if (!b) return;
    $$(".card[data-deal=rent]", root).forEach((c) => { if (+c.dataset.price <= b && !$(".fit", c)) { const t = document.createElement("span"); t.className = "fit"; t.textContent = "Within your budget"; $(".card-b", c).append(t); } });
    const fit = $("#cost-fit");
    if (fit) { const tot = +fit.closest(".cost").dataset.total, d = b - tot; fit.hidden = false; fit.classList.toggle("over", d < 0);
      fit.textContent = d >= 0 ? "KES " + d.toLocaleString("en-KE") + " under the rent limit from your budget planner." : "KES " + (-d).toLocaleString("en-KE") + " over the rent limit from your budget planner."; }
    const max = $(".hp-search [name=max]"); if (max && !max.value) max.placeholder = "Your limit: " + b.toLocaleString("en-KE");
  };
  const refresh = (root) => { markSaved(root); markBudget(root); };
  refresh();

  // ---- Home feed: more homes load as you scroll ----
  const feed = $("#feed");
  if (feed && feed.dataset.more === "1" && "IntersectionObserver" in window) {
    let pg = 2, busy = false; const end = $("#feed-end"), mark = document.createElement("div"); feed.after(mark);
    const io = new IntersectionObserver((es) => {
      if (!es[0].isIntersecting || busy) return; busy = true;
      fetch("/feed?page=" + pg).then((r) => r.text().then((h) => {
        const t = document.createElement("template"); t.innerHTML = h; const n = t.content.children.length; feed.append(t.content); refresh(feed); pg++; busy = false;
        if (r.headers.get("x-more") !== "1" || !n) { io.disconnect(); mark.remove(); if (end) end.hidden = false; }
      })).catch(() => { busy = false; });
    }, { rootMargin: "600px" });
    io.observe(mark);
  }

  // ---- Search: filters update the results without a full reload ----
  const ff = $("#filters");
  if (ff && window.fetch && window.DOMParser && history.pushState) {
    let timer = 0, seq = 0;
    const go = (url, push = true) => {
      const me = ++seq, box = $("#results"); box.classList.add("loading");
      fetch(url).then((r) => r.text().then((h) => {
        if (me !== seq) return;
        const d = new DOMParser().parseFromString(h, "text/html"), nb = $("#results", d);
        if (!nb) { location.href = url; return; }
        box.innerHTML = nb.innerHTML; box.classList.remove("loading"); document.title = d.title;
        const crumbs = $(".crumbs", d), cur = $(".crumbs"); if (crumbs && cur) cur.innerHTML = crumbs.innerHTML;
        if (push) history.pushState({ pk: 1 }, "", r.url);
        refresh(box); initMap();
      })).catch(() => { location.href = url; });
    };
    const submit = () => go("/search?" + new URLSearchParams(new FormData(ff)).toString());
    ff.addEventListener("change", (e) => { if (!e.target.matches("[name=min],[name=max]")) submit(); });
    ff.addEventListener("input", (e) => { if (e.target.matches("[name=min],[name=max]")) { clearTimeout(timer); timer = setTimeout(submit, 600); } });
    ff.addEventListener("submit", (e) => { e.preventDefault(); clearTimeout(timer); submit(); ff.classList.remove("open"); });
    document.addEventListener("click", (e) => { const a = e.target.closest("#results .sort a, #results .pager a"); if (a) { e.preventDefault(); const f = ff.elements.sort, u = new URL(a.href); if (f) f.value = u.searchParams.get("sort") || "new"; go(a.href); if (a.closest(".pager")) $("#results").scrollIntoView(); } });
    addEventListener("popstate", () => location.reload());
  }

  // ---- Search: map of the results (loads only when opened) ----
  let leaf = null;
  const loadLeaflet = () => leaf || (leaf = new Promise((res, rej) => {
    if (window.L) return res();
    const c = document.createElement("link"); c.rel = "stylesheet"; c.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"; document.head.append(c);
    const j = document.createElement("script"); j.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"; j.onload = res; j.onerror = rej; document.head.append(j);
  }));
  function initMap() {
    const btn = $("#map-btn"), box = $("#rmap"), data = $("#pts");
    if (!btn || !box || !data || btn._on) return; btn._on = 1;
    btn.addEventListener("click", () => {
      const open = box.hidden; box.hidden = !open; btn.setAttribute("aria-expanded", open);
      if (!open || box._m) { if (box._m) box._m.invalidateSize(); return; }
      loadLeaflet().then(() => {
        const pts = JSON.parse(data.textContent), m = box._m = L.map(box, { scrollWheelZoom: false });
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(m);
        const marks = pts.map((p) => { const el = document.createElement("a"); el.href = p.u; el.textContent = p.p + " · " + p.t; el.style.fontWeight = "700";
          return (p.x ? L.marker([p.lat, p.lng]) : L.circle([p.lat, p.lng], { radius: 400, color: PAL.c, fillColor: PAL.f, fillOpacity: 0.35, weight: 2 })).addTo(m).bindPopup(el); });
        m.fitBounds(L.featureGroup(marks).getBounds().pad(0.2), { maxZoom: 15 });
      }).catch(() => { box.textContent = "The map could not load. Check your connection."; });
    });
  }
  initMap();

  // ---- Listing: tap a photo to see it full screen ----
  const gal = $("#gallery");
  if (gal && $("img", gal)) {
    const imgs = $$("img", gal); let i = 0, lb = null;
    const show = (n) => { i = (n + imgs.length) % imgs.length; $("img", lb).src = imgs[i].src; $(".lb-n", lb).textContent = i + 1 + " of " + imgs.length; };
    const close = () => { lb.remove(); lb = null; document.removeEventListener("keydown", key); };
    const key = (e) => { if (e.key === "Escape") close(); if (e.key === "ArrowRight") show(i + 1); if (e.key === "ArrowLeft") show(i - 1); };
    gal.addEventListener("click", (e) => {
      const t = e.target.closest("img"); if (!t) return;
      lb = document.createElement("div"); lb.className = "lb"; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-label", "Photos");
      lb.innerHTML = '<button class="lb-x" aria-label="Close photos">×</button><button class="lb-p" aria-label="Previous photo">‹</button><img alt=""><button class="lb-q" aria-label="Next photo">›</button><span class="lb-n"></span>';
      document.body.append(lb); show(imgs.indexOf(t));
      $(".lb-x", lb).onclick = close; $(".lb-p", lb).onclick = () => show(i - 1); $(".lb-q", lb).onclick = () => show(i + 1);
      lb.addEventListener("click", (ev) => { if (ev.target === lb) close(); }); document.addEventListener("keydown", key); $(".lb-x", lb).focus();
    });
  }

  // Map tiles (OpenStreetMap). Swap for Google Maps once an API key is added.
  const tiles = (m) => L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(m);

  const show = $("#map");
  if (show && window.L) {
    const p = [+show.dataset.lat, +show.dataset.lng], exact = show.dataset.exact === "1";
    const m = L.map(show, { scrollWheelZoom: false }).setView(p, exact ? 16 : 15);
    tiles(m);
    if (exact) L.marker(p).addTo(m);
    else L.circle(p, { radius: 400, color: PAL.c, fillColor: PAL.f, fillOpacity: 0.25, weight: 2 }).addTo(m);
  }


  // Mobile tab bar: mark the current section
  $$(".tabbar a").forEach((a) => {
    const href = a.getAttribute("href"), path = href.split(/[?#]/)[0], p = location.pathname, wantsSaved = /saved/.test(href), onSaved = location.hash === "#saved";
    const on = path === "/" ? p === "/" : path === "/login" ? p === "/login" && !wantsSaved : path === "/account" ? p === "/account" && wantsSaved === onSaved : p.startsWith(path);
    if (on) a.setAttribute("aria-current", "page");
  });

  // Agent job offers: live countdown
  const clocks = $$(".job-clock[data-exp]");
  if (clocks.length) {
    const tick = () => clocks.forEach((el) => { const s = Math.max(0, Math.round((+el.dataset.exp - Date.now()) / 1000));
      el.textContent = s ? Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") + " left" : "Time is up"; if (!s) el.closest(".job").classList.add("job-over"); });
    tick(); setInterval(tick, 1000);
  }

  // Keeps styles and photos on the phone, and shows a friendly page when offline
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("/sw.js").catch(() => {});
  // "Get the app" bar: Android browsers only, never inside the app, and it stays closed once dismissed
  const bar = $("#appbar"), inApp = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()), standalone = matchMedia("(display-mode: standalone)").matches;
  if (bar && /Android/i.test(navigator.userAgent) && !inApp && !standalone) {
    let off = 0; try { off = +localStorage.getItem("pk_appbar") || 0; } catch {}
    if (Date.now() - off > 14 * 86400000 && location.pathname !== "/app") { bar.hidden = false;
      $("#appbar-x").addEventListener("click", () => { bar.hidden = true; try { localStorage.setItem("pk_appbar", Date.now()); } catch {} }); }
  }

  // Homepage: rotating word in the headline
  const rot = $(".rot");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (rot && !still) {
    const words = rot.dataset.words.split("|"); let i = words.length - 1;
    setInterval(() => { i = (i + 1) % words.length; rot.textContent = words[i]; rot.classList.remove("swap"); void rot.offsetWidth; rot.classList.add("swap"); }, 2200);
  }
  // Homepage: sections slide in as you scroll, numbers count up
  if ("IntersectionObserver" in window && !still) {
    const els = $$(".hp-sec, .hp-steps-w, .hp-stats, .showcase, .hp-help, .hp-cta");
    els.forEach((e) => e.classList.add("reveal-up"));
    const io = new IntersectionObserver((es) => es.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add("in"); io.unobserve(en.target);
      $$("[data-count]", en.target).forEach((b) => { const n = +b.dataset.count, t0 = performance.now();
        const tick = (t) => { const k = Math.min(1, (t - t0) / 1200); b.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))).toLocaleString("en-KE"); if (k < 1) requestAnimationFrame(tick); };
        requestAnimationFrame(tick); });
    }), { threshold: 0.12 });
    els.forEach((e) => io.observe(e));
  }

  // Inside the Android app: hardware back goes back a page, or closes the app on the home page.
  const cap = window.Capacitor;
  if (cap && cap.isNativePlatform && cap.isNativePlatform()) {
    document.documentElement.classList.add("in-app");
    const App = cap.Plugins && cap.Plugins.App;
    App && App.addListener("backButton", ({ canGoBack }) => (canGoBack && location.pathname !== "/" ? history.back() : App.exitApp()));
  }

  const form = $("#postform");
  if (!form) return;

  // Show fields for the chosen lister type
  const sync = () => {
    const v = (form.querySelector("[name=lister]:checked") || {}).value;
    $$("[data-show]", form).forEach((el) => el.classList.toggle("on", el.dataset.show === v));
    $$("[data-hide]", form).forEach((el) => { el.hidden = el.dataset.hide === v; });
  };
  form.addEventListener("change", (e) => { if (e.target.name === "lister") sync(); });
  sync();

  // Pin picker
  const pick = $("#pickmap"), sel = $("#locsel"), lat = form.lat, lng = form.lng;
  if (pick && window.L) {
    const start = lat.value ? [+lat.value, +lng.value] : [-1.2864, 36.8172];
    const m = L.map(pick).setView(start, lat.value ? 16 : 12);
    form._map = m;
    tiles(m);
    let mk = lat.value ? L.marker(start).addTo(m) : null;
    m.on("click", (e) => {
      lat.value = e.latlng.lat.toFixed(6); lng.value = e.latlng.lng.toFixed(6);
      mk ? mk.setLatLng(e.latlng) : (mk = L.marker(e.latlng).addTo(m));
    });
    sel.addEventListener("change", () => {
      const o = sel.selectedOptions[0];
      if (o && o.dataset.lat) { m.setView([+o.dataset.lat, +o.dataset.lng], 15); if (mk) { m.removeLayer(mk); mk = null; lat.value = lng.value = ""; } }
    });
  }

  // New listings: show the form one step at a time (photos, basics, details, check and submit).
  if (form.dataset.steps) {
    const total = +form.dataset.steps, head = $(".st-head", form), nav = $(".st-nav", form), back = $("#st-back"), next = $("#st-next"), sum = $("#st-sum");
    const parts = $$("[data-step]", form);
    let step = 1;
    const val = (n) => { const e = form.elements[n]; return e ? (e.selectedOptions ? e.selectedOptions[0].textContent.trim() : e.value) : ""; };
    const summary = () => {
      const price = +String(form.price.value).replace(/\D/g, "") || 0, rent = form.deal.value === "rent";
      const rows = [["Photos", ($("#preview").children.length || 0) + " added"], ["Listed by", form.querySelector("[name=lister]:checked").nextElementSibling.textContent],
        ["Home", val("type") + (rent ? " for rent" : " for sale")], ["Price", "KES " + price.toLocaleString("en-KE") + (rent ? " a month" : "")],
        ...(rent ? [["Deposit", val("deposit")]] : []), ["Area", val("location_id")], ["Title", form.title.value], ["Features", $$("[name=amen]:checked", form).length + " selected"]];
      sum.innerHTML = "<b>Check your listing</b>";
      rows.forEach(([k, v]) => { const d = document.createElement("div"), a = document.createElement("span"), b = document.createElement("span"); a.textContent = k; b.textContent = v; d.append(a, b); sum.append(d); });
      sum.hidden = false;
    };
    const show = (n) => {
      step = n;
      parts.forEach((p) => { p.hidden = +p.dataset.step !== n; });
      $("#st-name").textContent = parts.find((p) => +p.dataset.step === n && p.dataset.name).dataset.name;
      $("#st-count").textContent = "Step " + n + " of " + total;
      $("#st-fill").style.width = (n / total) * 100 + "%";
      back.hidden = n === 1; next.hidden = n === total;
      if (n === total) summary();
      if (form._map) setTimeout(() => form._map.invalidateSize(), 50);
      head.scrollIntoView({ block: "start" });
    };
    const ok = () => parts.filter((p) => +p.dataset.step === step).every((p) => $$("input,select,textarea", p).every((el) => el.closest("[data-show]:not(.on)") || el.reportValidity()));
    head.hidden = nav.hidden = false;
    next.addEventListener("click", () => { if (ok()) show(step + 1); });
    back.addEventListener("click", () => show(step - 1));
    parts.forEach((p) => { p.hidden = +p.dataset.step !== 1; });
    back.hidden = true; $("#st-fill").style.width = 100 / total + "%";
  }

  // Shrink photos in the browser before upload (max 1600 px, JPEG ~80%).
  const input = $("#photoin"), prev = $("#preview");
  let ready = [];
  const shrink = (file) => new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const cv = document.createElement("canvas");
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      cv.toBlob((b) => res(b || file), "image/jpeg", 0.8);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => res(file);
    img.src = URL.createObjectURL(file);
  });
  input && input.addEventListener("change", async () => {
    prev.innerHTML = "<p class='small muted'>Preparing photos…</p>";
    ready = await Promise.all([...input.files].slice(0, 12).map(shrink));
    prev.innerHTML = "";
    ready.forEach((b) => { const i = new Image(); i.src = URL.createObjectURL(b); prev.append(i); });
  });
  form.addEventListener("submit", async (e) => {
    if (!ready.length || !form.checkValidity()) return;
    e.preventDefault();
    const btn = $("#postbtn"); btn.disabled = true; btn.textContent = "Uploading…";
    const fd = new FormData(form);
    fd.delete("photos");
    ready.forEach((b, i) => fd.append("photos", b, `photo${i}.jpg`));
    try {
      const r = await fetch(form.action, { method: "POST", body: fd });
      if (r.redirected) location.href = r.url;
      else { document.open(); document.write(await r.text()); document.close(); }
    } catch {
      btn.disabled = false; btn.textContent = "Try again"; alert("Upload failed. Check your connection and try again.");
    }
  });
})();

// Budget planner: income slider builds a building and suggests rent + move-in cash
(function(){var r=document.getElementById('kb-inc');if(!r)return;
var CO=document.documentElement.classList.contains('pal-coast'),C1=CO?'#E5ECFA':'#E6F0E9',C2=CO?'#C9D8F7':'#CFE3D6',CI=CO?'#14233B':'#1D2A23',CR=CO?'#3B6FE6':'#2E9469';
var P=30,D=1,last=-1,bld=document.getElementById('kb-bld'),ns='http://www.w3.org/2000/svg';
function k(n){return 'KES '+Math.round(n).toLocaleString('en-KE')}
function el(t,a){var e=document.createElementNS(ns,t);for(var x in a)e.setAttribute(x,a[x]);return e}
function build(fl,lit){if(fl===last){paint(lit);return}last=fl;while(bld.firstChild)bld.removeChild(bld.firstChild);
var W=150,X=135,H=34,base=330;
for(var i=0;i<fl;i++){var y=base-(i+1)*H,g=el('g',{'class':'kb-fl'});g.style.animationDelay=(i*60)+'ms';
g.appendChild(el('rect',{x:X,y:y,width:W,height:H,fill:i%2?C1:C2,stroke:CI,'stroke-width':2}));
for(var w=0;w<4;w++)g.appendChild(el('rect',{'class':'kb-w',x:X+14+w*34,y:y+9,width:20,height:16,rx:3,fill:'#8A8782',stroke:CI,'stroke-width':1.5}));
bld.appendChild(g)}
var top=base-fl*H,roof=el('g',{'class':'kb-fl'});roof.style.animationDelay=(fl*60)+'ms';
roof.appendChild(el('path',{d:'M'+(X-12)+' '+top+' L'+(X+W/2)+' '+(top-36)+' L'+(X+W+12)+' '+top+' Z',fill:CR,stroke:CI,'stroke-width':2}));
bld.appendChild(roof);
bld.appendChild(el('rect',{x:X+W/2-14,y:base-28,width:28,height:28,rx:4,fill:CI}));
var tag=document.querySelector('.kb-tag');tag.setAttribute('transform','translate(135 '+Math.max(6,top-82)+')');paint(lit)}
function paint(lit){var ws=bld.querySelectorAll('.kb-w');ws.forEach(function(w,i){w.setAttribute('fill',i<lit?'#F2B45A':'#8A8782')})}
function upd(){var inc=+r.value,rent=Math.floor(inc*P/100/500)*500,cash=rent*(1+D);
r.style.setProperty('--f',((inc-r.min)/(r.max-r.min)*100)+'%');
var iv=document.getElementById('kb-incv');iv.textContent=k(inc);iv.classList.add('pop');clearTimeout(iv._t);iv._t=setTimeout(function(){iv.classList.remove('pop')},150);
document.getElementById('kb-rent').textContent=k(rent);document.getElementById('kb-cash').textContent=k(cash);
document.getElementById('kb-cashi').textContent='1st month + '+D+' month'+(D>1?'s':'')+' deposit';
document.getElementById('kb-gov').textContent=k(rent);document.getElementById('kb-go').href='/search?deal=rent&max='+rent;
var t=(inc-r.min)/(r.max-r.min),fl=1+Math.round(Math.sqrt(t)*6);build(fl,Math.round(fl*4*(0.35+0.65*P/35)));
document.getElementById('kb-tagt').textContent=k(rent)+'/mo'}
var touched=false,xs=document.querySelectorAll('.kb-x'),left=document.getElementById('kb-left');
function keep(){touched=true;upd();var rent=Math.floor(+r.value*P/100/500)*500;try{localStorage.setItem('pk_budget',rent);localStorage.setItem('pk_income',r.value)}catch(e){}
if(left){var sum=0;xs.forEach(function(x){sum+=+String(x.value).replace(/\D/g,'')||0});var rest=+r.value-rent-sum;left.hidden=!sum;left.className='kb-left'+(rest<0?' over':'');
left.textContent=rest>=0?'After rent and these costs you keep '+k(rest)+' a month.':'These costs and rent are '+k(-rest)+' more than your pay. Try a lower rent share.'}}
try{var inc0=+localStorage.getItem('pk_income');if(inc0>=+r.min&&inc0<=+r.max)r.value=inc0}catch(e){}
xs.forEach(function(x){x.addEventListener('input',keep)});
r.addEventListener('input',keep);
document.querySelectorAll('.kb-seg button').forEach(function(b){b.addEventListener('click',function(){
b.parentNode.querySelectorAll('button').forEach(function(x){x.classList.remove('on')});b.classList.add('on');
if(b.dataset.p)P=+b.dataset.p;if(b.dataset.d)D=+b.dataset.d;keep()})});
upd()})();
