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
    else L.circle(p, { radius: 400, color: "#FF5A3C", fillColor: "#FFC43D", fillOpacity: 0.25, weight: 2 }).addTo(m);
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
  };
  form.addEventListener("change", (e) => { if (e.target.name === "lister") sync(); });
  sync();

  // Pin picker
  const pick = $("#pickmap"), sel = $("#locsel"), lat = form.lat, lng = form.lng;
  if (pick && window.L) {
    const start = lat.value ? [+lat.value, +lng.value] : [-1.2864, 36.8172];
    const m = L.map(pick).setView(start, lat.value ? 16 : 12);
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

// Nairobi video band: load the right size, play only when visible, respect reduced motion
(function(){var v=document.querySelector('.hp-vid');if(!v)return;
if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
v.src=window.innerWidth>900?v.dataset.srcLg:v.dataset.src;
if('IntersectionObserver'in window){new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){var p=v.play();p&&p.catch(function(){})}else v.pause()})},{threshold:.15}).observe(v)}else{v.play()}})();
