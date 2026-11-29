// Plug wa Keja homepage effects: clip-path reveals, liquid cursor reveal, cylinder town carousel, 3D card tilt.
// Progressive enhancement only: without JS, on small screens or with reduced motion, the plain layout stays.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(pointer: fine)").matches;
  const wide = () => innerWidth > 860;
  if (still) return;

  // 1. Clip-path reveal: photos open up from a rounded window as they scroll in.
  if ("IntersectionObserver" in window) {
    const els = $$(".hp-mosaic a, .show-card");
    els.forEach((e) => e.classList.add("fx-clip"));
    const io = new IntersectionObserver((es) => es.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
    }), { threshold: 0.2 });
    els.forEach((e, i) => { e.style.transitionDelay = (i % 5) * 70 + "ms"; io.observe(e); });
  }

  // 2. Liquid cursor reveal: the banner photo sits under a concrete-and-sandstone wash;
  // moving the cursor wipes it away like liquid, and it slowly settles back.
  const banner = $(".hp-cta-img");
  if (banner && fine && wide()) {
    const img = new Image();
    img.src = "/img/hero-banner-1536.webp";
    img.onload = () => {
      const cv = document.createElement("canvas"), ctx = cv.getContext("2d");
      const mask = document.createElement("canvas"), mx = mask.getContext("2d");
      const wash = document.createElement("canvas"), wx = wash.getContext("2d");
      cv.className = "fx-liquid"; cv.setAttribute("aria-hidden", "true");
      banner.prepend(cv); banner.classList.add("fx-on");
      const hint = document.createElement("span");
      hint.className = "fx-hint"; hint.textContent = "Move your cursor to bring this keja to life";
      hint.setAttribute("aria-hidden", "true"); banner.append(hint);
      let W = 0, H = 0, dpr = Math.min(devicePixelRatio || 1, 2), pts = [], last = null, live = false, raf = 0, idle = 0;
      const size = () => {
        const r = banner.getBoundingClientRect();
        W = r.width; H = r.height;
        [cv, mask, wash].forEach((c) => { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); });
        // Same crop as the CSS background: right 37% / cover
        const s = Math.max(W / img.width, H / img.height), dw = img.width * s, dh = img.height * s;
        wx.setTransform(dpr, 0, 0, dpr, 0, 0);
        wx.filter = "grayscale(1) sepia(.45) brightness(1.08) contrast(.85)";
        wx.drawImage(img, W - dw, (H - dh) * 0.37, dw, dh);
        wx.filter = "none";
        wx.fillStyle = "rgba(216,195,160,.28)"; wx.fillRect(0, 0, W, H);
        mx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.setTransform(1, 0, 0, 1, 0, 0);
      };
      size();
      addEventListener("resize", () => { size(); kick(); });
      const frame = () => {
        // fade the mask (the wash flows back)
        mx.globalCompositeOperation = "destination-out";
        mx.fillStyle = "rgba(0,0,0,.035)"; mx.fillRect(0, 0, W, H);
        mx.globalCompositeOperation = "source-over";
        for (const p of pts) {
          const g = mx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
          g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(.55, "rgba(0,0,0,.85)"); g.addColorStop(1, "rgba(0,0,0,0)");
          mx.fillStyle = g; mx.beginPath(); mx.arc(p.x, p.y, p.r, 0, 7); mx.fill();
        }
        pts = [];
        ctx.globalCompositeOperation = "source-over";
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.drawImage(wash, 0, 0);
        ctx.globalCompositeOperation = "destination-out";
        ctx.filter = "blur(10px)";
        ctx.drawImage(mask, 0, 0);
        ctx.filter = "none";
        idle++;
        raf = idle < 240 ? requestAnimationFrame(frame) : 0;
      };
      const kick = () => { idle = 0; if (!raf) raf = requestAnimationFrame(frame); };
      const add = (x, y) => {
        if (last) {
          const dx = x - last.x, dy = y - last.y, d = Math.hypot(dx, dy), n = Math.min(12, Math.ceil(d / 14));
          const r = Math.min(150, 70 + d * 0.9);
          for (let i = 1; i <= n; i++) pts.push({ x: last.x + dx * i / n, y: last.y + dy * i / n, r });
        } else pts.push({ x, y, r: 80 });
        last = { x, y }; kick();
      };
      banner.addEventListener("pointermove", (e) => {
        const r = banner.getBoundingClientRect(); add(e.clientX - r.left, e.clientY - r.top);
        if (!live) { live = true; hint.classList.add("gone"); }
      });
      banner.addEventListener("pointerleave", () => { last = null; });
      // A one-off demo swipe when the banner first comes into view
      const demo = () => {
        const t0 = performance.now();
        const step = (t) => {
          if (live) return;
          const k = Math.min(1, (t - t0) / 1600);
          add(W * (0.55 + 0.4 * k), H * (0.5 + 0.25 * Math.sin(k * Math.PI * 2)));
          if (k < 1) requestAnimationFrame(step); else last = null;
        };
        requestAnimationFrame(step);
      };
      new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); setTimeout(demo, 400); } }, { threshold: 0.5 }).observe(banner);
      kick();
    };
  }

  // 3. Cylinder carousel: towns sit around a 3D drum that turns as you scroll, drag or tap the arrows.
  const towns = $(".hp-towns");
  if (towns && wide() && towns.children.length >= 6) {
    const items = [...towns.children], n = items.length, step = 360 / n;
    const R = Math.round((n * 205) / (2 * Math.PI));
    const stage = document.createElement("div"), ring = document.createElement("div");
    stage.className = "cyl"; ring.className = "cyl-ring";
    stage.setAttribute("role", "group"); stage.setAttribute("aria-label", "Towns, drag to turn");
    items.forEach((a, i) => { a.dataset.a = i * step; ring.append(a); });
    stage.append(ring);
    const nav = document.createElement("div");
    nav.className = "cyl-nav";
    nav.innerHTML = `<button type="button" aria-label="Previous town">←</button><button type="button" aria-label="Next town">→</button>`;
    towns.replaceWith(stage); stage.after(nav);
    let off = 0, target = 0, scrollA = 0, drag = null, moved = 0;
    const sec = stage.closest("section") || stage;
    const scrollAngle = () => { const r = sec.getBoundingClientRect(); return (r.top / innerHeight) * 90; };
    const render = () => {
      off += (target - off) * 0.12;
      const rot = off + scrollA;
      ring.style.transform = `translateZ(${-R}px) rotateY(${rot}deg)`;
      items.forEach((a) => {
        const ang = (((+a.dataset.a + rot) % 360) + 540) % 360 - 180; // -180..180, 0 = front
        a.style.transform = `rotateY(${a.dataset.a}deg) translateZ(${R}px)`;
        const front = Math.abs(ang) < 80;
        a.style.opacity = front ? String(1 - Math.abs(ang) / 160) : "0";
        a.style.pointerEvents = front ? "" : "none";
      });
      if (Math.abs(target - off) > 0.05 || drag) requestAnimationFrame(render); else rafOn = false;
    };
    let rafOn = false;
    const go = () => { if (!rafOn) { rafOn = true; requestAnimationFrame(render); } };
    addEventListener("scroll", () => { scrollA = scrollAngle(); go(); }, { passive: true });
    scrollA = scrollAngle(); go();
    stage.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, t: target }; moved = 0; stage.classList.add("drag"); go(); });
    addEventListener("pointermove", (e) => { if (!drag) return; const dx = e.clientX - drag.x; moved = Math.max(moved, Math.abs(dx)); target = drag.t + dx * 0.25; });
    addEventListener("pointerup", () => { if (!drag) return; drag = null; stage.classList.remove("drag"); target = Math.round((target + scrollA) / step) * step - scrollA; go(); });
    stage.addEventListener("click", (e) => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } }, true);
    stage.addEventListener("dragstart", (e) => e.preventDefault());
    const [prev, next] = nav.querySelectorAll("button");
    prev.onclick = () => { target += step; go(); };
    next.onclick = () => { target -= step; go(); };
    stage.addEventListener("focusin", (e) => {
      const a = e.target.closest("a"); if (!a) return;
      target = -(+a.dataset.a) - scrollA; go();
    });
  }

  // 4. 3D tilt: category and help cards lean toward the cursor.
  if (fine) {
    $$(".hp-cats, .hp-help").forEach((g) => g.classList.add("fx-3d"));
    $$(".hp-cat, .hp-hc").forEach((el) => {
      el.classList.add("fx-tilt");
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transition = "transform .08s";
        el.style.transform = `translateY(-6px) rotateX(${(-y * 14).toFixed(2)}deg) rotateY(${(x * 16).toFixed(2)}deg)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transition = ""; el.style.transform = ""; });
    });
  }
})();
