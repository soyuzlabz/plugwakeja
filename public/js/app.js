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

  // Accessible full-screen property gallery with swipe navigation.
  const gal = $("#gallery");
  if (gal && $("img", gal)) {
    const imgs = $$("img", gal); let i = 0, lb = null, opener = null, start = null;
    const show = n => { i = (n + imgs.length) % imgs.length; const photo = $("img", lb); photo.src = imgs[i].src; photo.alt = imgs[i].alt; $(".lb-n", lb).textContent = (i+1)+" of "+imgs.length; };
    const close = () => { lb.close(); };
    const open = t => {
      if(lb) return;
      opener=t; lb=document.createElement("dialog"); lb.className="lb"; lb.setAttribute("aria-label","Property photos");
      lb.innerHTML='<button type="button" class="lb-x" aria-label="Close photos">×</button><button type="button" class="lb-p" aria-label="Previous photo">‹</button><img alt=""><button type="button" class="lb-q" aria-label="Next photo">›</button><span class="lb-n" aria-live="polite"></span>';
      if(imgs.length<2){ $(".lb-p",lb).hidden=true; $(".lb-q",lb).hidden=true; $(".lb-p",lb).style.display=$(".lb-q",lb).style.display="none"; } // nothing to move to with one photo
      document.body.append(lb); lb.showModal(); show(imgs.indexOf(t));
      $(".lb-x",lb).onclick=close; $(".lb-p",lb).onclick=()=>show(i-1); $(".lb-q",lb).onclick=()=>show(i+1);
      lb.addEventListener("close",()=>{lb.remove();lb=null;opener.focus();});
      lb.addEventListener("keydown",e=>{if(e.key==="ArrowRight")show(i+1);if(e.key==="ArrowLeft")show(i-1);});
      lb.addEventListener("click",e=>{if(e.target===lb)close();});
      lb.addEventListener("touchstart",e=>{start=e.touches[0].clientX;},{passive:true});
      lb.addEventListener("touchend",e=>{if(start===null)return;const dx=e.changedTouches[0].clientX-start;start=null;if(Math.abs(dx)>50)show(i+(dx<0?1:-1));},{passive:true});
      $(".lb-x",lb).focus();
    };
    imgs.forEach(t=>{t.tabIndex=0;t.setAttribute("role","button");t.addEventListener("click",()=>open(t));t.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();open(t);}});});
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
    // Short-stay fields only for short stays; monthly charges and deposit only for rentals.
    const d = (form.querySelector("[name=deal]:checked") || {}).value;
    $$("[data-deal]", form).forEach((el) => { el.hidden = el.dataset.deal !== d; });
    const dep = form.querySelector("[name=deposit]"); if (dep) dep.closest(".f").hidden = d !== "rent";
  };
  form.addEventListener("change", (e) => { if (e.target.name === "lister" || e.target.name === "deal") sync(); });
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

