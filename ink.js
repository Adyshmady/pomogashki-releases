/* Каракули в двух окошках монитора на главной.
   Левое окошко: каждая клавиша пишет закорючку, они идут строками, как в тетради.
   Правое окошко: мышка рисует линию там, где её ведут, клик ставит отметку.
   Сами буквы никуда не записываются: закорючка только похожа на рукописный текст. */
'use strict';
window.makeInk = (page, sheet, clickWord) => {
  const COLS = 20, ROWS = 5;      // закорючек в строке и строк в окошке
  const DRAW_MS = 160;            // сколько пишется одна закорючка
  const TRAIL_MS = 6000;          // сколько живёт след мышки
  const MARK_MS = 2600;           // сколько живёт отметка клика
  // рукописные закорючки: x вправо, y вверх; начало и конец на строке, поэтому соседние соединяются в «слово»
  const RAW = [
    [[0, 0], [.5, .5], [.75, 1.05], [.5, 1.15], [.38, .6], [.6, .03], [1, 0]],
    [[0, 0], [.6, .3], [.5, .58], [.22, .45], [.3, .1], [.6, -.03], [1, 0]],
    [[0, 0], [.18, .55], [.22, .1], [.45, 0], [.62, .55], [.68, .06], [1, 0]],
    [[0, 0], [.1, .5], [.2, .02], [.38, .55], [.5, .02], [.7, .55], [.82, .02], [1, 0]],
    [[0, 0], [.55, .52], [.2, .35], [.45, .03], [.65, .45], [.55, -.5], [.25, -.45], [.6, -.05], [1, 0]],
    [[0, 0], [.3, .5], [.6, .5], [.65, .1], [.35, .02], [.25, .4], [.6, .55], [1, 0]],
    [[0, 0], [.45, .65], [.6, .3], [.35, .02], [.7, .05], [1, 0]],
    [[0, 0], [.35, 1], [.4, .2], [.6, .45], [.72, .05], [1, 0]],
    [[0, 0], [.25, .5], [.6, .48], [.25, .02], [.7, -.03], [1, 0]],
  ];
  // значки, которые помогашка вставляет между закорючками; середина в нуле, размер около единицы
  const ring = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n * Math.PI * 2));
  const HEART = ring(24, (a) => [0.034 * 16 * Math.sin(a) ** 3, 0.034 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]);
  const STAR = ring(10, (a) => { const r = Math.round(a / Math.PI * 5) % 2 ? 0.25 : 0.6; return [Math.sin(a) * r, Math.cos(a) * r]; });
  const BOLT = [[.12, .65], [-.35, -.08], [-.02, -.08], [-.14, -.65], [.36, .12], [.03, .12], [.12, .65]];
  const BONE = [[-.3, .14], [-.38, .34], [-.6, .3], [-.58, 0], [-.6, -.3], [-.38, -.34], [-.3, -.14], [.3, -.14], [.38, -.34], [.6, -.3], [.58, 0], [.6, .3], [.38, .34], [.3, .14], [-.3, .14]];
  // у каждого героя свои чернила и почерк: Мика пишет круглыми петельками с сердечками, Нико — угловато, с молниями и косточками
  const HEROES = {
    pelmeshek: { ink: { happy: '#4a3a66', angry: '#f0508a', tired: '#9a8fb0' }, pen: '#7a5bd0', mark: '#f0508a', shapes: RAW.map(smooth), signs: [] },
    mika: { ink: { happy: '#8257e0', angry: '#f0508a', tired: '#aa9bc9' }, pen: '#f0609c', mark: '#8257e0',
      shapes: [RAW[0], RAW[1], RAW[4], RAW[5], [[0, 0], [.7, .35], [.45, .75], [.15, .35], [.45, 0], [1, 0]], [[0, 0], [.6, .2], [.5, .45], [.35, .2], [.75, .25], [.7, .5], [.6, .2], [1, 0]]].map(smooth),
      signs: [{ path: HEART, fill: true, color: '#ff5f9e' }, { path: HEART, color: '#ff5f9e' }] },
    niko: { ink: { happy: '#1f8a63', angry: '#e8622a', tired: '#8fa69c' }, pen: '#1f8a63', mark: '#e8622a', shapes: RAW,
      signs: [{ path: BOLT, fill: true, color: '#f2a91c' }, { path: smooth(BONE), color: '#8a5a34' }, { path: STAR, color: '#2f7fd6' }] },
  };
  let hero = HEROES.pelmeshek, count = 0;

  function smooth(p) {
    const at = (i) => p[Math.max(0, Math.min(p.length - 1, i))], out = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      for (let k = 1; k <= 5; k++) {
        const t = k / 5;
        out.push([0, 1].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t)));
      }
    }
    return out;
  }

  let lines = [[]], textDemo = false, textDirty = true;
  let trail = [], marks = [], tip = null, trailDemo = false, breakNext = true, trailDirty = true;
  const size = new Map();

  const newLine = () => { lines.push([]); if (lines.length > ROWS) lines.shift(); };
  function put(g) {
    if (lines[lines.length - 1].length >= COLS) newLine();
    lines[lines.length - 1].push(g); textDirty = true;
  }
  // demo — помогашка «работает» сама; когда за клавиши берётся посетитель, листок начинается заново
  function own(demo) { if (textDemo && !demo) lines = [[]]; textDemo = demo; }
  // почерк настроения: насколько закорючка выше строки (dy) и крупнее (k)
  const HANDS = {
    bounce: (n) => ({ dy: n % 2 ? 0.16 : 0, k: 1.05 }),
    wave: (n) => ({ dy: 0.14 + Math.sin(n * 0.8) * 0.2, k: 1 }),
    neat: () => ({ dy: 0, k: 0.85 }),
    wild: () => ({ dy: (Math.random() - 0.4) * 0.35, k: 1.15 + Math.random() * 0.35 }),
    droop: (n) => ({ dy: -0.08 - (n % 5) * 0.045, k: 0.7 }),
  };
  function key(code, mood, demo, hand) {
    own(demo);
    if (code === 'Enter' || code === 'NumpadEnter') { newLine(); textDirty = true; return; }
    if (code === 'Backspace') {
      if (!lines[lines.length - 1].length && lines.length > 1) lines.pop(); else lines[lines.length - 1].pop();
      textDirty = true; return;
    }
    if (code === 'Space') { // один пробел между «словами», новая строка с пробела не начинается
      const ln = lines[lines.length - 1];
      if (ln.length && ln[ln.length - 1] && ln.length < COLS) put(null);
      return;
    }
    let h = 0; for (const c of code) h = (h * 31 + c.charCodeAt(0)) >>> 0; // одна клавиша — всегда одна и та же закорючка
    const t = performance.now(), n = count++, way = HANDS[hand] ? HANDS[hand](n) : { dy: 0, k: 1 };
    if (hero.signs.length && n % 7 === 4) { put({ sign: hero.signs[(n - 4) / 7 % hero.signs.length], t }); return; }
    put({ shape: hero.shapes[h % hero.shapes.length], dy: way.dy, tall: (hand === 'neat' ? 1 : 0.85 + (h % 7) * 0.05) * way.k, color: hero.ink[mood] || hero.ink.happy, t });
  }

  // сменился герой — чистый листок и его чернила
  function style(id) {
    hero = HEROES[id] || HEROES.pelmeshek; count = 0;
    lines = [[]]; trail = []; marks = []; breakNext = textDirty = trailDirty = true;
  }

  // курсор над самим окошком рисует прямо под собой, вдали от него страница целиком уменьшается до окошка;
  // между ними — плавный переход, чтобы линия не рвалась и не прыгала
  function spot(x, y) {
    const r = sheet.getBoundingClientRect(), far = { x: x / innerWidth, y: y / innerHeight, over: false };
    if (!r.width) return far;
    const gap = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
    const k = Math.max(0, 1 - gap / 160), near = k * k * (3 - 2 * k);
    const mix = (a, b) => Math.max(0, Math.min(1, a + (b - a) * near));
    return { x: mix(far.x, (x - r.left) / r.width), y: mix(far.y, (y - r.top) / r.height), over: gap === 0 };
  }
  function line(p, demo) {
    if (trailDemo && !demo) { trail = []; marks = []; breakNext = true; }
    trailDemo = demo;
    const last = trail[trail.length - 1];
    if (!breakNext && last && Math.hypot(p.x - last.x, p.y - last.y) < 0.008) return;
    trail.push({ x: p.x, y: p.y, t: performance.now(), start: breakNext });
    if (trail.length > 500) trail.shift();
    tip = p; breakNext = false; trailDirty = true;
  }
  const move = (x, y) => line(spot(x, y), false);
  const demoMove = (x, y) => line({ x, y, over: false }, true);
  function click(x, y, touch) {
    if (touch) breakNext = true; // палец оторвали и поставили в другое место
    const p = spot(x, y); line(p, false);
    marks.push({ x: p.x, y: p.y, t: performance.now() }); if (marks.length > 6) marks.shift();
    trailDirty = true;
  }

  function fit(cv) {
    const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(3, window.devicePixelRatio || 1), k = `${w}x${h}x${d}`;
    if (size.get(cv) !== k) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); size.set(cv, k); textDirty = trailDirty = true; }
    const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.lineCap = c.lineJoin = 'round';
    return [c, w, h];
  }

  let caretOn = null;
  function drawText(now) {
    const [c, w, h] = fit(page);
    const caret = Math.floor(now / 530) % 2 === 0;
    if (!textDirty && caret === caretOn) return;
    caretOn = caret; textDirty = false;
    c.clearRect(0, 0, w, h);
    const pad = w * 0.06, adv = (w - pad * 2) / COLS, row = h / (ROWS + 0.35), tall = row * 0.52;
    const base = (r) => row * (r + 0.82);
    c.lineWidth = 1; c.strokeStyle = '#e2d9f5'; c.beginPath();
    for (let r = 0; r < ROWS; r++) { c.moveTo(pad * 0.6, base(r) + 2); c.lineTo(w - pad * 0.6, base(r) + 2); }
    c.stroke();
    c.lineWidth = Math.max(1.2, w / 130);
    lines.forEach((ln, r) => ln.forEach((g, i) => {
      if (!g) return;
      const part = Math.min(1, (now - g.t) / DRAW_MS); if (part < 1) textDirty = true;
      if (g.sign) { // значок «выпрыгивает» на своё место
        const u = Math.min(tall * 0.95, adv * 1.15) * (part < 1 ? 0.4 + part * 0.8 : 1), x = pad + (i + 0.5) * adv, y = base(r) - tall * 0.45;
        c.strokeStyle = c.fillStyle = g.sign.color; c.beginPath();
        for (const p of g.sign.path) c.lineTo(x + p[0] * u, y - p[1] * u);
        c.closePath(); if (g.sign.fill) c.fill(); c.stroke(); return;
      }
      const n = Math.max(2, Math.ceil(g.shape.length * part));
      c.strokeStyle = g.color; c.beginPath();
      for (let k = 0; k < n; k++) c.lineTo(pad + (i + g.shape[k][0]) * adv, base(r) - (g.shape[k][1] * g.tall + g.dy) * tall);
      c.stroke();
    }));
    if (caret) {
      const r = lines.length - 1, x = pad + lines[r].length * adv + 2;
      c.strokeStyle = '#ff6fa3'; c.beginPath(); c.moveTo(x, base(r) + 1); c.lineTo(x, base(r) - tall * 1.15); c.stroke();
    }
  }

  function drawTrail(now) {
    const [c, w, h] = fit(sheet);
    if (!trailDirty && !trail.length && !marks.length) return;
    trail = trail.filter((p) => now - p.t < TRAIL_MS); marks = marks.filter((m) => now - m.t < MARK_MS);
    trailDirty = false;
    c.clearRect(0, 0, w, h);
    const fat = Math.max(1.6, w / 62);
    c.strokeStyle = hero.pen;
    const mid = (a, b) => [(a.x + b.x) / 2 * w, (a.y + b.y) / 2 * h];
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1], b = trail[i]; if (b.start) continue;
      const z = trail[i + 1] && !trail[i + 1].start ? mid(b, trail[i + 1]) : [b.x * w, b.y * h];
      c.lineWidth = fat * Math.min(1, 0.15 + 1.6 * (1 - (now - b.t) / TRAIL_MS)); // старый след тоньше
      c.beginPath(); c.moveTo(...(a.start ? [a.x * w, a.y * h] : mid(a, b))); c.quadraticCurveTo(b.x * w, b.y * h, ...z); c.stroke();
    }
    for (const m of marks) {
      const age = (now - m.t) / MARK_MS, grow = Math.min(1, age * 9), x = m.x * w, y = m.y * h, r = w * 0.05;
      c.globalAlpha = Math.min(1, (1 - age) * 3); c.strokeStyle = c.fillStyle = hero.mark; c.lineWidth = fat;
      c.beginPath();
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.2; c.moveTo(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6); c.lineTo(x + Math.cos(a) * r * (0.6 + 0.7 * grow), y + Math.sin(a) * r * (0.6 + 0.7 * grow)); }
      c.stroke();
      c.font = `700 ${Math.max(10, w * 0.085)}px "Onest", sans-serif`;
      const tw = c.measureText(clickWord).width, right = x + r * 1.7 + tw < w;
      const at = [clickWord, right ? x + r * 1.7 : x - r * 1.7 - tw, Math.max(8, Math.min(h - 8, y))];
      c.textBaseline = 'middle'; c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeText(...at); c.fillText(...at);
      c.globalAlpha = 1;
    }
    if (tip && !tip.over && trail.length) { // стрелочка: где сейчас мышка
      const s = Math.max(9, w * 0.075);
      c.save(); c.translate(tip.x * w, tip.y * h); c.scale(s / 12, s / 12);
      c.beginPath(); [[0, 0], [0, 12], [3.2, 9.2], [5.4, 14], [7.6, 13], [5.5, 8.4], [9.6, 8]].forEach((p) => c.lineTo(...p)); c.closePath();
      c.fillStyle = '#fff'; c.strokeStyle = '#2a1d3d'; c.lineWidth = 1.4; c.fill(); c.stroke(); c.restore();
    }
  }

  return { style, key, move, demoMove, click, frame: (now) => { drawText(now); drawTrail(now); } };
};
