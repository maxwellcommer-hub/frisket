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
  bits.forEach(({ el, b }) => {
    const r = document.createElementNS(NS, "rect");
    r.setAttribute("class", "hit"); r.setAttribute("x", b[0] - 6); r.setAttribute("y", b[1] - 6); r.setAttribute("width", b[2] + 12); r.setAttribute("height", b[3] + 12);
    el.prepend(r);
  });
  const byEl = new Map(bits.map(b => [b.el, b])), amp = bits.find(b => b.name === "ampersand");
  let moving = new Set(), ticking = 0, last = 0, held = null, shown = amp;

  const place = b => {
    const s = 1 + .035 * b.l;
    b.el.setAttribute("transform", `translate(${b.x.toFixed(2)} ${b.y.toFixed(2)}) rotate(${b.r.toFixed(2)} ${b.cx} ${b.cy}) translate(${b.cx} ${b.cy}) scale(${s.toFixed(4)}) translate(${-b.cx} ${-b.cy})`);
    b.shade.style.opacity = .26 * clamp(b.l);
    b.shade.style.transform = `translate(${13 * b.l}px, ${17 * b.l}px)`;
  };
  const tick = now => {
    const dt = Math.min(.032, (now - last) / 1000 || .016); last = now;
    for (const b of moving) {
      const drag = held === b, k = drag ? 900 : 210, d = drag ? 52 : 21;
      let rest = true;
      for (const a of ["x", "y", "r", "l"]) {
        const v = "v" + a, t = b["t" + a];
        for (let i = 0; i < 2; i++) { b[v] += (k * (t - b[a]) - d * b[v]) * dt / 2; b[a] += b[v] * dt / 2; }
        if (Math.abs(t - b[a]) > (a === "l" ? .004 : .15) || Math.abs(b[v]) > (a === "l" ? .02 : 1)) rest = false;
      }
      if (rest && !drag) {
        b.x = b.tx; b.y = b.ty; b.r = b.tr; b.l = b.tl; moving.delete(b);
        if (!b.up) { b.el.classList.remove("up"); b.hole.classList.remove("on"); }
      }
      place(b);
    }
    ticking = moving.size ? requestAnimationFrame(tick) : 0;
  };
  const go = b => {
    if (still && held !== b) { b.x = b.tx; b.y = b.ty; b.r = b.tr; b.l = b.tl; place(b); if (!b.up) { b.el.classList.remove("up"); b.hole.classList.remove("on"); } return; }
    moving.add(b); if (!ticking) { last = performance.now(); ticking = requestAnimationFrame(tick); }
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

  const front = b => { if (layer.lastElementChild === b.el) return; const f = document.activeElement === b.el; layer.append(b.el); if (f) b.el.focus({ preventScroll: true }); };
  const count = () => { back.hidden = !bits.some(b => b.up); };
  const raise = b => {
    b.up = true; b.tl = 1; b.el.classList.add("up"); b.hole.classList.add("on"); b.el.setAttribute("aria-pressed", "true");
    shown = b; eye = null; drawHeld(); count();
  };
  const settle = b => {
    b.up = false; b.tx = b.ty = b.tr = b.tl = 0; b.el.setAttribute("aria-pressed", "false"); count(); go(b);
  };
  /* Where a piece goes when nobody is holding it: up and off the sheet a little, clear of the tile. */
  const aside = b => { const s = clamp(b.b[3] * .16, 26, 64); b.tx = b === amp ? -8 : (b.cx % 3 - 1) * 10; b.ty = b === amp ? -40 : -s; b.tr = b === amp ? -3 : (b.cx % 2 ? -4 : 4); };

  const cut = (b, done) => {
    if (b.busy) return;
    b.busy = true; front(b);
    /* The first outline is the outside of the letter: that's the one the blade follows. */
    let len = b.outer;
    if (!len) {
      const p = document.createElementNS(NS, "path"); len = 0;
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
  const toggle = b => { if (b.busy) return; if (b.up) settle(b); else cut(b, () => { aside(b); said.textContent = `${b.name} cut out`; }); };

  let grab = null;
  const unit = () => 2000 / svg.getBoundingClientRect().width;
  const follow = (b, e) => {
    const u = unit(), box = svg.getBoundingClientRect(), h = hero.getBoundingClientRect();
    b.tx = clamp(grab.bx + (e.clientX - grab.x) * u, (h.left - box.left) * u - b.cx + 30, (h.right - box.left) * u - b.cx - 30);
    b.ty = clamp(grab.by + (e.clientY - grab.y) * u, (h.top - box.top) * u - b.cy + 30, (h.bottom - box.top) * u - b.cy - 30);
    b.tr = clamp((b.tx - b.x) * .06, -14, 14) + (b.up ? -2 : 0);
    go(b);
  };
  /* A finger going up or down scrolls the page, whatever it lands on. A letter moves for a sideways drag or a short hold; a tap cuts it or puts it back. */
  const begin = g => {
    const { b } = g; clearTimeout(g.hold); g.wait = false; b.el.classList.add("held");
    if (b.up) { front(b); held = b; follow(b, g.e); }
    else cut(b, () => { if (grab === g) { held = b; g.bx = 0; g.by = -26; follow(b, g.e); } else if (g.far > 24) { grab = g; follow(b, g.e); grab = null; b.tr = -3; } else aside(b); });
    b.el.setPointerCapture(g.id);
  };
  svg.addEventListener("pointerdown", e => {
    const b = byEl.get(e.target.closest(".bit")); if (!b || e.button || b.busy || grab) return;
    demo = false;
    const g = grab = { b, id: e.pointerId, x: e.clientX, y: e.clientY, bx: b.tx, by: b.ty, far: 0, was: b.up, e, wait: e.pointerType === "touch" };
    if (g.wait) g.hold = setTimeout(() => begin(g), 240); else begin(g);
  });
  svg.addEventListener("pointermove", e => {
    if (!grab || e.pointerId !== grab.id) return;
    const dx = Math.abs(e.clientX - grab.x), dy = Math.abs(e.clientY - grab.y);
    grab.e = e; grab.far = Math.max(grab.far, Math.hypot(dx, dy));
    if (grab.wait) { if (dx > 8 && dx > dy * 1.3) begin(grab); else if (dy > 8) clearTimeout(grab.hold); return; }
    if (held === grab.b) follow(held, e);
  });
  const drop = e => {
    if (!grab || e.pointerId !== grab.id) return;
    const { b, far, was, wait, hold } = grab, lost = e.type === "pointercancel"; clearTimeout(hold); grab = null; b.el.classList.remove("held");
    if (wait) { if (!lost && far < 10) toggle(b); return; }
    if (held !== b) { if (lost && b.busy) b.stop = true; return; } /* let go early: the cut finishes and the piece lands there */
    held = null;
    if (was && far < 6 && !lost) return settle(b);
    if (Math.hypot(b.tx, b.ty) < 34) return was || far > 6 ? settle(b) : (aside(b), go(b));
    b.tr = clamp(b.vx * .004, -9, 9) || -3; go(b);
  };
  svg.addEventListener("pointerup", drop); svg.addEventListener("pointercancel", drop);
  svg.addEventListener("touchmove", e => { if (grab && !grab.wait && e.cancelable) e.preventDefault(); }, { passive: false });
  svg.addEventListener("mousedown", e => { if (!e.target.closest(".bit")) e.preventDefault(); });
  svg.addEventListener("contextmenu", e => { if (grab) e.preventDefault(); });
  /* Screen readers press with a click and no pointer. */
  svg.addEventListener("click", e => { const b = byEl.get(e.target.closest(".bit")); if (b && e.detail === 0 && !e.pointerType) toggle(b); });

  /* One stop for the Tab key; arrows go from letter to letter. */
  const seen = () => bits.filter(b => b.el.getClientRects().length);
  let here = amp; amp.el.tabIndex = 0;
  const visit = b => { here.el.tabIndex = -1; here = b; b.el.tabIndex = 0; b.el.focus(); };
  svg.addEventListener("keydown", e => {
    const b = byEl.get(e.target); if (!b) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) toggle(b); return; }
    if (e.key === "Escape" && b.up) return settle(b);
    const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]; if (!dir) return;
    e.preventDefault();
    if (e.shiftKey && b.up) { b.tx += dir[0] * 40; b.ty += dir[1] * 40; return go(b); }
    let best = null, score = 1e9;
    for (const o of seen()) {
      const dx = o.cx - b.cx, dy = o.cy - b.cy, along = dx * dir[0] + dy * dir[1], off = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]);
      if (o !== b && along > 4 && along + off * 2.2 < score) { score = along + off * 2.2; best = o; }
    }
    if (best) visit(best);
  });
  back.addEventListener("click", () => { bits.filter(b => b.up).forEach(settle); said.textContent = "All the letters are back"; visit(here); });

  /* The pointer is the knife, tip first. */
  if (matchMedia("(hover: hover)").matches) {
    const k = `<svg xmlns='${NS}' width='48' height='64' viewBox='-6 -266 200 272'><g transform='scale(.7)'><path d='M0 0L30-66L62-50Z' fill='#eee' stroke='#000' stroke-width='7'/><path d='M26-64L68-44L80-66L36-88Z' fill='#8b8b8b' stroke='#000' stroke-width='7'/><path d='M38-90L80-69L212-340Q219-362 199-372Q179-381 168-362Z' fill='#000' stroke='#fff' stroke-width='7'/></g></svg>`;
    svg.style.setProperty("--knife", `url("data:image/svg+xml,${encodeURIComponent(k)}") 2 62, pointer`);
  }

  /* ── One piece, held ────────────────────────────────────────────────── */
  const heldSvg = $("#held"), loupe = $("#loupe"), pen = loupe.getContext("2d"), bench = $(".bench");
  /* A 17 by 11 inch sheet, 2000 units across: what one point, and so one pixel at 1x, comes to. */
  const POINT = 2000 / 1224, ZOOM = 7, GREY = "#b8b8b8";
  let view = null, eye = null;
  const pick = n => $(`input[name="${n}"]:checked`).value;
  const el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
  function drawHeld() {
    const b = shown, [x, y, w, h] = b.b, W = 700, H = 640, s = Math.min(W * .72 / w, H * .74 / h), ox = (W - w * s) / 2 - x * s, oy = (H - h * s) / 2 - y * s;
    const f = pick("f"), d = b.path.getAttribute("d");
    view = { s, ox, oy, d: new Path2D(d) };
    const g = el("g", { transform: `translate(${ox} ${oy}) scale(${s})` }), bx = x * s + ox, by = y * s + oy, bw = w * s, bh = h * s, m = 14;
    const kids = [];
    if (f === "jpeg") kids.push(el("rect", { x: bx, y: by, width: bw, height: bh, fill: "#fff" }));
    g.append(el("path", { d, "fill-rule": "evenodd", fill: INK[b.k], ...(f === "svg" ? { "fill-opacity": b.k === "w" ? .9 : .82 } : {}) })); kids.push(g);
    if (f === "svg") {
      let arms = "", dots = "", tips = "", at = null;
      const X = v => (v * s + ox).toFixed(1), Y = v => (v * s + oy).toFixed(1), sq = (a, c, r) => `M${(a * s + ox - r).toFixed(1)} ${(c * s + oy - r).toFixed(1)}h${2 * r}v${2 * r}h${-2 * r}z`;
      for (const [, c, a] of d.matchAll(/([MLC])([^MLCZ]*)/g)) {
        const v = a.match(/-?\d*\.?\d+/g).map(Number);
        if (c === "C") { arms += `M${X(at[0])} ${Y(at[1])}L${X(v[0])} ${Y(v[1])}M${X(v[2])} ${Y(v[3])}L${X(v[4])} ${Y(v[5])}`; for (const i of [0, 2]) dots += `M${(v[i] * s + ox - 3).toFixed(1)} ${Y(v[i + 1])}a3 3 0 1 0 6 0a3 3 0 1 0-6 0`; }
        at = v.slice(-2); if (c !== "M") tips += sq(at[0], at[1], 4);
      }
      kids.push(el("path", { d: arms, stroke: "#fff", "stroke-width": 3.4, fill: "none" }), el("path", { d: arms, stroke: "#000", "stroke-width": 1.4, fill: "none" }),
        el("path", { d: dots, fill: "#000", stroke: "#fff", "stroke-width": 1 }), el("path", { d: tips, fill: "#fff", stroke: "#000", "stroke-width": 1.6 }));
    }
    kids.push(el("rect", { x: bx - m, y: by - m, width: bw + 2 * m, height: bh + 2 * m, fill: "none", stroke: "#000", "stroke-width": 1.5 }));
    for (const [a, c] of [[bx - m, by - m], [bx + bw + m, by - m], [bx - m, by + bh + m], [bx + bw + m, by + bh + m]]) kids.push(el("rect", { x: a - 6, y: c - 6, width: 12, height: 12, fill: "#000", stroke: "#fff", "stroke-width": 2 }));
    heldSvg.replaceChildren(...kids);
    heldSvg.setAttribute("aria-label", `The ${b.name} you picked up, with a handle at each corner.`);
    drawLoupe();
  }
  const tiny = document.createElement("canvas"), tinyPen = tiny.getContext("2d");
  function drawLoupe() {
    if (!view || !bench.clientWidth) return;
    const w = bench.clientWidth, k = 700 / heldSvg.clientWidth, size = loupe.offsetWidth;
    if (!eye) {
      /* It starts over the point furthest out to the right, where there's always an edge to look at. */
      const pts = [...shown.path.getAttribute("d").matchAll(/([\d.]+) ?(-?[\d.]+)(?=[MLCZ])/g)].map(m => [+m[1], +m[2]]), far = pts.reduce((a, c) => c[0] + c[1] * .35 > a[0] + a[1] * .35 ? c : a);
      eye = { x: (far[0] * view.s + view.ox) / 700, y: (far[1] * view.s + view.oy) / 640 };
    }
    const px = eye.x * w, py = eye.y * heldSvg.clientHeight;
    const rim = size / 2 - 12; /* the glass itself stays on the bench */
    loupe.style.transform = `translate(${clamp(px, rim, w - rim) - size / 2}px, ${py - size / 2}px)`;
    const f = pick("f"), b = shown, ux = (px * k - view.ox) / view.s, uy = (py * k - view.oy) / view.s;
    const N = 440, z = ZOOM * view.s / k * (N / size) * .45, half = N / 2 / z;
    const paint = (c, scale, x0, y0) => {
      c.setTransform(scale, 0, 0, scale, -x0 * scale, -y0 * scale);
      if (f === "jpeg") { c.fillStyle = "#fff"; c.fillRect(...b.b); }
      c.fillStyle = INK[b.k]; c.fill(view.d, "evenodd");
    };
    pen.setTransform(1, 0, 0, 1, 0, 0); pen.fillStyle = GREY; pen.fillRect(0, 0, N, N);
    if (f === "svg" || f === "pdf") return paint(pen, z, ux - half, uy - half);
    /* Pixels: draw it at the size the export would be, then look at that through the glass. */
    const per = 2 / POINT, n = Math.ceil(2 * half * per) + 2, x0 = Math.floor((ux - half) * per) / per, y0 = Math.floor((uy - half) * per) / per;
    tiny.width = tiny.height = n; paint(tinyPen, per, x0, y0);
    pen.imageSmoothingEnabled = false; pen.drawImage(tiny, (x0 - ux + half) * z, (y0 - uy + half) * z, n / per * z, n / per * z);
  }
  const look = e => { const r = bench.getBoundingClientRect(); eye = { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / heldSvg.clientHeight) }; drawLoupe(); };
  bench.addEventListener("pointermove", e => { if (e.pointerType === "mouse" || loupe.hasPointerCapture(e.pointerId)) look(e); });
  bench.addEventListener("pointerdown", e => { if (e.target === loupe) loupe.setPointerCapture(e.pointerId); else look(e); });
  $$(".opts input").forEach(i => i.addEventListener("change", () => {
    drawHeld();
    if (!still) heldSvg.animate({ transform: ["scale(.94) rotate(-1.2deg)", "none"] }, { duration: 520, easing: "cubic-bezier(.3, 1.7, .5, 1)" });
  }));

  /* ── The opens ──────────────────────────────────────────────────────── */
  const bank = $$(".bank i"), [left, refill] = $$(".meter .tally span"), acts = $$(".acts button"), WORDS = ["None", "One open", "Two opens", "Three opens", "Four opens", "Five opens"];
  let opens = 5;
  const tally = () => {
    bank.forEach((i, n) => i.classList.toggle("gone", n >= opens)); left.textContent = WORDS[opens] + " left."; refill.textContent = opens ? "One comes back every hour." : "One back in an hour.";
    acts.forEach(a => { const c = +a.dataset.spend; a.disabled = c > 0 ? opens < c : opens === 5; });
  };
  acts.forEach(a => a.addEventListener("click", () => {
    const was = opens; opens = clamp(opens - a.dataset.spend, 0, 5);
    bank.forEach((i, n) => i.style.setProperty("--wait", n < was ? `${(was - 1 - n) * 90}ms` : "0s")); tally(); /* two go one after the other */
    if (!still) left.animate({ transform: ["translateY(.35em)", "none"], opacity: [0, 1] }, { duration: 380, easing: "cubic-bezier(.2, .9, .25, 1)" });
    if (a.disabled) (acts.find(o => !o.disabled) || a).focus({ preventScroll: true });
  }));
  tally();

  /* ── Scenes that follow the scroll ──────────────────────────────────── */
  const table = $(".table"), duo = $(".duo"), phone = $(".phone"), pad = $(".pad"), half = { l: $(".left", duo), f: $(".front"), r: $(".right", duo) };
  const desk = $(".desk"), deskStage = $(".stick", desk), world = $(".world"), edge = $(".edge"), tag = $(".tag"), loose = $(".loose"), greys = $(".greys"), toggles = $$(".switch button");
  const end = $(".end"), off = $(".off");
  const lone = $$("path", loose), bulk = [lone.slice(0, 3), lone.slice(3)].map(g => { const b = g.map(p => p.getBBox()), x = Math.min(...b.map(o => o.x)), y = Math.min(...b.map(o => o.y)); return { x, y, w: Math.max(...b.map(o => o.x + o.width)) - x, h: Math.max(...b.map(o => o.y + o.height)) - y }; });
  let vw = 0, vh = 0, grey = [83, 83, 83], G = {};
  const through = s => { const r = s.getBoundingClientRect(); return { p: clamp(-r.top / (r.height - vh || 1)), on: r.bottom > -vh * .5 && r.top < vh * 1.5 }; };

  const measure = () => {
    vw = document.documentElement.clientWidth; vh = $(".stick", desk).clientHeight;
    const W = table.clientWidth, H = table.clientHeight, wide = W / H > 1.1;
    const big = Math.min(W / 971, H * .88 / 689, 1.2), all = wide ? Math.min(W / 2680, H / 1420) : Math.min(W / 1620, H * .52 / 1416);
    const end = wide ? all : Math.min(W / 971, H * .4 / 689);
    duo.style.setProperty("--u", big + "px"); phone.style.setProperty("--u", all + "px"); pad.style.setProperty("--u", all + "px");
    const dw = 971 * big, dh = 689 * big, gap = 88 * all, row = (460 + 971 + 1072) * all + 2 * gap, x0 = (W - row) / 2, low = wide ? (H + 1416 * all) / 2 : H;
    G = { W, H, big, dw, dh, scale: end / big, near: Math.min(H * .94 / dh, W * .92 / (dw / 2)),
      from: [(W - dw) / 2, (H - dh) / 2],
      to: wide ? [x0 + 460 * all + gap + 971 * all / 2 - dw / 2, low - 689 * all / 2 - dh / 2] : [(W - dw) / 2, 689 * end / 2 - dh / 2],
      phone: wide ? [x0, low - 976 * all] : [(W - (460 + 1072) * all - 24) / 2, H - 976 * all],
      pad: wide ? [x0 + row - 1072 * all, low - 1416 * all] : [(W - (460 + 1072) * all - 24) / 2 + 460 * all + 24, H - 1416 * all] };
    /* The desk: where the poster sits full, and where everything fits. */
    const slim = matchMedia("(max-aspect-ratio: 11/10)").matches, top = slim ? vw * .14 + 72 : 44, foot = slim ? 96 : 36, room = vh - top - foot;
    G.full = Math.min(room / 1125, vw * (slim ? .86 : .46) / 716); G.lift = 0;
    /* On an upright screen the loose pieces lie above and below the artboard, so everything can be bigger. */
    const [a, z] = bulk, air = 130;
    if (slim) G.lift = (a.h - z.h) / 2;
    lone.forEach((p, i) => p.setAttribute("transform", !slim ? "" : i < 3 ? `translate(${1287.5 - a.x - a.w / 2} ${418.5 - air - a.y - a.h})` : `translate(${1287.5 - z.x - z.w / 2} ${1658.5 + air - z.y})`));
    G.wide = slim ? Math.min(vw * .88 / Math.max(785, a.w, z.w), room / (1240 + 2 * air + a.h + z.h)) : Math.min(vw * .60 / 1922, room * .82 / 1239);
    G.cy = top + room / 2 - vh / 2; G.dx = slim ? [0, 0] : [vw * .06, vw * .112]; G.slim = slim;
  };
  const drawFold = p => {
    const open = ease(part(p, .06, .5)), line = ease(part(p, .56, .86)), s = lerp(lerp(G.near, 1, open), G.scale, line);
    duo.style.transform = `translate3d(${lerp(G.from[0], G.to[0], line) - (1 - open) * G.dw * s / 4}px, ${lerp(G.from[1], G.to[1], line)}px, 0) scale(${s})`;
    half.f.style.transform = `translateZ(.5px) rotateY(${-180 * open}deg)`; half.l.style.transform = `translateZ(.5px) rotateY(${180 - 180 * open}deg)`;
    half.f.style.visibility = open > .5 ? "hidden" : ""; half.l.style.visibility = open < .5 ? "hidden" : "";
    phone.style.transform = `translate3d(${G.phone[0] - (1 - line) * (G.W * .5 + 200)}px, ${G.phone[1]}px, 0)`;
    pad.style.transform = `translate3d(${G.pad[0] + (1 - line) * (G.W * .7 + 200)}px, ${G.pad[1]}px, 0)`;
  };
  /* The devices play once, as they arrive. */
  let shownFold = still ? 1 : 0;
  if (!still) {
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; seen.disconnect();
      const t0 = performance.now(), run = now => { shownFold = clamp((now - t0) / 2300); drawFold(shownFold); if (shownFold < 1) requestAnimationFrame(run); };
      requestAnimationFrame(run);
    }, { rootMargin: "0px 0px -45%" });
    seen.observe(table);
  }
  let mode = "";
  const drawDesk = p => {
    const t = ease(part(p, .24, .68)), mix = grey.map(c => Math.round(c * t)), light = grey[0] > 120 && t > .55;
    const s = Math.exp(lerp(Math.log(G.full), Math.log(G.wide), t));
    world.style.transform = `translate3d(${lerp(...G.dx, t)}px, ${G.cy + G.lift * s * t}px, 0) scale(${s})`; tag.style.fontSize = `${13 / s}px`;
    deskStage.style.backgroundColor = `rgb(${mix})`; deskStage.style.setProperty("--board", `rgb(${mix})`); deskStage.style.setProperty("--fg", light ? "#000" : "#fff");
    loose.style.fill = grey[0] > 200 ? "#000" : "#fff";
    edge.style.opacity = part(t, .1, .45); tag.style.opacity = part(t, .7, 1) * .8; loose.style.opacity = part(t, .15, .5);
    const b = part(p, .5, .62);
    greys.style.opacity = b; greys.style.visibility = b > .5 ? "" : "hidden";
    const m = p > .46 ? "work" : "present"; if (m !== mode) { mode = m; toggles.forEach(x => x.setAttribute("aria-pressed", x.dataset.to === m)); }
  };
  let flat = 1, queued = 0;
  const frame = () => {
    queued = 0;
    if (still) { drawDesk(flat); return; }
    const d = through(desk); if (d.on) drawDesk(d.p);
    const r = end.getBoundingClientRect(); if (r.top < vh && r.bottom > 0) { const t = ease(clamp((vh * .62 - r.top) / (vh * .6))); off.style.transform = `translate(${t * 640}px, ${t * -640}px) rotate(${t * 5}deg)`; off.style.opacity = 1 - part(t, .75, 1); }
  };
  const queue = () => { if (!queued) queued = requestAnimationFrame(frame); };
  addEventListener("scroll", queue, { passive: true });
  new ResizeObserver(() => { measure(); drawFold(shownFold); drawLoupe(); queue(); }).observe(document.body);
  addEventListener("resize", () => { measure(); drawFold(shownFold); drawLoupe(); queue(); });

  toggles.forEach(b => { b.disabled = false; b.addEventListener("click", () => {
    const to = b.dataset.to === "work" ? 1 : 0;
    if (still) { flat = to; drawDesk(flat); return; }
    scrollTo({ top: desk.offsetTop + (desk.offsetHeight - vh) * (to ? .82 : .08), behavior: "smooth" });
  }); });
  $$("button", greys).forEach(b => b.addEventListener("click", () => {
    grey = b.dataset.grey.match(/\w\w/g).map(h => parseInt(h, 16));
    $$("button", greys).forEach(o => o.setAttribute("aria-pressed", o === b)); drawDesk(still ? flat : through(desk).p);
  }));

  /* The five kinds: set each row to the width in whichever serif is here, and go through the letter that was pressed. */
  const rows = $$(".row"), kinds = $$(".kind"), sheet = $(".kinds"), ruler = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const EM = 160, solids = new Map(); let settled = 0;
  const face = k => { const f = getComputedStyle(k); return `${f.fontWeight} ${EM}px ${f.fontFamily}`; };
  const fit = () => rows.forEach(row => {
    const cells = [...row.children], size = parseFloat(getComputedStyle(row).fontSize); let sum = (cells.length - 1) * .26;
    cells.forEach(k => {
      const word = k.dataset.word, b = $("b", k); ruler.font = face(k);
      const a = ruler.measureText(word[0]), z = ruler.measureText(word.at(-1)), l = -a.actualBoundingBoxLeft / EM, r = (z.width - z.actualBoundingBoxRight) / EM, w = b.offsetWidth / size - l - r;
      k.style.setProperty("--l", l.toFixed(4)); k.style.setProperty("--r", r.toFixed(4)); k.style.setProperty("--w", w.toFixed(4)); sum += w;
    });
    row.style.setProperty("--sum", sum.toFixed(4));
  });
  /* The biggest square that fits inside a letter's ink: the hole you can go through. In ems, from the letter's left and the baseline. */
  const solid = (k, c) => {
    if (solids.has(c)) return solids.get(c);
    const N = EM * 1.2 | 0, up = EM, cv = ruler.canvas; cv.width = cv.height = N; ruler.font = face(k); ruler.fillText(c, 0, up);
    const px = ruler.getImageData(0, 0, N, N).data, run = new Uint16Array(N * N); let best = 0, at = 0;
    for (let y = 1; y < N; y++) for (let x = 1; x < N; x++) if (px[(y * N + x) * 4 + 3] > 250) {
      const i = y * N + x, v = run[i] = 1 + Math.min(run[i - 1], run[i - N], run[i - N - 1]); if (v > best) { best = v; at = i; }
    }
    const s = { half: best / 2 / EM, x: (at % N - best / 2) / EM, y: ((at / N | 0) - best / 2 - up) / EM }; solids.set(c, s); return s;
  };
  const aim = (k, e) => {
    const b = $("b", k), all = [...b.children], size = parseFloat(getComputedStyle(b).fontSize), W = k.parentNode.clientWidth;
    let i = 0, near = 1e9;
    if (e.detail) all.forEach((l, n) => { const r = l.getBoundingClientRect(), d = Math.abs(e.clientX - (r.left + r.right) / 2); if (d < near) { near = d; i = n; } });
    const s = solid(k, k.dataset.word[i]), m = ruler.measureText("H"), base = .36 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 / EM;
    const ox = all[i].offsetLeft + s.x * size, oy = (base + s.y) * size, v = getComputedStyle(k), l = +v.getPropertyValue("--l"), r = +v.getPropertyValue("--r"), gut = parseFloat(getComputedStyle($(".bar")).paddingLeft);
    const left = k.previousElementSibling ? W - gut + r * size - b.offsetWidth : gut - l * size;
    for (const [n, x] of [["--ox", ox + "px"], ["--oy", oy + "px"], ["--s", (Math.max(W, vh * .9) / 2 / (s.half * size) * 1.15).toFixed(2)], ["--dx", W / 2 - left - ox + "px"], ["--dy", .36 * size - oy + "px"]]) k.style.setProperty(n, x);
  };
  /* While one opens and another closes, the pressed one is kept where the eye is. The reader's own scrolling wins. */
  let ride = 0;
  const carry = (k, to) => {
    const from = k.getBoundingClientRect().top, t0 = performance.now(), me = ++ride;
    const run = now => {
      if (me !== ride) return;
      const t = still ? 1 : clamp((now - t0) / 820), off = k.getBoundingClientRect().top - lerp(from, to, ease(t));
      if (Math.abs(off) >= 1) scrollBy(0, off);
      if (t < 1) requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  };
  ["wheel", "touchstart", "keydown"].forEach(n => addEventListener(n, () => { ride++; }, { passive: true, capture: true }));
  const set = (k, open) => {
    k.setAttribute("aria-expanded", open);
    const beside = [...k.parentNode.children].find(o => o !== k); if (beside) { beside.classList.toggle("aside", open); beside.inert = open; }
  };
  /* The letters need only the small picture. The big one comes when a hand does. */
  const sharpen = k => $$("source", k).forEach(s => { s.sizes = "(max-width: 760px) 128vw, 100vw"; });
  kinds.forEach(k => {
    k.addEventListener("click", e => {
      const open = k.getAttribute("aria-expanded") !== "true", top = k.getBoundingClientRect().top, tall = $("picture", k).offsetHeight;
      sheet.classList.add("go"); clearTimeout(settled); settled = setTimeout(() => sheet.classList.remove("go"), 1300);
      if (open) { sharpen(k); aim(k, e); kinds.forEach(o => { if (o !== k && o.getAttribute("aria-expanded") === "true") set(o, false); }); }
      set(k, open); carry(k, open ? Math.min(top, Math.max(8, innerHeight - tall - 16)) : top);
    });
    k.addEventListener("focus", () => sharpen(k)); k.addEventListener("pointerenter", () => sharpen(k));
    if (!still) k.addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; const r = k.getBoundingClientRect(); k.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3)); k.style.setProperty("--my", ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3)); });
  });
  fit(); document.fonts?.ready.then(() => { solids.clear(); fit(); });

  /* ── Begin: the first cut is made for you ───────────────────────────── */
  let demo = true;
  if (still) { inked.add("amp"); Object.assign(amp, { x: 6, y: -62, r: -3, l: 1, tx: 6, ty: -62, tr: -3, tl: 1, up: true }); amp.hole.classList.add("on"); place(amp); count(); }
  else {
    amp.el.classList.remove("in", "up"); $("#t-amp").classList.remove("in"); amp.el.removeAttribute("transform"); amp.el.setAttribute("aria-pressed", "false");
    $("#k-amp circle").setAttribute("r", 0);
    setTimeout(() => { if (demo && !amp.up) cut(amp, () => { aside(amp); }); }, 500);
  }
  document.documentElement.classList.add("ready");
  measure(); drawFold(shownFold); drawHeld(); frame();
})();
