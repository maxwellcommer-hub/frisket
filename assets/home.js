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
  svg.addEventListener("pointerdown", e => {
    const b = byEl.get(e.target.closest(".bit")); if (!b || e.button || b.busy || grab) return;
    demo = false;
    grab = { b, id: e.pointerId, x: e.clientX, y: e.clientY, bx: b.tx, by: b.ty, far: 0, was: b.up, e };
    b.el.setPointerCapture(e.pointerId); b.el.classList.add("held");
    if (b.up) { front(b); held = b; go(b); }
    else {
      const mine = grab;
      cut(b, () => { if (grab === mine) { held = b; grab.bx = 0; grab.by = -26; follow(b, grab.e); } else if (mine.far > 24) { grab = mine; follow(b, mine.e); grab = null; b.tr = -3; } else aside(b); });
    }
  });
  svg.addEventListener("pointermove", e => {
    if (!grab || e.pointerId !== grab.id) return;
    grab.e = e; grab.far = Math.max(grab.far, Math.hypot(e.clientX - grab.x, e.clientY - grab.y));
    if (held === grab.b) follow(held, e);
  });
  const drop = e => {
    if (!grab || e.pointerId !== grab.id) return;
    const { b, far, was } = grab, lost = e.type === "pointercancel"; grab = null; b.el.classList.remove("held");
    if (held !== b) { if (lost && b.busy) b.stop = true; return; } /* let go early: the cut finishes and the piece lands there */
    held = null;
    if (was && far < 6 && !lost) return settle(b);
    if (Math.hypot(b.tx, b.ty) < 34) return was || far > 6 ? settle(b) : (aside(b), go(b));
    b.tr = clamp(b.vx * .004, -9, 9) || -3; go(b);
  };
  svg.addEventListener("pointerup", drop); svg.addEventListener("pointercancel", drop);
  svg.addEventListener("touchmove", e => { if (held) e.preventDefault(); }, { passive: false });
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
  const heldSvg = $("#held"), loupe = $("#loupe"), pen = loupe.getContext("2d"), bench = $(".bench"), sizes = $(".sizes"), fact = $(".fact");
  const FACT = {
    svg: "Paths, ready to edit.", pdf: "Vectors in RGB, or CMYK for print.",
    png: "See-through background. Straight to Photos if you like.", jpeg: "RGB, or CMYK for print.",
    heic: "Small files, straight to Photos if you like.", tiff: "See-through background, or CMYK for print.",
  };
  /* A 17 by 11 inch sheet, 2000 units across: what one point, and so one pixel at 1x, comes to. */
  const POINT = 2000 / 1224, ZOOM = 7, GREY = "#b8b8b8";
  let view = null, eye = null;
  const pick = n => $(`input[name="${n}"]:checked`).value;
  const el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
  function drawHeld() {
    const b = shown, [x, y, w, h] = b.b, W = 700, H = 640, s = Math.min(W * .72 / w, H * .74 / h), ox = (W - w * s) / 2 - x * s, oy = (H - h * s) / 2 - y * s;
    const f = pick("f"), vector = f === "svg" || f === "pdf", d = b.path.getAttribute("d");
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
    sizes.classList.toggle("off", vector); $$("input", sizes).forEach(i => { i.disabled = vector; });
    if (fact.textContent !== FACT[f]) fact.textContent = FACT[f];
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
    loupe.style.transform = `translate(${px - size / 2}px, ${py - size / 2}px)`;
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
    const per = +pick("s") / POINT, n = Math.ceil(2 * half * per) + 2, x0 = Math.floor((ux - half) * per) / per, y0 = Math.floor((uy - half) * per) / per;
    tiny.width = tiny.height = n; paint(tinyPen, per, x0, y0);
    pen.imageSmoothingEnabled = false; pen.drawImage(tiny, (x0 - ux + half) * z, (y0 - uy + half) * z, n / per * z, n / per * z);
  }
  const look = e => { const r = bench.getBoundingClientRect(); eye = { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / heldSvg.clientHeight) }; drawLoupe(); };
  bench.addEventListener("pointermove", e => { if (e.pointerType === "mouse" || loupe.hasPointerCapture(e.pointerId)) look(e); });
  bench.addEventListener("pointerdown", e => { if (e.target === loupe) loupe.setPointerCapture(e.pointerId); else look(e); });
  $$(".opts input").forEach(i => i.addEventListener("change", drawHeld));

  /* ── The opens ──────────────────────────────────────────────────────── */
  const bank = $$(".bank i"), left = $(".meter .tally"), acts = $$(".acts button"), WORDS = ["No opens left. Next one in an hour.", "One open left", "Two opens left", "Three opens left", "Four opens left", "Five opens left"];
  let opens = 5;
  const tally = () => {
    bank.forEach((i, n) => i.classList.toggle("gone", n >= opens)); left.textContent = WORDS[opens];
    acts.forEach(a => { const c = +a.dataset.spend; a.disabled = c > 0 ? opens < c : opens === 5; });
  };
  acts.forEach(a => a.addEventListener("click", () => {
    opens = clamp(opens - a.dataset.spend, 0, 5); tally();
    if (a.disabled) (acts.find(o => !o.disabled) || a).focus({ preventScroll: true });
  }));
  tally();

  /* ── Scenes that follow the scroll ──────────────────────────────────── */
  const fold = $(".fold"), table = $(".table"), duo = $(".duo"), phone = $(".phone"), pad = $(".pad"), half = { l: $(".left", duo), f: $(".front"), r: $(".right", duo) };
  const desk = $(".desk"), deskStage = $(".stick", desk), world = $(".world"), present = $(".present"), work = $(".work"), edge = $(".edge"), tag = $(".tag"), loose = $(".loose"), greys = $(".greys"), toggles = $$(".switch button");
  const end = $(".end"), off = $(".off");
  let vw = 0, vh = 0, grey = [83, 83, 83], G = {};
  const through = s => { const r = s.getBoundingClientRect(); return { p: clamp(-r.top / (r.height - vh || 1)), on: r.bottom > -vh * .5 && r.top < vh * 1.5 }; };

  const measure = () => {
    vw = document.documentElement.clientWidth; vh = $(".stick", desk).clientHeight;
    const W = table.clientWidth, H = table.clientHeight, wide = W >= 720;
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
    const slim = vw <= 760, top = slim ? vw * .19 + 56 : 36, foot = slim ? 178 : 104, room = vh - top - foot;
    G.full = Math.min(room / 1125, vw * (slim ? .86 : .46) / 716); G.wide = slim ? Math.min(vw * .94 / 1960, room * .8 / 1239) : Math.min(vw * .60 / 1922, room * .82 / 1239);
    G.cy = top + room / 2 - vh / 2; G.dx = slim ? [0, 0] : [vw * .06, vw * .075]; G.slim = slim;
  };
  const drawFold = p => {
    const open = ease(part(p, .06, .5)), line = ease(part(p, .56, .86)), s = lerp(lerp(G.near, 1, open), G.scale, line);
    duo.style.transform = `translate3d(${lerp(G.from[0], G.to[0], line) - (1 - open) * G.dw * s / 4}px, ${lerp(G.from[1], G.to[1], line)}px, 0) scale(${s})`;
    half.f.style.transform = `translateZ(.5px) rotateY(${-180 * open}deg)`; half.l.style.transform = `translateZ(.5px) rotateY(${180 - 180 * open}deg)`;
    half.f.style.visibility = open > .5 ? "hidden" : ""; half.l.style.visibility = open < .5 ? "hidden" : "";
    phone.style.transform = `translate3d(${G.phone[0] - (1 - line) * (G.W * .5 + 200)}px, ${G.phone[1]}px, 0)`;
    pad.style.transform = `translate3d(${G.pad[0] + (1 - line) * (G.W * .7 + 200)}px, ${G.pad[1]}px, 0)`;
  };
  let mode = "";
  const drawDesk = p => {
    const t = ease(part(p, .24, .68)), mix = grey.map(c => Math.round(c * t)), light = grey[0] > 120 && t > .55;
    world.style.transform = `translate3d(${lerp(...G.dx, t)}px, ${G.cy}px, 0) scale(${Math.exp(lerp(Math.log(G.full), Math.log(G.wide), t))})`;
    deskStage.style.backgroundColor = `rgb(${mix})`; deskStage.style.setProperty("--board", `rgb(${mix})`); deskStage.style.setProperty("--fg", light ? "#000" : "#fff");
    loose.style.fill = grey[0] > 200 ? "#000" : "#fff";
    edge.style.opacity = part(t, .1, .45); tag.style.opacity = part(t, .7, 1) * .8; loose.style.opacity = part(t, .15, .5);
    const a = 1 - part(p, .3, .4), b = part(p, .5, .62);
    present.style.opacity = a; present.style.transform = `translateY(${(1 - a) * -24}px)`; work.style.opacity = b; work.style.transform = `translateY(${(1 - b) * 24}px)`;
    greys.style.opacity = b; greys.style.visibility = b > .5 ? "" : "hidden";
    const m = p > .46 ? "work" : "present"; if (m !== mode) { mode = m; toggles.forEach(x => x.setAttribute("aria-pressed", x.dataset.to === m)); }
  };
  let flat = 1, queued = 0;
  const frame = () => {
    queued = 0;
    if (still) { drawFold(1); drawDesk(flat); return; }
    const f = through(fold), d = through(desk); if (f.on) drawFold(f.p); if (d.on) drawDesk(d.p);
    const r = end.getBoundingClientRect(); if (r.top < vh && r.bottom > 0) { const t = ease(clamp((vh * .62 - r.top) / (vh * .6))); off.style.transform = `translate(${t * 640}px, ${t * -640}px) rotate(${t * 5}deg)`; off.style.opacity = 1 - part(t, .75, 1); }
  };
  const queue = () => { if (!queued) queued = requestAnimationFrame(frame); };
  addEventListener("scroll", queue, { passive: true });
  new ResizeObserver(() => { measure(); drawLoupe(); queue(); }).observe(document.body);
  addEventListener("resize", () => { measure(); drawLoupe(); queue(); });

  toggles.forEach(b => b.addEventListener("click", () => {
    const to = b.dataset.to === "work" ? 1 : 0;
    if (still) { flat = to; drawDesk(flat); return; }
    scrollTo({ top: desk.offsetTop + (desk.offsetHeight - vh) * (to ? .82 : .08), behavior: "smooth" });
  }));
  $$("button", greys).forEach(b => b.addEventListener("click", () => {
    grey = b.dataset.grey.match(/\w\w/g).map(h => parseInt(h, 16));
    $$("button", greys).forEach(o => o.setAttribute("aria-pressed", o === b)); drawDesk(still ? flat : through(desk).p);
  }));

  /* The five letters take their ink as they come up the page. */
  const kinds = $(".kinds"), rows = $$(".kinds li");
  new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { kinds.classList.add("near"); o.disconnect(); } }, { rootMargin: "900px" }).observe(kinds);
  const seeing = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("seen"); seeing.unobserve(e.target); } }), { rootMargin: "0px 0px -28% 0px" });
  rows.forEach(r => seeing.observe(r));

  /* ── Begin: the first cut is made for you ───────────────────────────── */
  let demo = true;
  if (still) { inked.add("amp"); Object.assign(amp, { x: 6, y: -62, r: -3, l: 1, tx: 6, ty: -62, tr: -3, tl: 1, up: true }); amp.hole.classList.add("on"); place(amp); count(); }
  else {
    amp.el.classList.remove("in", "up"); $("#t-amp").classList.remove("in"); amp.el.removeAttribute("transform"); amp.el.setAttribute("aria-pressed", "false");
    $("#k-amp circle").setAttribute("r", 0);
    setTimeout(() => { if (demo && !amp.up) cut(amp, () => { aside(amp); }); }, 500);
  }
  document.documentElement.classList.add("ready");
  measure(); drawHeld(); frame();
})();