// Budget planner: income allocation and move-in cash
(function(){var r=document.getElementById('kb-inc');if(!r)return;
var P=30,D=1;
function k(n){return 'KES '+Math.round(n).toLocaleString('en-KE')}
function upd(){var inc=+r.value,rent=Math.floor(inc*P/100/500)*500,cash=rent*(1+D);
r.style.setProperty('--f',((inc-r.min)/(r.max-r.min)*100)+'%');
var iv=document.getElementById('kb-incv');iv.textContent=k(inc);iv.classList.add('pop');clearTimeout(iv._t);iv._t=setTimeout(function(){iv.classList.remove('pop')},150);
document.getElementById('kb-rent').textContent=k(rent);document.getElementById('kb-cash').textContent=k(cash);
document.getElementById('kb-cashi').textContent='1st month + '+D+' month'+(D>1?'s':'')+' deposit';
document.getElementById('kb-gov').textContent=k(rent);document.getElementById('kb-go').href='/search?deal=rent&max='+rent;
var share=Math.round(rent/inc*100);
document.getElementById('kb-share').textContent=share+'%';
document.getElementById('kb-rest-share').textContent=(100-share)+'%';
document.getElementById('kb-meter-fill').style.width=(rent/inc*100)+'%';
document.getElementById('kb-balance').textContent=k(inc-rent)}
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

/* Homepage search responds to the visitor's intent without changing search routes. */
(function(){
 var form=document.querySelector('.hp-search'),label=document.getElementById('home-search-label');
 if(!form||!label)return;
 function sync(){var deal=form.querySelector('input[name="deal"]:checked');var sale=deal&&deal.value==='sale';label.textContent=sale?'Find my next property':'Find my next keja';var budget=form.querySelector('input[name="max"]');if(budget)budget.placeholder=sale?'Price (KES)':'Rent (KES)';}
 form.addEventListener('change',sync);sync();
})();


/* Local property shortlist: no account or server writes required. */
(function(){
 var key='pwk_compare_v1',items=[];
 try{var saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))items=saved.filter(function(x){return x&&typeof x.url==='string'&&/^\/listing\/\d+-[a-z0-9-]*$/.test(x.url)&&typeof x.title==='string';}).slice(0,3);}catch(e){}
 function buttons(){return Array.from(document.querySelectorAll('.compare-add'));}
 if(!buttons().length&&!items.length&&!document.getElementById('feed'))return;
 function el(tag,txt,cls){var n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;return n;}
 var bar=el('aside','','compare-bar'),status=el('span'),open=el('button','Compare homes'),clear=el('button','Clear'),notice=el('span','','compare-notice');
 status.setAttribute('aria-live','polite');notice.setAttribute('role','status');open.type=clear.type='button';bar.append(status,open,clear,notice);document.body.append(bar);
 var dialog=el('dialog','','compare-dialog'),head=el('div','','compare-head'),title=el('h2','Compare your homes'),close=el('button','Close'),body=el('div','','compare-body');
 close.type='button';head.append(title,close);dialog.append(head,body);dialog.setAttribute('aria-label','Compare your homes');document.body.append(dialog);
 function get(btn){var c=btn.closest('.card'),a=c.querySelector('a[href]');return {url:a.getAttribute('href'),title:c.querySelector('h3').textContent,price:c.querySelector('.price').textContent,details:c.querySelector('.muted').textContent,fee:c.querySelector('.vfee').textContent,deal:c.dataset.deal};}
 function render(){try{localStorage.setItem(key,JSON.stringify(items));}catch(e){}bar.hidden=!items.length;status.textContent=items.length+' of 3 homes selected';open.disabled=items.length<2;buttons().forEach(function(btn){var yes=items.some(function(x){return x.url===get(btn).url;});btn.hidden=false;btn.textContent=yes?'Remove from comparison':'Compare';btn.setAttribute('aria-pressed',String(yes));});}
 document.addEventListener('click',function(event){var btn=event.target.closest('.compare-add');if(!btn)return;var item=get(btn),i=items.findIndex(function(x){return x.url===item.url;});notice.textContent='';if(i>=0)items.splice(i,1);else if(items.length<3)items.push(item);else{notice.textContent='Remove a home before adding another.';return;}render();});
 clear.onclick=function(){items=[];notice.textContent='';render();};
 close.onclick=function(){dialog.close();};
 open.onclick=function(){body.replaceChildren();var table=el('table'),caption=el('caption','Listing details at the time you selected each home. Open a listing to confirm current availability.');table.append(caption);var tr=el('tr');tr.append(el('th','Property'));items.forEach(function(x){var th=el('th'),a=el('a',x.title);a.href=x.url;th.append(a);tr.append(th);});var thead=el('thead');thead.append(tr);table.append(thead);var tbody=el('tbody');[['Price','price'],['Type & location','details'],['Viewing fee','fee']].forEach(function(row){var tr=el('tr'),th=el('th',row[0]);th.scope='row';tr.append(th);items.forEach(function(x){tr.append(el('td',x[row[1]]||'Not specified'));});tbody.append(tr);});table.append(tbody);body.append(table);dialog.showModal();};
 var feed=document.getElementById('feed');if(feed&&typeof MutationObserver!=='undefined')new MutationObserver(render).observe(feed,{childList:true});
 render();
})();

