/* Frisket, the home page. No libraries, nothing fetched, nothing kept. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const part = (p, a, b) => clamp((p - a) / (b - a));
  const ease = t => t * t * (3 - 2 * t);
  const out = t => 1 - (1 - t) ** 3;
  const NS = "http://www.w3.org/2000/svg";
  const make = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };

  /* ── Weight ───────────────────────────────────────────────────────────
     Everything that moves hangs on a spring, so it can be caught, thrown or changed halfway. */
  class Spring {
    constructor(x, k = 170, d = 22, fine = .1) { this.x = this.t = x; this.v = 0; this.k = k; this.d = d; this.fine = fine; }
    step(dt) {
      if (still) { this.x = this.t; this.v = 0; return false; }
      for (let i = 0; i < 4; i++) { this.v += (this.k * (this.t - this.x) - this.d * this.v) * dt / 4; this.x += this.v * dt / 4; }
      if (Math.abs(this.t - this.x) < this.fine && Math.abs(this.v) < this.fine * 12) { this.x = this.t; this.v = 0; return false; }
      return true;
    }
    snap(x) { this.x = this.t = x; this.v = 0; }
  }
  /* One clock. Each thing draws itself until it has nothing left to do. */
  const live = new Set(); let raf = 0, last = 0;
  const beat = now => {
    const dt = clamp((now - last) / 1000, .004, .032); last = now;
    for (const f of [...live]) if (!f(dt)) live.delete(f);
    raf = live.size ? requestAnimationFrame(beat) : 0;
  };
  const wake = f => { live.add(f); if (!raf) { last = performance.now() - 16; raf = requestAnimationFrame(beat); } };
  const steps = (dt, ...s) => { let on = false; for (const q of s) if (q.step(dt)) on = true; return on; };

  /* ── A hand ───────────────────────────────────────────────────────────
     A mouse takes hold at once. A finger takes hold by going sideways or by resting a moment,
     so an ordinary swipe up or down always scrolls the page. */
  const hand = (el, o) => {
    let g = null, dragged = false;
    const begin = () => { clearTimeout(g.timer); g.on = dragged = true; try { el.setPointerCapture(g.id); } catch {} g.x0 = o.eager && !g.touch ? g.x0 : g.e.clientX; g.y0 = o.eager && !g.touch ? g.y0 : g.e.clientY; o.start(g.e, g); };
    el.addEventListener("pointerdown", e => {
      if (e.button || g || (o.skip && o.skip(e))) return;
      dragged = false;
      g = { id: e.pointerId, target: e.target, x0: e.clientX, y0: e.clientY, e, on: false, far: 0, touch: e.pointerType !== "mouse", log: [] };
      if (g.touch) g.timer = setTimeout(() => { if (g && !g.on && g.far < 9) begin(); }, 260); else if (o.eager) begin();
    });
    el.addEventListener("pointermove", e => {
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x0, dy = e.clientY - g.y0; g.e = e; g.far = Math.max(g.far, Math.hypot(dx, dy));
      g.log.push([e.timeStamp, e.clientX, e.clientY]); if (g.log.length > 8) g.log.shift();
      if (!g.on) {
        if (g.touch ? Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy) : g.far > 3) begin(); else return;
      }
      o.move(e.clientX - g.x0, e.clientY - g.y0, e, g);
    });
    const end = e => {
      if (!g || e.pointerId !== g.id) return;
      const q = g; g = null; clearTimeout(q.timer);
      if (!q.on) return;
      const now = e.timeStamp, a = q.log.find(l => now - l[0] < 90), t = a ? Math.max(8, now - a[0]) / 1000 : 1, lost = e.type !== "pointerup";
      o.end(a && !lost ? (e.clientX - a[1]) / t : 0, a && !lost ? (e.clientY - a[2]) / t : 0, e, q);
    };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
    el.addEventListener("touchmove", e => { if (g && g.on && e.cancelable) e.preventDefault(); }, { passive: false });
    el.addEventListener("contextmenu", e => { if (g && g.touch) e.preventDefault(); });
    el.addEventListener("click", e => { if (dragged) { dragged = false; return; } if (o.tap) o.tap(e); });
    return { let: () => { if (g) { clearTimeout(g.timer); if (g.on) o.end(0, 0, g.e, g); g = null; } } };
  };
  const ARROWS = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
  /* A pull past the end gives a little, less and less. */
  const give = (v, lim) => Math.abs(v) <= lim ? v : Math.sign(v) * (lim + (Math.abs(v) - lim) / (1 + (Math.abs(v) - lim) / 90));
  const near = (el, f, m = "700px") => new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: m }).observe(el);

  /* ── The poster ─────────────────────────────────────────────────────── */
  const svg = $(".etna"), layer = $("#bits"), knife = $("#knife"), back = $("#back"), said = $("#said"), hero = $(".hero");
  const INK = { k: "#000", o: "#f35925", w: "#fff" };
  const bits = $$(".bit").map(el => {
    const id = el.id.slice(2), path = document.getElementById(id), b = el.dataset.b.split(" ").map(Number);
    return { el, id, path, b, cx: b[0] + b[2] / 2, cy: b[1] + b[3] / 2, tile: el.dataset.t, k: el.dataset.k, name: el.getAttribute("aria-label"),
      shade: $(".shade", el), lines: $$(".line", el), hole: $(`.hole[data-for="${id}"]`),
      x: 0, y: 0, r: 0, l: 0, vx: 0, vy: 0, vr: 0, vl: 0, tx: 0, ty: 0, tr: 0, tl: 0, up: false, busy: false };
  });
  /* The gaps in a letter count as the letter: thin strokes are hard to hit. */
  bits.forEach(({ el, b }) => el.prepend(make("rect", { class: "hit", x: b[0] - 6, y: b[1] - 6, width: b[2] + 12, height: b[3] + 12 })));
  const byEl = new Map(bits.map(b => [b.el, b])), amp = bits.find(b => b.name === "ampersand");
  const moving = new Set(); let held = null, shown = amp, showPiece = () => {};

  const place = b => {
    const s = 1 + .035 * b.l;
    b.el.setAttribute("transform", `translate(${b.x.toFixed(2)} ${b.y.toFixed(2)}) rotate(${b.r.toFixed(2)} ${b.cx} ${b.cy}) translate(${b.cx} ${b.cy}) scale(${s.toFixed(4)}) translate(${-b.cx} ${-b.cy})`);
    b.shade.style.opacity = .26 * clamp(b.l);
    b.shade.style.transform = `translate(${13 * b.l}px, ${17 * b.l}px)`;
  };
  const landed = b => { if (!b.up) { b.el.classList.remove("up"); b.hole.classList.remove("on"); } };
  const fly = dt => {
    for (const b of moving) {
      const drag = held === b, k = drag ? 900 : 190, d = drag ? 52 : 18;
      let rest = true;
      for (const a of ["x", "y", "r", "l"]) {
        const v = "v" + a, t = b["t" + a];
        for (let i = 0; i < 2; i++) { b[v] += (k * (t - b[a]) - d * b[v]) * dt / 2; b[a] += b[v] * dt / 2; }
        if (Math.abs(t - b[a]) > (a === "l" ? .004 : .15) || Math.abs(b[v]) > (a === "l" ? .02 : 1)) rest = false;
      }
      if (rest && !drag) { b.x = b.tx; b.y = b.ty; b.r = b.tr; b.l = b.tl; moving.delete(b); landed(b); }
      place(b);
    }
    return moving.size > 0;
  };
  const go = b => {
    if (still && held !== b) { b.x = b.tx; b.y = b.ty; b.r = b.tr; b.l = b.tl; place(b); landed(b); return; }
    moving.add(b); wake(fly);
  };

  const inked = new Set();
  const ink = (b, at) => {
    if (inked.has(b.tile)) return;
    inked.add(b.tile);
    const tile = $("#t-" + b.tile), rect = $(".ink", tile), c = $(`#k-${b.tile} circle`);
    const [x, y, w, h] = ["x", "y", "width", "height"].map(a => +rect.getAttribute(a));
    const far = Math.hypot(Math.max(at.x - x, x + w - at.x), Math.max(at.y - y, y + h - at.y)) + 2;
    c.setAttribute("cx", at.x); c.setAttribute("cy", at.y);
    tile.classList.add("in");
    bits.forEach(o => { if (o.tile === b.tile) o.el.classList.add("in"); });
    if (still) return c.setAttribute("r", far);
    const t0 = performance.now(), run = now => { const t = clamp((now - t0) / 620); c.setAttribute("r", far * out(t)); if (t < 1) requestAnimationFrame(run); };
    requestAnimationFrame(run);
  };

  /* The others step behind it. The piece itself stays put in the page, or the finger on it would lose its grip. */
  const front = b => { while (b.el.nextSibling) layer.insertBefore(b.el.nextSibling, b.el); };
  const count = () => { back.hidden = !bits.some(b => b.up); };
  const raise = b => {
    b.up = true; b.tl = 1; b.el.classList.add("up"); b.hole.classList.add("on"); b.el.setAttribute("aria-pressed", "true");
    shown = b; showPiece(); count();
  };
  const settle = b => { b.up = false; b.tx = b.ty = b.tr = b.tl = 0; b.el.setAttribute("aria-pressed", "false"); count(); go(b); };
  /* Where a piece goes when nobody is holding it: up and off the sheet a little, clear of the tile. */
  const aside = b => { const s = clamp(b.b[3] * .16, 26, 64); b.tx = b === amp ? -8 : (b.cx % 3 - 1) * 10; b.ty = b === amp ? -40 : -s; b.tr = b === amp ? -3 : (b.cx % 2 ? -4 : 4); };

  const cut = (b, done) => {
    if (b.busy) return;
    b.busy = true; front(b);
    /* The first outline is the outside of the letter: that's the one the blade follows. */
    let len = b.outer;
    if (!len) {
      const p = make("path"); len = 0;
      for (const d of b.path.getAttribute("d").split("Z").filter(Boolean)) { p.setAttribute("d", d + "Z"); const n = p.getTotalLength(); if (n > len) { len = n; b.edge = p.cloneNode(); } }
      b.outer = len;
    }
    const start = b.edge.getPointAtLength(0);
    if (still) { b.busy = false; ink(b, start); raise(b); done(); go(b); return; }
    b.el.classList.add("cutting"); knife.classList.add("on");
    const ms = clamp(len * .5, 380, 900), t0 = performance.now();
    const run = now => {
      if (b.stop) { b.stop = b.busy = false; end(); return; }
      const t = clamp((now - t0) / ms), at = len * ease(t), p = b.edge.getPointAtLength(at);
      b.lines.forEach(l => { l.style.strokeDasharray = `${at} 99999`; });
      knife.setAttribute("transform", `translate(${p.x} ${p.y})`);
      if (t < 1) return requestAnimationFrame(run);
      b.busy = false; end(); ink(b, p); raise(b); done(); go(b);
    };
    const end = () => { b.el.classList.remove("cutting"); knife.classList.remove("on"); b.lines.forEach(l => { l.style.strokeDasharray = ""; }); };
    requestAnimationFrame(run);
  };
  const toggle = b => { if (b.busy) return; demo = false; if (b.up) { front(b); settle(b); } else cut(b, () => { aside(b); said.textContent = `${b.name} cut out`; }); };

  let grab = null, demo = true;
  const unit = () => 2000 / svg.getBoundingClientRect().width;
  /* A piece can go anywhere in the opening, but never out of reach. */
  const reach = (b, x, y) => {
    const u = unit(), box = svg.getBoundingClientRect(), h = hero.getBoundingClientRect();
    b.tx = clamp(x, (h.left - box.left) * u - b.cx + 30, (h.right - box.left) * u - b.cx - 30);
    b.ty = clamp(y, (h.top - box.top) * u - b.cy + 30, (h.bottom - box.top) * u - b.cy - 30);
  };
  const follow = (b, dx, dy) => { const u = unit(); reach(b, grab.bx + dx * u, grab.by + dy * u); b.tr = clamp((b.tx - b.x) * .06, -14, 14) + (b.up ? -2 : 0); go(b); };
  hand(svg, {
    eager: true, skip: e => { const b = byEl.get(e.target.closest(".bit")); return !b || b.busy; },
    start(e, g) {
      const b = byEl.get(g.target.closest(".bit")); demo = false;
      const mine = grab = { b, g, bx: b.tx, by: b.ty, was: b.up, dx: 0, dy: 0 };
      b.el.classList.add("held"); front(b);
      if (b.up) { held = b; go(b); return; }
      cut(b, () => {
        if (grab === mine) { held = b; grab.bx = 0; grab.by = -26; follow(b, mine.dx, mine.dy); return; }
        /* Let go early: the cut finishes and the piece lands where the hand was. */
        if (mine.g.far > 24) { const u = unit(); reach(b, mine.dx * u, mine.dy * u - 26); b.tr = -3; } else aside(b);
      });
    },
    move(dx, dy) { grab.dx = dx; grab.dy = dy; if (held === grab.b) follow(held, dx, dy); },
    end(vx, vy, e, g) {
      const { b, was } = grab, lost = e.type === "pointercancel"; grab = null; b.el.classList.remove("held");
      if (held !== b) { if (lost && b.busy) b.stop = true; return; }
      held = null;
      if (was && g.far < 6 && !g.touch && !lost) return settle(b);
      const u = unit(), fast = Math.hypot(vx, vy) > 260;
      if (!fast && Math.hypot(b.tx, b.ty) < 34) return was || g.far > 6 ? settle(b) : (aside(b), go(b));
      if (fast && !still) { b.vx = vx * u; b.vy = vy * u; reach(b, b.tx + vx * u * .16, b.ty + vy * u * .16); b.tr = clamp(vx * .012, -24, 24) || -3; }
      else b.tr = clamp(b.vx * .004, -9, 9) || -3;
      go(b);
    },
    tap(e) { const b = byEl.get(e.target.closest(".bit")); if (b) toggle(b); },
  });
  svg.addEventListener("mousedown", e => { if (!e.target.closest(".bit")) e.preventDefault(); });

  /* One stop for the Tab key; arrows go from letter to letter. */
  const seen = () => bits.filter(b => b.el.getClientRects().length);
  let here = amp; amp.el.tabIndex = 0;
  const visit = b => { here.el.tabIndex = -1; here = b; b.el.tabIndex = 0; b.el.focus(); };
  svg.addEventListener("keydown", e => {
    const b = byEl.get(e.target); if (!b) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) toggle(b); return; }
    if (e.key === "Escape" && b.up) return settle(b);
    const dir = ARROWS[e.key]; if (!dir) return;
    e.preventDefault();
    if (e.shiftKey && b.up) { reach(b, b.tx + dir[0] * 40, b.ty + dir[1] * 40); return go(b); }
    let best = null, score = 1e9;
    for (const o of seen()) {
      const dx = o.cx - b.cx, dy = o.cy - b.cy, along = dx * dir[0] + dy * dir[1], off = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]);
      if (o !== b && along > 4 && along + off * 2.2 < score) { score = along + off * 2.2; best = o; }
    }
    if (best) visit(best);
  });
  back.addEventListener("click", () => { bits.filter(b => b.up).forEach((b, i) => still ? settle(b) : setTimeout(settle, i * 45, b)); said.textContent = "All the letters are back"; if (document.activeElement === back) visit(here); });

  /* The pointer is the knife, tip first. */
  if (matchMedia("(hover: hover)").matches) {
    const k = `<svg xmlns='${NS}' width='48' height='64' viewBox='-6 -266 200 272'><g transform='scale(.7)'><path d='M0 0L30-66L62-50Z' fill='#eee' stroke='#000' stroke-width='7'/><path d='M26-64L68-44L80-66L36-88Z' fill='#8b8b8b' stroke='#000' stroke-width='7'/><path d='M38-90L80-69L212-340Q219-362 199-372Q179-381 168-362Z' fill='#000' stroke='#fff' stroke-width='7'/></g></svg>`;
    svg.style.setProperty("--knife", `url("data:image/svg+xml,${encodeURIComponent(k)}") 2 62, pointer`);
  }

  /* ── Five words, five windows ─────────────────────────────────────────
     The page is a sheet with letters cut out of it. Drag, and the art slides about underneath.
     Press, and you go in through the letter you pressed; what's below moves down to make room. */
  const kindsBox = $(".kinds"), main = $("#main"), foot = $("footer");
  const rows = $$(".kind").map((el, i) => {
    const w = +el.dataset.w, hearts = el.dataset.hearts.split(" ").map(p => p.split(",").map(Number));
    return { el, i, w, hearts, under: $(".under", el), img: $("img", el), src: $("source", el), film: $(".mat", el), g: $(".mat g", el), btn: $("button", el), shut: $(".shut", el),
      o: new Spring(0, 88, 19, .0008), swell: new Spring(0, 260, 20, .002), tx: new Spring(hearts[0][0], 300, 34, .5), ty: new Spring(hearts[0][1], 300, 34, .5),
      x: new Spring(0, 130, 17), y: new Spring(0, 130, 17), slide: new Spring(still ? 0 : i % 2 ? -1 : 1, 60, 12, .001), tall: false, open: false, seen: still, held: false };
  });
  const after = (() => { const s = [...main.children]; return [...s.slice(s.indexOf(kindsBox) + 1), foot]; })();
  const ART = 1800 / 1012;
  /* How close each piece lies, and which part of it shows to begin with. */
  const LIE = { ai: [1.3, -.2, -1], psd: [1, 0, 0], indd: [1, 0, 0], eps: [1, 0, 0], pdf: [1, 0, 0] };
  let K = {}, ride = null;
  const measureKinds = () => {
    const W = document.documentElement.clientWidth, H = innerHeight;
    K.W = W; K.H = H; K.h1 = Math.round(Math.min(H * .92, W < 760 ? Math.max(W * 1.18, H * .5) : W * .64));
    for (const r of rows) {
            const f = r.film.clientWidth / (r.w / 1000); r.f = f;
      const cs = getComputedStyle(r.film); r.X = parseFloat(cs.left); r.Y = parseFloat(cs.top) + f * .714; r.h0 = Math.round(f * .714 + 2 * parseFloat(cs.top)); r.el.style.height = (r.tall ? K.h1 : r.h0) + "px";
      const ww = f * r.w / 1000, cap = f * .714;
      r.ww = ww; r.w0 = Math.max(ww * 1.32, cap * ART * 1.22) * LIE[r.el.dataset.kind][0]; r.w1 = Math.max(W * 1.16, K.h1 * ART * 1.12);
      /* Far enough in that the thinnest part of the stroke is wider than the window. */
      r.deep = Math.log(Math.max(W / (f * .078), 8));
      if (!r.open && !r.held) { const [x, y] = homeKind(r); r.x.snap(x); r.y.snap(y); }
      drawKind(r);
    }
    room();
  };
  const limits = (r, o = clamp(r.o.x)) => { const w = lerp(r.w0, r.w1, o), h = w / ART; return [Math.max(0, (w - lerp(r.ww, K.W, o)) / 2), Math.max(0, (h - lerp(r.f * .714, K.h1, o)) / 2)]; };
  const homeKind = r => { const [x, y] = limits(r, 0), l = LIE[r.el.dataset.kind]; return [x * l[1], y * l[2]]; };
  function drawKind(r) {
    const o = r.o.x, q = clamp(o), u = r.f / 1000, cx = r.X + r.ww / 2, cy = r.Y - r.f * .357;
    /* The art gets there first, so there's never an edge of it in sight. */
    const g = out(clamp(q * 1.9)), w = r.w0 * (r.w1 / r.w0) ** g, h = w / ART, mx = lerp(cx, K.W / 2, g), my = lerp(cy, K.h1 / 2, g);
    r.under.style.transform = `translate3d(${mx + r.x.x + r.slide.x * r.w0 * 1.15 - w / 2}px, ${my + r.y.x - h / 2}px, 0) scale(${w / 1800})`;
    if (q > .985) { r.film.style.visibility = "hidden"; } else {
      const s = Math.exp(Math.max(0, o) * r.deep + r.swell.x * .05), Tx = r.tx.x, Ty = r.ty.x;
      const px = lerp(r.X + Tx * u, K.W / 2, ease(clamp(q * 1.6))), py = lerp(r.Y + Ty * u, K.h1 / 2, ease(clamp(q * 1.6)));
      r.film.style.visibility = ""; r.film.style.opacity = 1 - part(q, .8, .97);
      r.g.setAttribute("transform", s === 1 ? "" : `translate(${((px - r.X) / u).toFixed(2)} ${((py - r.Y) / u).toFixed(2)}) scale(${s.toFixed(5)}) translate(${-Tx.toFixed(2)} ${-Ty.toFixed(2)})`);
    }
    r.shut.style.opacity = part(q, .85, 1); r.shut.style.transform = `scale(${lerp(.4, 1, part(q, .85, 1))}) rotate(${lerp(-90, 0, part(q, .85, 1))}deg)`;
  }
  /* What's below an opening row rides down on it. */
  const room = () => {
    /* Whole pixels only: half of one lets a hairline of the art through between the rows. */
    const px = devicePixelRatio || 1; let y = 0;
    for (const r of rows) { r.el.style.transform = y ? `translate3d(0, ${y}px, 0)` : ""; if (r.tall) y = Math.round((y - (1 - r.o.x) * (K.h1 - r.h0)) * px) / px; }
    for (const s of after) s.style.transform = y ? `translate3d(0, ${y}px, 0)` : "";
    return y;
  };
  const kindStep = r => r.step ??= dt => {
    const [lx, ly] = limits(r);
    if (!r.held) { r.x.t = clamp(r.x.t, -lx, lx); r.y.t = clamp(r.y.t, -ly, ly); }
    const on = steps(dt, r.o, r.swell, r.tx, r.ty, r.x, r.y, r.slide);
    if (r.tall && !r.open && r.o.x <= .0008 && !r.o.v) { r.tall = false; r.el.classList.remove("tall"); r.el.style.height = r.h0 + "px"; r.o.snap(0); }
    drawKind(r); if (r.tall || r.o.v || !on) room();
    if (ride && ride.r === r) { const t = clamp(r.o.x); scrollTo(0, lerp(ride.from, ride.to, ease(t))); if (!on) ride = null; }
    return on;
  };
  const wakeKind = r => wake(kindStep(r));
  const letterAt = (r, x) => { const u = r.f / 1000, ux = (x - r.X) / u; let best = 0; r.hearts.forEach((h, i) => { if (Math.abs(h[0] + 60 - ux) < Math.abs(r.hearts[best][0] + 60 - ux)) best = i; }); return r.hearts[best]; };
  const openKind = (r, open, x) => {
    if (r.open === open) return;
    if (open) {
      rows.forEach(o => { if (o !== r) openKind(o, false); });
      const h = letterAt(r, x ?? r.X + r.ww / 2); if (r.o.x < .05) { r.tx.t = h[0]; r.ty.t = h[1]; if (r.swell.x < .05) { r.tx.snap(h[0]); r.ty.snap(h[1]); } }
      if (!r.tall) { r.tall = true; r.el.classList.add("tall"); r.el.style.height = K.h1 + "px"; }
      r.src.sizes = "1800px"; r.slide.t = 0; r.slide.k = 420; r.slide.d = 40; r.x.t = r.y.t = 0; r.swell.t = 0;
      /* Where the row will be once everything above it has closed. */
      let top = 0; for (let e = r.el; e; e = e.offsetParent) top += e.offsetTop;
      rows.forEach(o => { if (o !== r && o.tall && o.i < r.i) top -= K.h1 - o.h0; });
      ride = { r, from: scrollY, to: Math.max(0, top - (K.H - K.h1) / 2) };
      r.o.k = 88; r.o.d = 19;
    } else { [r.x.t, r.y.t] = homeKind(r); if (ride && ride.r === r) ride = null; r.o.k = 120; r.o.d = 22; }
    r.open = open; r.o.t = open ? 1 : 0; r.btn.setAttribute("aria-expanded", open);
    room(); wakeKind(r);
    if (still) { r.o.snap(+open); if (!open) { r.tall = false; r.el.classList.remove("tall"); r.el.style.height = r.h0 + "px"; } drawKind(r); room(); if (open && ride) scrollTo(0, ride.to); ride = null; }
  };
  ["wheel", "touchstart", "pointerdown", "keydown"].forEach(n => addEventListener(n, () => { ride = null; }, { passive: true, capture: true }));
  rows.forEach(r => {
    let from = [0, 0];
    hand(r.btn, {
      start() { r.held = true; r.el.classList.add("held"); r.x.k = r.y.k = 900; r.x.d = r.y.d = 54; from = [r.x.x, r.y.x]; r.swell.t = 0; },
      move(dx, dy) { const [lx, ly] = limits(r); r.x.t = give(from[0] + dx, lx); r.y.t = give(from[1] + dy, ly); wakeKind(r); },
      end(vx, vy) { r.held = false; r.el.classList.remove("held"); r.x.k = r.y.k = 90; r.x.d = r.y.d = 15; r.x.t += vx * .22; r.y.t += vy * .22; r.x.v = vx; r.y.v = vy; wakeKind(r); },
      tap(e) { openKind(r, !r.open, e.detail ? e.clientX : undefined); },
    });
    /* The letter under the pointer comes up a little to meet it. */
    r.btn.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse" || r.open || r.held || r.tall || still) return;
      const h = letterAt(r, e.clientX); r.tx.t = h[0]; r.ty.t = h[1]; if (r.swell.x < .02) { r.tx.snap(h[0]); r.ty.snap(h[1]); } r.swell.t = 1; wakeKind(r);
    });
    r.btn.addEventListener("pointerdown", () => { if (!r.open && !still) { r.swell.t = 2.2; wakeKind(r); } });
    ["pointerup", "pointercancel", "pointerleave"].forEach(n => r.btn.addEventListener(n, () => { r.swell.t = 0; wakeKind(r); }));
    r.btn.addEventListener("keydown", e => {
      if (e.key === "Escape" && r.open) return openKind(r, false);
      const d = ARROWS[e.key]; if (!d) return;
      e.preventDefault(); const [lx, ly] = limits(r); r.x.t = clamp(r.x.t - d[0] * 60, -lx, lx); r.y.t = clamp(r.y.t - d[1] * 60, -ly, ly); wakeKind(r);
    });
    /* The art is slid in under the sheet as the row comes up the page. */
    near(r.el, () => { r.seen = true; r.slide.t = 0; wakeKind(r); }, "0px 0px -22% 0px");
  });
  near(kindsBox, () => kindsBox.classList.add("near"), "900px");

  /* ── The Duo, folded by hand or by the scroll ───────────────────────── */
  const fold = $(".fold"), foldStick = $(".stick", fold), table = $(".table"), duo = $(".duo"), phone = $(".phone"), pad = $(".pad"), hinge = $(".hinge"), half = { l: $(".left", duo), f: $(".front") };
  const wing = new Spring(still ? 1 : 0, 110, 17, .0006), line = new Spring(still ? 1 : 0, 120, 22, .0006);
  let G = {}, vh = 0, vw = 0, mine = null, seenDuo = false;
  const through = s => { const r = s.getBoundingClientRect(); return { p: clamp(-r.top / (r.height - vh || 1)), on: r.bottom > -vh * .5 && r.top < vh * 1.5 }; };
  const measureFold = () => {
    const W = table.clientWidth, H = table.clientHeight, wide = W >= 720 || W > H * 1.4;
    const big = Math.min(W / 971, H * .94 / 689, 1.35), all = wide ? Math.min(W / 2680, H / 1420) : Math.min(W / 1620, H * .52 / 1416);
    const end = wide ? all : Math.min(W / 971, H * .4 / 689);
    duo.style.setProperty("--u", big + "px"); phone.style.setProperty("--u", all + "px"); pad.style.setProperty("--u", all + "px");
    const dw = 971 * big, dh = 689 * big, gap = 88 * all, row = (460 + 971 + 1072) * all + 2 * gap, x0 = (W - row) / 2, low = wide ? (H + 1416 * all) / 2 : H;
    G = { W, H, big, dw, dh, scale: end / big, near: Math.min(H * .96 / dh, W * .92 / (dw / 2)),
      from: [(W - dw) / 2, (H - dh) / 2],
      to: wide ? [x0 + 460 * all + gap + 971 * all / 2 - dw / 2, low - 689 * all / 2 - dh / 2] : [(W - dw) / 2, 689 * end / 2 - dh / 2],
      phone: wide ? [x0, low - 976 * all] : [(W - (460 + 1072) * all - 24) / 2, H - 976 * all],
      pad: wide ? [x0 + row - 1072 * all, low - 1416 * all] : [(W - (460 + 1072) * all - 24) / 2 + 460 * all + 24, H - 1416 * all] };
  };
  const drawFold = () => {
    const open = clamp(wing.x, -.04, 1.03), a = clamp(open), l = clamp(line.x), s = lerp(lerp(G.near, 1, a), G.scale, l); G.s = s;
    duo.style.transform = `translate3d(${lerp(G.from[0], G.to[0], l) - (1 - a) * G.dw * s / 4}px, ${lerp(G.from[1], G.to[1], l)}px, 0) scale(${s})`;
    const deg = 180 * clamp(open, 0, 1);
    half.f.style.transform = `translateZ(.5px) rotateY(${-deg}deg)`; half.l.style.transform = `translateZ(.5px) rotateY(${180 - deg}deg)`;
    half.f.style.visibility = a > .5 ? "hidden" : ""; half.l.style.visibility = a < .5 ? "hidden" : "";
    phone.style.transform = `translate3d(${G.phone[0] - (1 - l) * (G.W * .5 + 200)}px, ${G.phone[1]}px, 0)`;
    pad.style.transform = `translate3d(${G.pad[0] + (1 - l) * (G.W * .7 + 200)}px, ${G.pad[1]}px, 0)`;
  };
  const foldStep = dt => { const on = steps(dt, wing, line); drawFold(); return on; };
  const turn = open => { wing.t = open; hinge.setAttribute("aria-pressed", open > .5); wake(foldStep); };
  const foldScroll = () => {
    const { p, on } = through(fold); if (!on) return;
    const w = ease(part(p, .1, .46)), l = ease(part(p, .56, .84));
    /* Folded by hand, it stays that way until the scroll catches up with it. */
    if (mine !== null && !hingeHeld && Math.abs(p - mine.p) > .16) mine = null;
    if (mine === null) { if (Math.abs(wing.t - w) > .0005) turn(w); } 
    if (l > .02 && mine && !hingeHeld) { mine = null; turn(w); }
    if (Math.abs(line.t - l) > .0005) { line.t = l; wake(foldStep); }
    /* The cover comes up a finger's width and drops back, once. */
    if (!seenDuo && p > .001 && !still) { seenDuo = true; if (p < .08) { wing.v = 1.5; wake(foldStep); } }
  };
  let hingeHeld = false, arc = null;
  hand(hinge, {
    start(e) {
      const r = duo.getBoundingClientRect(), mid = r.left + r.width / 2, w = r.width / 2, x = e.clientX - mid;
      hingeHeld = true; hinge.classList.add("held"); wing.k = 700; wing.d = 48;
      arc = { c: Math.cos(Math.PI * clamp(wing.x)), r: Math.max(Math.abs(x), w * .6) };
    },
    move(dx) { mine = { p: through(fold).p }; turn(Math.acos(clamp(arc.c + dx / arc.r, -1, 1)) / Math.PI); },
    end(vx) {
      hingeHeld = false; hinge.classList.remove("held"); wing.k = 110; wing.d = 15; mine = { p: through(fold).p };
      turn(Math.abs(vx) > 240 ? +(vx < 0) : Math.round(wing.x));
    },
    tap() { mine = { p: through(fold).p }; turn(1 - Math.round(wing.t)); },
  });

  /* ── The pasteboard ───────────────────────────────────────────────────
     Present holds the poster still on black. Work lets go of it. */
  const desk = $(".desk"), stage = $(".stick", desk), canvas = $(".canvas"), world = $(".world"), sheet = $(".grey"), edge = $(".edge"), tag = $(".world .name"), greys = $(".greys"), modes = $$(".modes button"), solar = $(".board source");
  const cam = { x: new Spring(0, 150, 22), y: new Spring(0, 150, 22), z: new Spring(-1, 150, 22, .0008) }, m = new Spring(0, 60, 15, .001);
  let D = {}, mode = "present", chosen = false, grey = [83, 83, 83];
  const loose = $$(".loose").map((el, i) => {
    const x = parseFloat(el.style.left), y = parseFloat(el.style.top), w = parseFloat(el.style.width), h = parseFloat(el.style.height);
    return { el, i, cx: x + w / 2, cy: y + h / 2, w, h, hx: 0, hy: 0, x: new Spring(0, 90, 13), y: new Spring(0, 90, 13), r: new Spring(0, 120, 12, .05) };
  });
  const measureDesk = () => {
    vh = stage.clientHeight; const slim = vw <= 900 && innerHeight > vw, top = slim ? vw * .155 + 56 : 28, foot = slim ? 84 : 28, space = vh - top - foot;
    D = { slim, cy: top + space / 2 - vh / 2,
      present: Math.min(space / 1125, vw * (slim ? .86 : .5) / 716), work: slim ? Math.min(vw * 1.24 / 2062, space * .8 / 1239) : Math.min(vw * .7 / 2062, space * .9 / 1300),
      px: slim ? 0 : vw * .12, wx: slim ? -vw * .035 : vw * .09 };
    fit(true);
  };
  const home = () => mode === "work" ? [D.wx, D.cy, Math.log(D.work)] : [D.px, D.cy, Math.log(D.present)];
  const fit = now => { const [x, y, z] = home(); [cam.x, cam.y, cam.z].forEach((s, i) => now ? s.snap([x, y, z][i]) : s.t = [x, y, z][i]); D.away = false; wake(deskStep); };
  const drawDesk = () => {
    const t = clamp(m.x), light = grey[0] > 120 && t > .5, z = Math.exp(cam.z.x);
    world.style.transform = `translate(${cam.x.x}px, ${cam.y.x}px) scale(${z})`;
    sheet.style.opacity = t; stage.style.setProperty("--fg", light ? "#000" : "#fff"); stage.style.setProperty("--loose", grey[0] > 200 ? "#000" : "#fff");
    edge.style.opacity = part(t, .1, .5); tag.style.opacity = part(t, .7, 1) * .8;
    loose.forEach(p => {
      /* Every piece starts out from behind the poster. */
      const q = clamp(m.x * 1.5 - p.i * .13, 0, 1.2), s = 1 - (1 - Math.min(q, 1)) ** 2;
      p.el.style.opacity = part(q, 0, .12);
      p.el.style.transform = `translate(${lerp(-p.cx * .72, p.x.x, s)}px, ${lerp(-p.cy * .5, p.y.x, s)}px) rotate(${p.r.x + (1 - s) * (p.i % 2 ? 26 : -22)}deg)`;
    });
    greys.style.opacity = part(t, .5, .9); greys.style.visibility = t > .5 ? "" : "hidden";
  };
  const deskStep = dt => {
    const on = steps(dt, cam.x, cam.y, cam.z, m, ...loose.flatMap(p => [p.x, p.y, p.r]));
    world.classList.toggle("moving", on || !!pinch); drawDesk();
    /* In close, the two words get out of the way. */
    stage.classList.toggle("close", cam.z.t > Math.log(mode === "work" ? D.work : D.present) + .25);
    if (cam.z.x > Math.log(.9) && !D.sharp) { D.sharp = true; solar.sizes = "1811px"; }
    return on;
  };
  const show = to => {
    if (to === mode) return; mode = to; m.t = +(to === "work"); modes.forEach(b => b.setAttribute("aria-pressed", b.dataset.to === to));
    loose.forEach(p => { p.el.tabIndex = to === "work" ? 0 : -1; if (to === "present") p.x.t = p.y.t = p.r.t = 0; }); fit();
  };
  loose.forEach(p => { p.el.tabIndex = -1; });
  modes.forEach(b => b.addEventListener("click", () => { chosen = true; if (b.dataset.to === mode) fit(); else show(b.dataset.to); }));
  const deskScroll = () => { if (still) return; const { p, on } = through(desk); if (!on) { chosen = false; return; } if (!chosen) show(p > .42 ? "work" : "present"); };
  /* Keep some of the art in the window, however hard it's thrown. */
  const hold = () => {
    const z = Math.exp(cam.z.t), wide = mode === "work" ? 960 : 330, high = mode === "work" ? 600 : 540;
    cam.x.t = clamp(cam.x.t, -wide * z - vw * .1, wide * z + vw * .1); cam.y.t = clamp(cam.y.t, -high * z - vh * .1, high * z + vh * .1);
  };
  const zoom = (by, px, py) => {
    const a = cam.z.t, b = clamp(a + by, Math.log(D.work * .7), Math.log(3.4)), f = Math.exp(b - a);
    cam.x.t = px - (px - cam.x.t) * f; cam.y.t = py - (py - cam.y.t) * f; cam.z.t = b; D.away = true; hold(); wake(deskStep);
  };
  const spot = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; };
  let from = [0, 0], pinch = null, tapped = 0, pile = 1;
  const pan = hand(canvas, {
    skip: e => !!e.target.closest(".loose"),
    start() { from = [cam.x.x, cam.y.x]; canvas.classList.add("held"); cam.x.k = cam.y.k = 900; cam.x.d = cam.y.d = 56; },
    move(dx, dy) { if (pinch) return; cam.x.t = from[0] + dx; cam.y.t = from[1] + dy; wake(deskStep); },
    end(vx, vy) {
      canvas.classList.remove("held"); cam.x.k = cam.y.k = 110; cam.x.d = cam.y.d = 18;
      if (mode === "present" && cam.z.t < Math.log(D.present) + .05) return fit();
      cam.x.t += vx * .2; cam.y.t += vy * .2; cam.x.v = vx; cam.y.v = vy; hold(); wake(deskStep);
    },
    tap(e) {
      if (e.target.closest(".loose")) return;
      /* Twice goes in; twice again comes back out. */
      const now = performance.now(); if (now - tapped > 340) { tapped = now; return; } tapped = 0;
      if (cam.z.t > Math.log(mode === "work" ? D.work : D.present) + .3) fit(); else zoom(Math.log(1.9 / Math.exp(cam.z.t)), ...spot(e));
    },
  });
  canvas.addEventListener("wheel", e => { if (!e.ctrlKey) return; e.preventDefault(); zoom(clamp(-e.deltaY * .012, -.5, .5), ...spot(e)); }, { passive: false });
  /* Safari has its own word for a pinch on the trackpad. */
  let spread = 1;
  canvas.addEventListener("gesturestart", e => { if (!pinch) { e.preventDefault(); spread = 1; } });
  canvas.addEventListener("gesturechange", e => { if (pinch) return; e.preventDefault(); zoom(Math.log(e.scale / spread), ...spot(e)); spread = e.scale; });
  /* Two fingers. */
  const span = t => { const [a, b] = t, r = stage.getBoundingClientRect(); return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2 - r.left - r.width / 2, y: (a.clientY + b.clientY) / 2 - r.top - r.height / 2 }; };
  canvas.addEventListener("touchstart", e => { if (e.touches.length === 2) { pan.let(); pinch = span(e.touches); } }, { passive: true });
  canvas.addEventListener("touchmove", e => {
    if (!pinch || e.touches.length < 2) return; if (e.cancelable) e.preventDefault();
    const n = span(e.touches); cam.x.t += n.x - pinch.x; cam.y.t += n.y - pinch.y; zoom(Math.log(n.d / pinch.d), n.x, n.y); pinch = n;
  }, { passive: false });
  ["touchend", "touchcancel"].forEach(n => canvas.addEventListener(n, e => { if (e.touches.length < 2 && pinch) { pinch = null; if (mode === "present" && cam.z.t < Math.log(D.present) + .05) fit(); } }));
  canvas.addEventListener("keydown", e => {
    if (e.target !== canvas || e.metaKey || e.ctrlKey) return; const d = ARROWS[e.key];
    if (d) { cam.x.t -= d[0] * 80; cam.y.t -= d[1] * 80; hold(); wake(deskStep); } else if (e.key === "+" || e.key === "=") zoom(.35, 0, 0); else if (e.key === "-") zoom(-.35, 0, 0); else if (e.key === "0") fit(); else return;
    e.preventDefault();
  });
  loose.forEach(p => {
    let a = [0, 0];
    const keep = () => { p.x.t = clamp(p.x.t, -1150 - p.cx, 1150 - p.cx); p.y.t = clamp(p.y.t, -760 - p.cy, 760 - p.cy); };
    hand(p.el, {
      start() { a = [p.x.x, p.y.x]; p.el.classList.add("held"); p.el.style.zIndex = ++pile; p.x.k = p.y.k = 900; p.x.d = p.y.d = 54; },
      move(dx, dy) { const z = Math.exp(cam.z.x); p.x.t = a[0] + dx / z; p.y.t = a[1] + dy / z; p.r.t = clamp((p.x.t - p.x.x) * .05, -12, 12); wake(deskStep); },
      end(vx, vy) { const z = Math.exp(cam.z.x); p.el.classList.remove("held"); p.x.k = p.y.k = 70; p.x.d = p.y.d = 13; p.x.v = vx / z; p.y.v = vy / z; p.x.t += vx / z * .24; p.y.t += vy / z * .24; p.r.t = clamp(vx / z * .008, -20, 20); keep(); wake(deskStep); },
    });
    p.el.addEventListener("keydown", e => { const d = ARROWS[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); p.x.t += d[0] * 40; p.y.t += d[1] * 40; keep(); wake(deskStep); });
  });
  $$("button", greys).forEach(b => b.addEventListener("click", () => {
    grey = b.dataset.grey.match(/\w\w/g).map(h => parseInt(h, 16)); stage.style.setProperty("--board", b.dataset.grey);
    $$("button", greys).forEach(o => o.setAttribute("aria-pressed", o === b)); drawDesk();
  }));

  /* ── One piece ────────────────────────────────────────────────────────
     Drop it on a format and it comes back out as that. The loupe tells the truth about it. */
  const pickBox = $(".pick"), bench = $(".bench"), thing = $("#thing"), heldSvg = $("#held"), pix = $("#pix"), loupe = $("#loupe"), glass = $("canvas", loupe), pen = glass.getContext("2d"), nowSay = $("#now"), GREY = "#b8b8b8";
  /* A 17 by 11 inch sheet, 2000 units across: what one point, and so one pixel at 1x, comes to. */
  const POINT = 2000 / 1224, inputs = $$(".formats input"), labels = inputs.map(i => ({ i, el: i.parentNode, x: new Spring(0, 260, 17), s: new Spring(1, 320, 16, .002) }));
  const SAY = { svg: "SVG. Paths you can edit.", pdf: "PDF. Vectors.", png: "PNG. Pixels, with a see-through background.", jpeg: "JPEG. Pixels on a solid background.", heic: "HEIC. Pixels in a small file.", tiff: "TIFF. Pixels, with a see-through background." };
  const T = { x: new Spring(0, 150, 17), y: new Spring(0, 150, 17), s: new Spring(1, 190, 17, .001), r: new Spring(0, 130, 13, .02) };
  const L = { x: new Spring(0, 260, 24), y: new Spring(0, 260, 24), z: new Spring(Math.log(6), 34, 11.5, .002), at: new Spring(0, 90, 18, .001), n: 0, set: false };
  let fmt = "svg", view = null, nodes = [], raster = null, res = 1, aim = null, job = 0, eaten = null, armed = false, grown = new Spring(1, 120, 13, .003);
  /* Deep in the ink there's a speck, and the speck is the same letter again, with a speck in it. In paths it goes on for ever. */
  const seedOf = b => {
    if (b.seed) return b.seed;
    const [x, y, w, h] = b.b, d = new Path2D(b.path.getAttribute("d")), isIn = (a, c) => pen.isPointInPath(d, a, c, "evenodd"); let best = null;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 1; i < 30; i++) for (let j = 1; j < 30; j++) {
      const a = x + w * i / 30, c = y + h * j / 30; if (!isIn(a, c)) continue;
      let r = 2; while (r < 60 && [0, 1, 2, 3, 4, 5, 6, 7].every(q => isIn(a + r * Math.cos(q * .785), c + r * Math.sin(q * .785)))) r += 2;
      const v = Math.min(r, 34) - Math.hypot((x + w * .42 - a) / w, (y + h * .5 - c) / h) * 22; if (!best || v > best.v) best = { x: a, y: c, r, v };
    }
    const far = Math.max(best.x - x, x + w - best.x, best.y - y, y + h - best.y);
    return b.seed = { x: best.x, y: best.y, k: Math.min(1 / 60, best.r * .8 / far) };
  };
  const flip = n => n & 1 ? (shown.k === "o" ? "#000" : INK.o) : INK[shown.k];
  const inside = (p, n, d) => { const { x, y, k } = seedOf(shown), q = k ** n; p.save(); p.translate(x, y); p.scale(q, q); p.translate(-x, -y); p.fillStyle = flip(n); p.fill(d, "evenodd"); p.restore(); };
  const isVector = () => fmt === "svg" || fmt === "pdf", ground = () => fmt === "png" || fmt === "tiff" || fmt === "svg" ? null : shown.k === "w" ? "#000" : "#fff";
  const drawHeld = () => {
    const b = shown, [x, y, w, h] = b.b, W = 700, H = 640, s = Math.min(W * .74 / w, H * .8 / h), ox = (W - w * s) / 2 - x * s, oy = (H - h * s) / 2 - y * s, d = b.path.getAttribute("d");
    view = { s, ox, oy, d: new Path2D(d) }; nodes = [];
    const bx = x * s + ox, by = y * s + oy, bw = w * s, bh = h * s, gap = 14, kids = [];
    if (ground()) kids.push(make("rect", { x: bx - gap, y: by - gap, width: bw + 2 * gap, height: bh + 2 * gap, fill: ground() }));
    let at = null;
    for (const [, c, a] of d.matchAll(/([MLC])([^MLCZ]*)/g)) {
      const v = a.match(/-?\d*\.?\d+/g).map(Number), n = { x: v.at(-2), y: v.at(-1), arms: [] };
      if (c === "C") { if (at) at.arms.push([v[0], v[1]]); n.arms.push([v[2], v[3]]); }
      nodes.push(n); at = n;
    }
    if (isVector()) { const g = make("g", { transform: `translate(${ox} ${oy}) scale(${s})` }); const q = seedOf(b); for (const n of [0, 1, 2]) g.append(make("path", { d, "fill-rule": "evenodd", fill: flip(n), transform: `translate(${q.x} ${q.y}) scale(${q.k ** n}) translate(${-q.x} ${-q.y})` })); kids.push(g); }
    if (fmt === "svg") {
      const X = v => (v * s + ox).toFixed(1), Y = v => (v * s + oy).toFixed(1); let arms = "", dots = "", tips = "";
      for (const n of nodes) { for (const q of n.arms) { arms += `M${X(n.x)} ${Y(n.y)}L${X(q[0])} ${Y(q[1])}`; dots += `M${(q[0] * s + ox - 3).toFixed(1)} ${Y(q[1])}a3 3 0 1 0 6 0a3 3 0 1 0-6 0`; } tips += `M${(n.x * s + ox - 4).toFixed(1)} ${(n.y * s + oy - 4).toFixed(1)}h8v8h-8z`; }
      const g = make("g", { class: "pts" });
      g.append(make("path", { d: arms, stroke: "#fff", "stroke-width": 3.4, fill: "none" }), make("path", { d: arms, stroke: "#000", "stroke-width": 1.4, fill: "none" }), make("path", { d: dots, fill: "#000", stroke: "#fff", "stroke-width": 1 }), make("path", { d: tips, fill: "#fff", stroke: "#000", "stroke-width": 1.6 }));
      kids.push(g);
    }
    const x0 = bx - gap, y0 = by - gap, x1 = bx + bw + gap, y1 = by + bh + gap;
    kids.push(make("rect", { x: x0, y: y0, width: x1 - x0, height: y1 - y0, fill: "none", stroke: "#fff", "stroke-width": 3.5 }), make("rect", { x: x0, y: y0, width: x1 - x0, height: y1 - y0, fill: "none", stroke: "#000", "stroke-width": 1.5 }));
    for (const [a, c] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) kids.push(make("rect", { x: a - 6, y: c - 6, width: 12, height: 12, fill: "#000", stroke: "#fff", "stroke-width": 2 }));
    kids.push(make("rect", { class: "grab", x: x0, y: y0, width: x1 - x0, height: y1 - y0, fill: "none" }));
    /* The pixels go under the frame, the backing under the pixels. */
    heldSvg.replaceChildren(...kids);
    if (ground() && !isVector()) { kids[0].remove(); }
    heldSvg.setAttribute("aria-label", `The ${b.name} you picked up, as ${fmt.toUpperCase()}.`);
    view.frame = [x0, y0, x1, y1];
    pix.style.display = isVector() ? "none" : "";
  };
  /* Really draws it at the size it would be saved, and shows you those pixels. `res` runs up from a handful to all of them. */
  const rasterise = async () => {
    if (isVector()) { raster = null; return drawLoupe(); }
    const my = ++job, [x, y, w, h] = shown.b, g = 14 / view.s, per = res / POINT, W = Math.max(3, Math.round((w + 2 * g) * per)), H = Math.max(3, Math.round((h + 2 * g) * per));
    let c = document.createElement("canvas"); c.width = W; c.height = H; let p = c.getContext("2d");
    const back = ground();
    if (back) { p.fillStyle = back; p.fillRect(0, 0, W, H); }
    p.setTransform(W / (w + 2 * g), 0, 0, H / (h + 2 * g), -(x - g) * W / (w + 2 * g), -(y - g) * H / (h + 2 * g)); inside(p, 0, view.d); inside(p, 1, view.d);
    if (fmt === "jpeg" && res === 1) { const i = new Image(); i.src = c.toDataURL("image/jpeg", .3); try { await i.decode(); } catch {} if (my !== job) return; p.setTransform(1, 0, 0, 1, 0, 0); p.drawImage(i, 0, 0); }
    raster = { c, x: x - g, y: y - g, w: w + 2 * g, h: h + 2 * g };
    /* See-through shows as the checks every designer knows, one size whatever the pixels. */
    const k = pix.getContext("2d"), N = back ? 1 : Math.max(1, Math.round(900 / W)); pix.width = W * N; pix.height = H * N; k.imageSmoothingEnabled = false;
    if (!back) checks(k, W * N, H * N, W * N / 42);
    k.drawImage(c, 0, 0, W * N, H * N);
    const e = heldSvg.clientWidth / 700, [x0, y0, x1, y1] = view.frame; pix.style.transform = `translate(${x0 * e}px, ${y0 * e}px) scale(${(x1 - x0) * e / (W * N)}, ${(y1 - y0) * e / (H * N)})`;
    drawLoupe();
  };
  const CHECK = () => shown.k === "w" ? ["#4a4a4a", "#3a3a3a"] : ["#fff", "#d2d2d2"];
  const checks = (k, w, h, s) => { const [a, b] = CHECK(); k.fillStyle = a; k.fillRect(0, 0, w, h); k.fillStyle = b; for (let j = 0; j * s < h; j++) for (let i = j % 2; i * s < w; i += 2) k.fillRect(i * s, j * s, s, s); };
  const drawThing = () => {
    thing.style.transform = `translate3d(${T.x.x}px, ${T.y.x}px, 0) rotate(${T.r.x}deg) scale(${Math.max(.02, T.s.x)})`;
    const p = $(".pts", heldSvg); if (p) { p.style.opacity = clamp(grown.x * 1.4); p.style.transform = `scale(${lerp(1.16, 1, grown.x)})`; }
  };
  function drawLoupe() {
    if (!view || !bench.clientWidth) return;
    const size = loupe.offsetWidth, N = 440;
    loupe.style.transform = `translate3d(${L.x.x - size / 2}px, ${L.y.x - size / 2}px, 0)`;
    /* What's under the glass, in the piece's own measure, wherever the two have got to. */
    const e = heldSvg.clientWidth / 700, k = T.s.x, a = -T.r.x * Math.PI / 180, mx = thing.offsetLeft + thing.offsetWidth / 2 + T.x.x, my = thing.offsetTop + thing.offsetHeight / 2 + T.y.x;
    const rx = (L.x.x - mx) / k, ry = (L.y.x - my) / k, lx = rx * Math.cos(a) - ry * Math.sin(a) + thing.offsetWidth / 2, ly = rx * Math.sin(a) + ry * Math.cos(a) + thing.offsetHeight / 2;
    let ux = (lx / e - view.ox) / view.s, uy = (ly / e - view.oy) / view.s;
    if (aim) { ux = lerp(ux, aim.x, L.at.x); uy = lerp(uy, aim.y, L.at.x); }
    const seed = seedOf(shown), turn = Math.log(1 / seed.k), lap = !raster && aim && L.z.x > turn * 1.6 ? Math.floor((L.z.x - turn * .6) / turn / 2) * 2 : 0;
    /* Every two letters in, it's the same view again, so the sums never get out of hand. */
    if (lap > 0) { ux = lerp(aim.x, ux, seed.k ** -lap); uy = lerp(aim.y, uy, seed.k ** -lap); if (Math.abs(ux - aim.x) > 1e4 || L.at.x > .999) { ux = aim.x; uy = aim.y; } }
    const z = Math.exp(L.z.x - lap * turn) * view.s * e * k * N / size, half = N / 2 / z;
    pen.setTransform(1, 0, 0, 1, 0, 0); pen.fillStyle = GREY; pen.fillRect(0, 0, N, N);
    pen.translate(N / 2, N / 2); pen.rotate(-a); pen.translate(-N / 2, -N / 2);
    const X = v => (v - ux + half) * z, Y = v => (v - uy + half) * z;
    if (raster) {
      pen.imageSmoothingEnabled = false; const { c, x, y, w, h } = raster, px = w / c.width, py = h / c.height;
      /* Only the pixels in view: blown up whole, they'd be bigger than any canvas. */
      const i0 = clamp(Math.floor((ux - half * 1.5 - x) / px), 0, c.width), i1 = clamp(Math.ceil((ux + half * 1.5 - x) / px), 0, c.width), j0 = clamp(Math.floor((uy - half * 1.5 - y) / py), 0, c.height), j1 = clamp(Math.ceil((uy + half * 1.5 - y) / py), 0, c.height);
      if (i1 > i0 && j1 > j0) {
        const q = [X(x + i0 * px), Y(y + j0 * py), (i1 - i0) * px * z, (j1 - j0) * py * z];
        if (!ground()) { pen.save(); pen.beginPath(); pen.rect(...q); pen.clip(); pen.fillStyle = CHECK()[0]; pen.fillRect(-N, -N, 3 * N, 3 * N); pen.fillStyle = CHECK()[1]; for (let j = -4; j < 15; j++) for (let i = -4 + (j & 1); i < 15; i += 2) pen.fillRect(i * 40, j * 40, 40, 40); pen.restore(); }
        pen.drawImage(c, i0, j0, i1 - i0, j1 - j0, ...q);
      }
      return;
    }
    if (fmt === "pdf") { const [x, y, w, h] = shown.b, g = 14 / view.s; pen.fillStyle = ground(); pen.fillRect(X(x - g), Y(y - g), (w + 2 * g) * z, (h + 2 * g) * z); }
    pen.save(); pen.translate(X(0), Y(0)); pen.scale(z, z); for (let n = lap ? -1 : 0; n < 5; n++) inside(pen, n, view.d); pen.restore();
    if (fmt !== "svg" || lap) return;
    const on = nodes.filter(n => Math.abs(n.x - ux) < half * 1.6 && Math.abs(n.y - uy) < half * 1.6 || n.arms.some(q => Math.abs(q[0] - ux) < half * 1.4 && Math.abs(q[1] - uy) < half * 1.4));
    for (const [c, w] of [["#fff", 7], ["#000", 3]]) { pen.strokeStyle = c; pen.lineWidth = w; pen.beginPath(); for (const n of on) for (const q of n.arms) { pen.moveTo(X(n.x), Y(n.y)); const f = Math.min(1, 900 / Math.max(1, Math.hypot(q[0] - n.x, q[1] - n.y) * z)); pen.lineTo(X(lerp(n.x, q[0], f)), Y(lerp(n.y, q[1], f))); } pen.stroke(); }
    for (const n of on) { for (const q of n.arms) { pen.beginPath(); pen.arc(X(q[0]), Y(q[1]), 7, 0, 7); pen.fillStyle = "#000"; pen.fill(); } pen.fillStyle = "#fff"; pen.strokeStyle = "#000"; pen.lineWidth = 3; pen.fillRect(X(n.x) - 9, Y(n.y) - 9, 18, 18); pen.strokeRect(X(n.x) - 9, Y(n.y) - 9, 18, 18); }
  }
  const drawLabels = () => labels.forEach(l => { l.el.style.transform = `translate3d(${l.x.x}px, 0, 0) scale(${l.s.x})`; });
  const dip = l => { l.s.v = -7; };
  const pickStep = dt => {
    /* Over the word it was dropped on, the piece goes in as one thing and comes out as another. */
    if (eaten && T.s.x < .2) { become(eaten); eaten = null; T.s.t = 1; T.x.t = T.y.t = 0; T.r.t = 0; }
    const on = steps(dt, T.x, T.y, T.s, T.r, L.x, L.y, L.z, L.at, grown, ...labels.flatMap(l => [l.x, l.s]));
    drawThing(); drawLoupe(); drawLabels(); return on || !!eaten;
  };
  const wakePick = () => wake(pickStep);
  const settleLabels = () => labels.forEach(l => { l.el.classList.remove("over"); l.x.t = l.i.checked && !D.slim ? 14 : 0; l.s.t = 1; });
  let climb = 0;
  const become = f => {
    fmt = f; L.n = 0; L.z.t = Math.log(6); L.at.t = 0; inputs.forEach(i => { i.checked = i.value === f; }); nowSay.textContent = SAY[f]; settleLabels(); clearTimeout(climb);
    const l = labels.find(q => q.i.value === f); if (l) dip(l);
    grown.snap(still ? 1 : 0); grown.t = 1; drawHeld(); raster = null;
    if (isVector()) { drawLoupe(); wakePick(); return; }
    /* A handful of big pixels first, then all of them. */
    const run = still ? [1] : [.03, .045, .07, .12, .22, .45, 1]; let i = 0;
    const next = () => { res = run[i++]; rasterise(); if (i < run.length) climb = setTimeout(next, 95); }; next(); wakePick();
  };
  const middle = l => { const a = $("span", l.el).getBoundingClientRect(), b = bench.getBoundingClientRect(); return [a.left + a.width / 2 - b.left - thing.offsetLeft - thing.offsetWidth / 2, a.top + a.height / 2 - b.top - thing.offsetTop - thing.offsetHeight / 2]; };
  const feed = l => { const [x, y] = middle(l); eaten = l.i.value; T.x.t = x; T.y.t = y; T.s.t = .06; T.r.t = -14; T.x.k = T.y.k = 150; T.x.d = T.y.d = 19; if (still) { eaten = null; become(l.i.value); T.x.snap(0); T.y.snap(0); T.s.snap(1); T.r.snap(0); } wakePick(); };
  const over = e => {
    let best = null; for (const l of labels) { const r = l.el.getBoundingClientRect(), s = $("span", l.el).getBoundingClientRect(); if (e.clientX > s.left - 26 && e.clientX < s.right + 26 && e.clientY > r.top && e.clientY < r.bottom) best = l; } return best;
  };
  let off = null;
  hand(heldSvg, {
    start() { off = { x: T.x.x, y: T.y.x }; thing.classList.add("held"); eaten = null; T.x.k = T.y.k = 800; T.x.d = T.y.d = 50; T.s.t = .9; pickBox.classList.add("busy"); },
    move(dx, dy, e) {
      T.x.t = off.x + dx; T.y.t = off.y + dy; T.r.t = clamp((T.x.t - T.x.x) * .06, -13, 13);
      const l = over(e); T.s.t = l ? .42 : .9; labels.forEach(q => { q.el.classList.toggle("over", q === l); q.x.t = q === l && !D.slim ? 26 : 0; q.s.t = q === l ? 1.07 : 1; }); wakePick();
    },
    end(vx, vy, e) {
      thing.classList.remove("held"); const l = e.type === "pointerup" && over(e); T.x.k = T.y.k = 120; T.x.d = T.y.d = 14;
      if (l) return feed(l);
      settleLabels(); T.x.v = vx; T.y.v = vy; T.r.v = clamp(vx * .1, -160, 160); T.x.t = T.y.t = T.r.t = 0; T.s.t = 1; wakePick();
    },
  });
  inputs.forEach((i, n) => i.addEventListener("change", () => feed(labels[n])));
  labels.forEach(l => l.i.addEventListener("click", () => { if (l.i.value === fmt && !eaten) { dip(l); wakePick(); } }));
  /* The loupe: move it, or press it and go deeper. Paths stay sharp. Pixels turn into squares. */
  hand(loupe, {
    start() { off = { x: L.x.x, y: L.y.x }; loupe.classList.add("held"); L.x.k = L.y.k = 900; L.x.d = L.y.d = 54; if (L.n) { L.n = 0; L.z.t = Math.log(6); L.at.t = 0; } },
    move(dx, dy) { L.x.t = off.x + dx; L.y.t = off.y + dy; wakePick(); },
    end(vx, vy) { loupe.classList.remove("held"); L.x.k = L.y.k = 120; L.x.d = L.y.d = 16; L.x.v = vx; L.y.v = vy; const r = loupe.offsetWidth * .3; L.x.t = clamp(L.x.t + vx * .12, r, bench.clientWidth - r); L.y.t = clamp(L.y.t + vy * .12, r, bench.clientHeight - r); wakePick(); },
    tap() { deeper(); },
  });
  const deeper = () => {
    if (!L.n) { aim = seedOf(shown); L.at.t = 1; }
    L.n++;
    if (isVector()) L.z.t = Math.log(6) + L.n * Math.log(1 / seedOf(shown).k);
    else { if (L.n > 2) { L.n = 0; L.at.t = 0; } L.z.t = Math.log([6, 30, 150][L.n]); }
    wakePick();
  };
  loupe.addEventListener("keydown", e => { const d = ARROWS[e.key]; if (!d) return; e.preventDefault(); L.x.t = clamp(L.x.t + d[0] * 24, 0, bench.clientWidth); L.y.t = clamp(L.y.t + d[1] * 24, 0, bench.clientHeight); if (L.n) { L.n = 0; L.z.t = Math.log(6); L.at.t = 0; } wakePick(); });
  const measurePick = () => {
    drawHeld(); const e = heldSvg.clientWidth / 700;
    /* It lies over the point furthest out to the right, where there's an edge to look at. The speck is left for you to find. */
    const far = nodes.reduce((a, n) => n.x + n.y * .35 > a.x + a.y * .35 ? n : a); L.x.snap(thing.offsetLeft + (far.x * view.s + view.ox) * e); L.y.snap(thing.offsetTop + (far.y * view.s + view.oy) * e);
    settleLabels(); labels.forEach(l => l.x.snap(l.x.t)); if (!isVector()) { res = 1; rasterise(); } drawThing(); drawLoupe(); drawLabels();
  };
  showPiece = () => { L.n = 0; L.z.snap(Math.log(6)); L.at.snap(0); aim = null; measurePick(); };
  /* It's set down on the table as you get there. */
  near(bench, () => { if (still || armed) return; armed = true; T.y.snap(-70); T.s.snap(1.07); T.r.snap(-7); T.y.t = T.r.t = 0; T.s.t = 1; wakePick(); }, "0px 0px -40% 0px");

  /* ── Five opens ─────────────────────────────────────────────────────── */
  const opensBox = $(".opens"), bank = $(".bank"), num = $(".n"), sums = $(".tally a");
  const caps = $$(".open").map((el, i) => ({ el, i, btn: $("button", el), ink: $(".ink", el), pic: $("picture", el), ring: $(".ring", el), a: +el.dataset.a, l: new Spring(0, 130, 16), r: new Spring(0, 130, 16), art: new Spring(0, 120, 16, .002), fill: 1, name: $("button", el).getAttribute("aria-label").slice(5) }));
  let B = {}, wide = null, spent = [], opened = still;
  const tally = () => { const n = caps.filter(c => c.fill >= 1 && c !== wide).length; if (num.textContent !== String(n)) { num.textContent = n; sums.textContent = n === 1 ? "free open" : "free opens"; if (!still) num.animate([{ transform: "translateY(-.18em)", opacity: .2 }, { transform: "none", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.2,.9,.25,1)" }); } };
  const seat = now => {
    const { W, H, gap } = B, slim = W < 560, w = wide ? Math.min(H * (slim ? .82 : .84) * wide.a + (slim ? 26 : H * .16), W - 4 * gap - 4 * (slim ? 26 : W * .07)) : 0;
    let x = 0; for (const c of caps) { const cw = !opened ? (slim ? 26 : W * .07) : !wide ? (W - 4 * gap) / 5 : c === wide ? w : (W - 4 * gap - w) / 4; c.l.t = x; c.r.t = x + cw; if (now) { c.l.snap(x); c.r.snap(x + cw); } x += cw + gap; }
  };
  const measureOpens = () => { B = { W: bank.clientWidth, H: bank.clientHeight, gap: clamp(bank.clientWidth * .012, 8, 26) }; bank.style.setProperty("--r", (B.W - 4 * B.gap) / 10 + "px"); seat(true); wake(opensStep); };
  const opensStep = dt => {
    let on = false;
    for (const c of caps) {
      if (steps(dt, c.l, c.r, c.art)) on = true;
      const l = c.l.x, r = Math.max(c.r.x, l + 4), { W, H } = B, mid = (l + r) / 2, pw = H * c.a, s = Math.min(B.W < 560 ? .82 : .84, (c.r.t - c.l.t - 22) / pw || .1);
      c.el.style.transform = `translate3d(${l}px, 0, 0)`; c.btn.style.transform = `translate3d(${r - l - W}px, 0, 0)`;
      const inside = mid - (r - W);
      if (c === wide || c.art.x > .01) c.s = c === wide ? s : c.s;
      c.pic.style.transform = `translate3d(${inside - pw / 2}px, 0, 0) scale(${(c.s || s) * lerp(.72, 1, c.art.x)})`; c.pic.style.opacity = clamp(c.art.x * 1.3);
      c.ring.style.transform = `translate(${inside}px, ${c === wide ? H - 24 : H / 2}px)`;
    }
    /* Used ones fill up again, one at a time. An hour goes quickly here. */
    if (spent.length && spent[0] !== wide) { const c = spent[0]; c.fill = Math.min(1, c.fill + (still ? 1 : dt / 4.5)); on = true; if (c.fill >= 1) { spent.shift(); c.r.v += 60; c.l.v -= 60; tally(); } }
    for (const c of caps) c.ink.style.transform = `translate3d(0, ${(1 - (c === wide ? 1 : c.fill)) * 101}%, 0)`;
    return on;
  };
  const open = c => {
    const was = wide; wide = c === wide ? null : c.fill >= 1 ? c : wide;
    if (c.fill < 1 && c !== was) { c.l.v = -260; c.r.v = -260; return wake(opensStep); } /* nothing in it yet: it shakes its head */
    if (was) { was.art.t = 0; was.fill = 0; spent.push(was); was.btn.setAttribute("aria-expanded", "false"); }
    if (wide) { wide.art.t = 1; wide.btn.setAttribute("aria-expanded", "true"); }
    tally(); seat(); wake(opensStep);
  };
  caps.forEach(c => c.btn.addEventListener("click", () => open(c)));
  near(bank, () => { opened = true; if (B.W) { seat(); wake(opensStep); } }, "0px 0px -30% 0px");

  /* ── The page ───────────────────────────────────────────────────────── */
  let queued = 0, size = "";
  const frame = () => { queued = 0; if (still) return; foldScroll(); deskScroll(); };
  const queue = () => { if (!queued) queued = requestAnimationFrame(frame); };
  const measure = () => {
    vw = document.documentElement.clientWidth; const now = vw + "x" + innerHeight; if (now === size) return;
    /* A phone's address bar coming and going isn't a new window. */
    const bar = size.startsWith(vw + "x") && matchMedia("(pointer: coarse)").matches && Math.abs(innerHeight - +size.split("x")[1]) < 130; size = now;
    if (bar) { vh = stage.clientHeight; return; }
    measureDesk(); measureKinds(); measureFold(); drawFold(); measurePick(); measureOpens(); queue();
  };
  addEventListener("scroll", queue, { passive: true }); addEventListener("resize", measure);

  /* ── Begin: the first cut is made for you ───────────────────────────── */
  if (still) { inked.add("amp"); Object.assign(amp, { x: -8, y: -40, r: -3, l: 1, tx: -8, ty: -40, tr: -3, tl: 1, up: true }); amp.hole.classList.add("on"); place(amp); count(); }
  else {
    amp.el.classList.remove("in", "up"); $("#t-amp").classList.remove("in"); amp.el.removeAttribute("transform"); amp.el.setAttribute("aria-pressed", "false");
    $("#k-amp circle").setAttribute("r", 0);
    setTimeout(() => { if (demo && !amp.up) cut(amp, () => { aside(amp); }); }, 500);
    /* Then the next letter along gives a twitch. */
    const e = bits.find(b => b.tile === "e"); setTimeout(() => { if (demo && !e.up && !e.busy) { e.vr = 190; go(e); } }, 2600);
  }
  document.documentElement.classList.add("ready");
  measure(); frame();
  if (still) { mode = ""; show("work"); drawDesk(); }
})();
