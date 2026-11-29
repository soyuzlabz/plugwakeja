// Plug wa Keja: small enhancements. Everything still works without JavaScript.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // Confirm destructive buttons
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-confirm]");
    if (b && !confirm(b.dataset.confirm)) e.preventDefault();
  });

  // Search filters: auto-submit select changes on wide screens
  const ff = $("#filters");
  if (ff && matchMedia("(min-width:901px)").matches) ff.addEventListener("change", (e) => { if (e.target.matches("select,input[type=radio]")) ff.submit(); });

  // Map tiles (OpenStreetMap). Swap for Google Maps once an API key is added.
  const tiles = (m) => L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(m);

  const show = $("#map");
  if (show && window.L) {
    const p = [+show.dataset.lat, +show.dataset.lng], exact = show.dataset.exact === "1";
    const m = L.map(show, { scrollWheelZoom: false }).setView(p, exact ? 16 : 15);
    tiles(m);
    if (exact) L.marker(p).addTo(m);
    else L.circle(p, { radius: 400, color: "#1E6B49", fillColor: "#CFE3D6", fillOpacity: 0.25, weight: 2 }).addTo(m);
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
var P=30,D=1,last=-1,bld=document.getElementById('kb-bld'),ns='http://www.w3.org/2000/svg';
function k(n){return 'KES '+Math.round(n).toLocaleString('en-KE')}
function el(t,a){var e=document.createElementNS(ns,t);for(var x in a)e.setAttribute(x,a[x]);return e}
function build(fl,lit){if(fl===last){paint(lit);return}last=fl;while(bld.firstChild)bld.removeChild(bld.firstChild);
var W=150,X=135,H=34,base=330;
for(var i=0;i<fl;i++){var y=base-(i+1)*H,g=el('g',{'class':'kb-fl'});g.style.animationDelay=(i*60)+'ms';
g.appendChild(el('rect',{x:X,y:y,width:W,height:H,fill:i%2?'#E6F0E9':'#CFE3D6',stroke:'#1D2A23','stroke-width':2}));
for(var w=0;w<4;w++)g.appendChild(el('rect',{'class':'kb-w',x:X+14+w*34,y:y+9,width:20,height:16,rx:3,fill:'#8A8782',stroke:'#1D2A23','stroke-width':1.5}));
bld.appendChild(g)}
var top=base-fl*H,roof=el('g',{'class':'kb-fl'});roof.style.animationDelay=(fl*60)+'ms';
roof.appendChild(el('path',{d:'M'+(X-12)+' '+top+' L'+(X+W/2)+' '+(top-36)+' L'+(X+W+12)+' '+top+' Z',fill:'#2E9469',stroke:'#1D2A23','stroke-width':2}));
bld.appendChild(roof);
bld.appendChild(el('rect',{x:X+W/2-14,y:base-28,width:28,height:28,rx:4,fill:'#1D2A23'}));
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
r.addEventListener('input',upd);
document.querySelectorAll('.kb-seg button').forEach(function(b){b.addEventListener('click',function(){
b.parentNode.querySelectorAll('button').forEach(function(x){x.classList.remove('on')});b.classList.add('on');
if(b.dataset.p)P=+b.dataset.p;if(b.dataset.d)D=+b.dataset.d;upd()})});
upd()})();