/* Recently viewed: public listing snapshots, stored only on this device. */
(function(){
 var key='pwk_recent_v1',items=[],source=document.getElementById('recent-property'),section=document.getElementById('recent-homes');
 if(!source&&!section)return;
 function valid(x){return x&&typeof x.url==='string'&&/^\/listing\/\d+-[a-z0-9-]*$/.test(x.url)&&typeof x.title==='string'&&Number.isFinite(x.seen)&&Date.now()-x.seen<30*86400000;}
 try{var raw=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(raw))items=raw.filter(valid).slice(0,6);}catch(e){}
 function save(){try{localStorage.setItem(key,JSON.stringify(items));}catch(e){}}
 if(source){var d=source.dataset,x={url:d.url,title:d.title,price:d.price,location:d.location,photo:d.photo,seen:Date.now()};if(valid(x)){items=[x].concat(items.filter(function(y){return y.url!==x.url;})).slice(0,6);save();}}
 if(!section)return;
 var grid=document.getElementById('recent-grid');
 function node(tag,txt,cls){var n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;return n;}
 function render(){grid.replaceChildren();section.hidden=!items.length;items.forEach(function(x){var a=node('a','','recent-card');a.href=x.url;if(typeof x.photo==='string'&&/^\/photo\/[a-zA-Z0-9_-]+$/.test(x.photo)){var img=node('img');img.src=x.photo;img.alt='';img.loading='lazy';a.append(img);}var content=node('div','','recent-content');content.append(node('strong',x.price),node('h3',x.title),node('p',x.location,'muted'));a.append(content);grid.append(a);});}
 document.getElementById('recent-clear').addEventListener('click',function(){items=[];save();render();});
 save();render();
})();

(function(){var q=document.getElementById('explorer-search'),mode=document.getElementById('explorer-mode');if(!q||!mode)return;var towns=Array.from(document.querySelectorAll('.explorer-town')),status=document.getElementById('explorer-status');function filter(){var term=q.value.trim().toLowerCase(),m=mode.value,n=0;function eligible(el){return m==='all'||Number(el.dataset[m])>0;}towns.forEach(function(t){var townMatch=t.dataset.town.toLowerCase().includes(term),matched=false;t.querySelectorAll('.explorer-estate').forEach(function(e){var show=eligible(e)&&(townMatch||e.dataset.name.toLowerCase().includes(term));e.hidden=!show;if(show)matched=true;});var show=eligible(t)&&(townMatch||matched);t.hidden=!show;if(show)n++;});status.textContent=n?n+' matching towns':'No matching locations. Try another search or show all locations.';}q.addEventListener('input',filter);mode.addEventListener('change',filter);filter();})();

(function(){var f=document.getElementById('move-cost-form'),out=document.getElementById('move-cost-total');if(!f||!out)return;var inputs=Array.from(f.querySelectorAll('input[type=number]'));function update(){var sum=inputs.reduce(function(s,i){return s+(i.validity.valid&&Number.isFinite(i.valueAsNumber)?i.valueAsNumber:0);},0);out.textContent='KSh '+sum.toLocaleString('en-KE');}f.addEventListener('input',update);f.addEventListener('reset',function(){requestAnimationFrame(update);});f.addEventListener('submit',function(e){e.preventDefault();update();});update();})();

(function(){var list=document.getElementById('safety-items');if(!list)return;var boxes=Array.from(list.querySelectorAll('input[type=checkbox]')),progress=document.getElementById('safety-progress'),count=document.getElementById('safety-count'),key='pwk_safety_v1';try{var saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))boxes.forEach(function(b){b.checked=saved.includes(b.value);});}catch(e){}function update(){var done=boxes.filter(function(b){return b.checked;}).map(function(b){return b.value;});progress.value=done.length;count.textContent=done.length+' of '+boxes.length+' checked';try{localStorage.setItem(key,JSON.stringify(done));}catch(e){}}list.addEventListener('change',update);document.getElementById('safety-reset').addEventListener('click',function(){boxes.forEach(function(b){b.checked=false;});update();});update();})();

;(()=>{const openTool=()=>{const el=document.getElementById("smart-finder");if(location.hash==="#smart-finder"&&el instanceof HTMLDetailsElement)el.open=true;};document.addEventListener("click",e=>{const a=e.target.closest("[data-open-tool]");if(a){const el=document.getElementById(a.dataset.openTool);if(el instanceof HTMLDetailsElement)el.open=true;}});window.addEventListener("hashchange",openTool);openTool();})();

// Inbox chat: send without reloading and show new messages as they arrive.
;(() => {
  const box = document.getElementById("msgs"), form = document.getElementById("replyform");
  if (!box || !form) return;
  const id = box.dataset.thread, me = +box.dataset.me;
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const last = () => { const b = box.querySelectorAll(".bub"); return b.length ? +b[b.length - 1].dataset.id : 0; };
  const add = (list) => {
    if (!list || !list.length) return;
    box.querySelector("p.muted") && box.querySelector("p.muted").remove();
    for (const m of list) {
      if (box.querySelector(`.bub[data-id="${m.id}"]`)) continue;
      const d = document.createElement("div");
      d.className = "bub " + (m.mine ? "me" : "them"); d.dataset.id = m.id;
      d.innerHTML = `<div>${esc(m.body).replace(/\n/g, "<br>")}</div><time>just now</time>`;
      box.append(d);
    }
    box.scrollTop = box.scrollHeight; window.scrollTo(0, document.body.scrollHeight);
  };
  box.scrollTop = box.scrollHeight;
  if (location.search.includes("sent=1")) window.scrollTo(0, document.body.scrollHeight);
  const poll = async () => {
    if (document.hidden) return;
    try { const r = await fetch(`/inbox/${id}/poll?after=${last()}`, { headers: { accept: "application/json" } }); if (r.ok) add((await r.json()).messages); } catch {}
  };
  setInterval(poll, 6000);
  document.addEventListener("visibilitychange", poll);
  const ta = form.querySelector("textarea");
  ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) form.requestSubmit(); });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const body = ta.value.trim(); if (!body) return;
    const btn = form.querySelector("button"); btn.disabled = true;
    try {
      const r = await fetch(`/inbox/${id}?after=${last()}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ body }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Could not send");
      ta.value = ""; add(d.messages);
    } catch (err) { alert(err.message || "Could not send. Check your connection."); }
    btn.disabled = false; ta.focus();
  });
})();

// Property video: check the length and size before uploading.
;(() => {
  const inp = document.getElementById("videoin"), secs = document.getElementById("videosecs"), note = document.getElementById("videonote");
  if (!inp) return;
  const MAX_S = 90, MAX_B = 25 * 1024 * 1024;
  const say = (t, bad) => { note.hidden = !t; note.textContent = t; note.className = "small" + (bad ? " note note-warn" : " muted"); };
  inp.addEventListener("change", () => {
    const f = inp.files[0]; secs.value = ""; say("");
    if (!f) return;
    if (f.size > MAX_B) { inp.value = ""; return say(`This video is ${(f.size / 1048576).toFixed(0)} MB. Please use one under 25 MB (about a minute of phone video), or trim it first.`, true); }
    const v = document.createElement("video"); v.preload = "metadata";
    v.onloadedmetadata = () => {
      URL.revokeObjectURL(v.src);
      const d = Math.round(v.duration || 0); secs.value = d || "";
      if (d > MAX_S) { inp.value = ""; secs.value = ""; return say(`This video is ${d} seconds long. Please keep it under ${MAX_S} seconds.`, true); }
      say(`Video ready: ${d ? d + " seconds, " : ""}${(f.size / 1048576).toFixed(1)} MB. It uploads when you submit.`);
    };
    v.onerror = () => say(`Video ready: ${(f.size / 1048576).toFixed(1)} MB. It uploads when you submit.`);
    v.src = URL.createObjectURL(f);
  });
})();
