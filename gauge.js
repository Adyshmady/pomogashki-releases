// Круглый датчик настроения (как датчик перегрузки в спорткаре).
// Край кружка показывает, сколько накопилось в шкале, точка показывает, куда тянет прямо сейчас.
// Материал и цвета рамки берутся из помогашки: gauge-theme.js.
// Общий файл: рисует и кружок у помогашки, и считает слова для карточки (src/gauge/).
const Gauge = (() => {
  // порядок сторон: верх Бодрость, право Драйв, низ Фокус, лево Радость; между ними смеси
  const COL = ['#6fe08a', '#ff9448', '#6fc8ff', '#ff8ad8'], MIX = ['#ffd84a', '#c9a6ff', '#a9a4ff', '#e8c6a0'];
  // те же цвета для светлого циферблата
  const COL_L = ['#3dbb63', '#f5812a', '#3f9fe6', '#ee5fbb'], MIX_L = ['#b98a00', '#8d62e0', '#6a62d6', '#b0713a'];
  const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const CUT = [[8, 30, 60, 85], [20, 40, 70, 90], [25, 50, 75, 95], [30, 55, 75, 92]]; // с какого значения начинается уровень 2..5
  const LOW_ENERGY = 30;   // как T.tiredBelow
  const CENTER = 0.22;     // ближе к центру — «Баланс»
  const FAST_KPM = 180;    // такой темп печати тянет к Драйву в полную силу
  const LOOKS = ['g', 'jelly', 'daisy'], KINDS = ['auto', ...LOOKS, 'bars'];
  const TURN_S = 1.4;      // сколько длится превращение, секунд
  const TEXT = {
    ru: {
      n: ['Бодрость', 'Драйв', 'Фокус', 'Радость'],
      why: ['Тает без перерывов. Вернёт пауза или угощение.', 'Растёт, когда ты печатаешь и кликаешь.', 'Растёт, когда работаешь ровно и не отвлекаешься.', 'Растёт от поглаживаний, угощений и драйва.'],
      lv: [['на нуле', 'просит отдыха', 'ровно', 'бодро', 'полный заряд'], ['тихо', 'разогрев', 'в деле', 'огонь', 'ярость'],
        ['рассеянно', 'вникание', 'фокус', 'глубокий фокус', 'поток'], ['покерфейс', 'улыбка', 'радостно', 'восторг', 'счастье']],
      // по часовой от правой стороны
      z: ['Драйв', 'Напор', 'Фокус', 'Озарение', 'Радость', 'Лёгкость', 'Бодрость', 'Запал'],
      zt: ['Клавиши горят!', 'Быстро и точно в цель.', 'Ровная работа, ничего не отвлекает.', 'Идеи идут сами, и это приятно.', 'Тепло на душе.',
        'Есть силы, и настроение хорошее.', 'Сил много, можно начинать.', 'Силы есть, темп высокий: между бодростью и яростью.'],
      mid: ['Баланс', 'Ничего не перетягивает, всё поровну.'], low: ['Пора отдохнуть', 'Бодрости мало: пауза 5 минут или угощение.'],
    },
    en: {
      n: ['Energy', 'Drive', 'Focus', 'Joy'],
      why: ['Fades without breaks. A pause or a treat brings it back.', 'Grows as you type and click.', 'Grows while you work steadily without distractions.', 'Grows from petting, treats and drive.'],
      lv: [['empty', 'needs a rest', 'steady', 'fresh', 'fully charged'], ['quiet', 'warming up', 'rolling', 'on fire', 'fury'],
        ['scattered', 'settling in', 'focused', 'deep focus', 'in the zone'], ['poker face', 'smiling', 'happy', 'thrilled', 'overjoyed']],
      z: ['Drive', 'Momentum', 'Focus', 'Insight', 'Joy', 'Breezy', 'Energy', 'Fired up'],
      zt: ['The keys are smoking!', 'Fast and right on target.', 'Steady work, nothing in the way.', 'Ideas flow, and it feels good.', 'Warm and fuzzy.',
        'Rested and in good spirits.', 'Plenty of energy to get going.', 'Fresh and fast: between energy and fury.'],
      mid: ['Balance', 'Nothing pulls harder than the rest.'], low: ['Time for a break', 'Energy is low: take 5 minutes or share a treat.'],
    },
  };
  const tx = (lang) => TEXT[lang === 'en' ? 'en' : 'ru'];
  const clamp = (v) => Math.max(0, Math.min(100, v || 0));

  // Шкалы из движка → четыре стороны 0..100. Фокус: 50 — концентрация началась, 100 — ещё час без отвлечений.
  function sides({ energy, drive, joy, flow, focusAt }) {
    const focus = flow < focusAt ? 50 * flow / focusAt : 50 + 50 * Math.min(1, (flow - focusAt) / 60);
    return [energy, drive, focus, joy].map(clamp);
  }
  // Куда тянет. Драйв часами стоит на 100, поэтому для точки он умножается на темп печати за последнюю минуту.
  function pull(v, kpm) {
    const p = [v[0], v[1] * (0.35 + 0.65 * Math.min(1, kpm / FAST_KPM)), v[2], v[3]].map((x) => x / 100);
    const w = p.map((x) => Math.exp(x / 0.17)), sum = w.reduce((a, b) => a + b), k = Math.min(1, Math.max(...p) * 1.2);
    return [0, 1].map((a) => w.reduce((s, q, i) => s + q / sum * DIR[i][a], 0) * k);
  }
  const sector = (p) => (Math.hypot(p[0], p[1]) < CENTER ? -1 : (Math.round(Math.atan2(p[1], p[0]) / Math.PI * 4) + 8) % 8);

  // Всё для карточки: заголовок, доли смеси, четыре строки
  function describe(v, kpm, lang) {
    const t = tx(lang), p = pull(v, kpm), s = sector(p);
    const [title, text] = v[0] < LOW_ENERGY ? t.low : s < 0 ? t.mid : [t.z[s], t.zt[s]];
    const a = Math.abs(p[0]), b = Math.abs(p[1]), share = Math.round(100 * a / (a + b || 1) / 5) * 5;
    let mix = [];
    if (s >= 0 && v[0] >= LOW_ENERGY && share >= 15 && share <= 85) {
      mix = [[p[0] > 0 ? 1 : 3, share], [p[1] > 0 ? 2 : 0, 100 - share]].sort((x, y) => y[1] - x[1])
        .map(([i, pct]) => ({ color: COL[i], text: `${t.n[i]} ${pct}%` }));
    }
    return { title, text, mix, rows: v.map((x, i) => ({ i, color: COL[i], name: t.n[i], level: t.lv[i][CUT[i].filter((c) => x >= c).length], value: Math.round(x), why: t.why[i] })) };
  }

  // ---------------- «Сама выбирает»: какой вид сейчас по душе ----------------
  // вкус по темпераменту: [G-датчик, Капля, Ромашка] и раз во сколько минут хочется перемен (спокойным почти неинтересно)
  const TASTE = {
    choleric: { likes: [3, 1, 1], every: [4, 8] }, sanguine: { likes: [1.5, 3, 1.5], every: [5, 10] },
    phlegmatic: { likes: [1, 2.5, 1.5], every: [25, 45] }, melancholic: { likes: [1, 1.5, 3], every: [12, 22] },
  };
  const tasteOf = (temperament) => TASTE[temperament] || TASTE.sanguine;
  // настроение добавляет своё: драйв и напор любят G-датчик, радость и лёгкость — каплю, фокус, озарение и усталость — ромашку
  function choose(temperament, v, kpm, now = '', rnd = Math.random) {
    const s = sector(pull(v, kpm)), mood = v[0] < LOW_ENERGY ? 2 : [0, 0, 2, 2, 1, 1, 1, 0][s];
    const w = LOOKS.map((k, i) => (k === now ? 0 : tasteOf(temperament).likes[i] + (i === mood ? 3 : 0)));
    let x = rnd() * w.reduce((a, b) => a + b);
    return LOOKS[Math.max(0, w.findIndex((q) => (x -= q) < 0))];
  }
  const nextIn = (temperament, rnd = Math.random) => { const [a, b] = tasteOf(temperament).every; return (a + (b - a) * rnd()) * 60000; };

  // ---------------- рисунок ----------------
  const Q = Math.PI / 2;
  const P = (r, a) => `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
  const arc = (r, a, b) => `M${P(r, a)}A${r} ${r} 0 0 ${b > a ? 1 : 0} ${P(r, b)}`;
  let uid = 0;
  // theme — из GaugeTheme.of(skin); два слоя: неподвижная одежда (маленькая и раскрытая) и живой датчик поверх
  function create(host, kind, theme = GaugeTheme.of()) {
    const u = `gauge${uid++}`, t = theme, C = t.light ? COL_L : COL, M = t.light ? MIX_L : MIX, line = t.light ? t.ink : '#fff';
    const wear = (cls, r0, r, extra) => `<g class="${cls}">${GaugeTheme.topper(t, r)}${extra}${GaugeTheme.ring(t, r0, r, `${u}${cls}`)}</g>`;
    let s = `<svg class="wear" viewBox="-72 -72 144 144">${wear('small', 47, 54, '')}${wear('col', 60.5, 67, `<circle r="62" fill="${t.light ? t.face : '#191423'}"/>`)}
      ${GaugeTheme.face(t, 47.5, `${u}f`)}<circle class="col" r="47" fill="none" stroke="${line}" stroke-opacity=".5" stroke-width="1.2"/></svg><svg class="live" viewBox="-72 -72 144 144"><defs>`;
    for (let i = 0; i < 8; i++) { const a = i * Q / 2; s += `<path id="${u}t${i}" d="${i > 2 && i < 6 ? arc(57, a + 0.75, a - 0.75) : arc(51, a - 0.75, a + 0.75)}"/>`; }
    s += `<clipPath id="${u}c"><path class="blob"/></clipPath></defs>`;
    for (let i = 0; i < 4; i++) {
      const d = arc(41, Q * i - 0.66, Q * i + 0.66);
      if (t.light) s += `<path d="${d}" fill="none" stroke="${t.ink}" stroke-width="9" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${GaugeTheme.mix(C[i], '#ffffff', 0.72)}" stroke-width="6.4" stroke-linecap="round"/>`;
      else s += `<path d="${d}" fill="none" stroke="${C[i]}" stroke-opacity=".24" stroke-width="7" stroke-linecap="round"/>`;
      s += `<path class="rim" d="${d}" pathLength="100" fill="none" stroke="${C[i]}" stroke-width="${t.light ? 6.4 : 7}" stroke-linecap="round"/>`;
    }
    for (let i = 0; i < 8; i++) {
      const c = i % 2 ? M[i >> 1] : C[i / 2], a = i * Q / 2;
      s += `<g class="col"><text class="nm" fill="${t.light ? GaugeTheme.mix(c, '#1c1020', 0.28) : c}" font-size="${i % 2 ? 7.4 : 8.4}" font-weight="800" text-anchor="middle"><textPath href="#${u}t${i}" startOffset="50%"></textPath></text></g>`;
      if (i % 2) s += `<circle class="mk" cx="${41 * Math.sin(a)}" cy="${-41 * Math.cos(a)}" r="2" fill="${c}"/>`;
    }
    // Середина: все три вида сразу. Виден один, при смене они перетекают друг в друга (turnTo).
    s += `<g class="turn"><g class="look"><g fill="none" stroke="${line}" stroke-opacity=".28"><circle r="12"/><circle r="24"/><path d="M-33 0H33M0-33V33"/></g>`;
    for (let i = 0; i < 6; i++) s += `<circle class="tr" r="${6 - i * 0.8}" fill="${t.light ? t.dark : '#fff'}" opacity="${0.3 - i * 0.045}"/>`;
    s += `</g><g class="melt"><g clip-path="url(#${u}c)"><rect x="-40" y="-40" width="80" height="80" fill="#fff"/>`;
    for (let i = 0; i < 4; i++) s += `<circle cx="${DIR[i][0] * 30}" cy="${DIR[i][1] * 30}" r="25" fill="${C[i]}" opacity=".85"/>`;
    s += `</g><path class="blob" fill="none" stroke="${line}" stroke-width="2.2"/></g><g class="look">`;
    for (let i = 0; i < 4; i++) s += `<g transform="rotate(${i * 90})"><path class="petal" d="M0 0C-20-10-16-34 0-34S20-10 0 0z" fill="${C[i]}" stroke="${line}" stroke-width="${t.light ? 2 : 1.5}"/></g>`;
    s += `</g><g class="dot"><circle class="head" r="7.5" fill="${t.light ? t.main : t.hi}" stroke="${t.ink}" stroke-width="${t.light ? 2.6 : 1.5}"/>
      <g class="head"><circle cx="-5.5" r="4" fill="#2a1d3d"/><circle cx="5.5" r="4" fill="#2a1d3d"/><circle cx="-4.3" cy="-1.3" r="1.3" fill="#fff"/><circle cx="6.7" cy="-1.3" r="1.3" fill="#fff"/><path d="M-3 5.5Q0 8.5 3 5.5" fill="none" stroke="#2a1d3d" stroke-width="1.6" stroke-linecap="round"/></g>
      <g class="head"><circle r="10" fill="#ffd95a" stroke="${line}" stroke-width="2"/><g fill="#e8a92c"><circle r="1.4"/><circle cx="-4" cy="-2.5" r="1.1"/><circle cx="4" cy="-2.5" r="1.1"/><circle cx="-3" cy="4" r="1.1"/><circle cx="3" cy="4" r="1.1"/></g></g></g></g>`;
    host.innerHTML = `${s}</svg>`;
    const all = (c) => [...host.querySelectorAll(c)];
    const el = { rim: all('.rim'), nm: all('.nm'), tp: all('textPath'), mk: all('.mk'), tr: all('.tr'), dot: all('.dot')[0], blob: all('.blob'), petal: all('.petal'), head: all('.head'), look: all('.look'), melt: all('.melt')[0], turn: all('.turn')[0] };
    let cur = null, dot = [0, 0], trail = [], last = 0;
    let from = kind, to = kind, step = 1; // step 0..1 — как далеко зашло превращение

    // Превратиться в другой вид: кувырок на полный оборот, край датчика при этом стоит на месте
    function turnTo(k, instant) {
      if (k === to || !LOOKS.includes(k)) return;
      from = step < 0.5 ? from : to; to = k; step = instant ? 1 : 0; api.kind = k;
      if (from === to) step = 1;
    }
    function drawLook() {
      const e = step * step * (3 - 2 * step), w = LOOKS.map((k) => (k === to ? e : 0) + (k === from ? 1 - e : 0)), [g, j, d] = w; // доли видов, в сумме 1
      const end = (x) => clamp((x - 0.8) * 500) / 100, reach = 20 + 7 * g, at = [dot[0] * reach, dot[1] * reach];
      el.turn.setAttribute('transform', step < 1 ? `rotate(${(e * 360).toFixed(1)})` : '');
      el.dot.setAttribute('transform', `translate(${at[0].toFixed(2)} ${at[1].toFixed(2)})`);
      el.head.forEach((h, i) => { h.setAttribute('transform', `scale(${w[i].toFixed(3)})`); h.style.display = w[i] < 0.02 ? 'none' : ''; });
      [g, d].forEach((x, i) => { el.look[i].style.opacity = i ? end(x) : x; el.look[i].style.display = x < 0.02 ? 'none' : ''; });
      const melt = 1 - end(Math.max(g, d)); // капля тает в точку и вытягивается в лепестки
      el.melt.style.opacity = melt; el.melt.style.display = melt < 0.02 ? 'none' : '';
      if (g > 0) el.tr.forEach((c, i) => { const p = trail[(i + 1) * 2] || dot; c.setAttribute('cx', (p[0] * reach).toFixed(2)); c.setAttribute('cy', (p[1] * reach).toFixed(2)); });
      if (d > 0) el.petal.forEach((p, i) => p.setAttribute('transform', `scale(${(0.42 + 0.58 * cur[i] / 100).toFixed(3)})`));
      if (melt < 0.02) return;
      const pts = [];
      for (let k = 0; k < 64; k++) {
        const a = k / 64 * Math.PI * 2; let r = 13, side = 0;
        for (let i = 0; i < 4; i++) { const c = Math.cos(a - Q * i); if (c > 0) r += c * c * 21 * cur[i] / 100; if (c > Math.cos(Q / 2) - 1e-6) side = i; }
        const petal = 34 * (0.42 + 0.58 * cur[side] / 100) * Math.cbrt(Math.abs(Math.cos(2 * a)));
        r = j * r + d * petal + g * 7;
        pts.push(`${(r * Math.sin(a) + g * at[0]).toFixed(2)} ${(-r * Math.cos(a) + g * at[1]).toFixed(2)}`);
      }
      el.blob.forEach((b) => b.setAttribute('d', `M${pts.join('L')}Z`));
    }

    // v — четыре стороны, kpm — нажатий за минуту; зовётся каждый кадр, сам рисует не чаще 30 раз в секунду
    function draw(v, kpm, lang, now) {
      if (now - last < 33) return;
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (!cur) { cur = v.slice(); dot = pull(v, kpm); }
      const goal = pull(v, kpm), shake = 0.045 * Math.min(1, kpm / FAST_KPM); // лёгкая дрожь на ходу
      for (let i = 0; i < 4; i++) cur[i] += (v[i] - cur[i]) * Math.min(1, dt * 4);
      for (const a of [0, 1]) dot[a] += (goal[a] + Math.sin(now / (a ? 170 : 230)) * shake - dot[a]) * Math.min(1, dt * 3.5);
      const names = tx(lang).z, zone = sector(dot);
      for (let i = 0; i < 8; i++) {
        const j = (i + 6) % 8; // подписи идут от верха, секторы — от правой стороны
        if (el.tp[i].textContent !== names[j]) el.tp[i].textContent = names[j];
        el.nm[i].setAttribute('opacity', j === zone ? 1 : i % 2 ? (t.light ? 0.7 : 0.55) : t.light ? 0.95 : 0.8);
        if (i % 2) el.mk[i >> 1].setAttribute('r', j === zone ? 4 : 2);
      }
      const low = cur[0] < LOW_ENERGY;
      for (let i = 0; i < 4; i++) {
        el.rim[i].setAttribute('stroke-dasharray', `${cur[i].toFixed(1)} 200`);
        el.rim[i].style.visibility = cur[i] < 1.5 ? 'hidden' : '';
      }
      el.rim[0].setAttribute('stroke', low ? '#ff5a5a' : C[0]); el.rim[0].classList.toggle('low', low);
      trail.unshift(dot.slice()); trail.length = Math.min(trail.length, 14);
      step = Math.min(1, step + dt / TURN_S);
      drawLook();
    }
    const api = { kind, theme, draw, turnTo };
    return api;
  }
  return { KINDS, LOOKS, sides, pull, sector, describe, choose, nextIn, create };
})();
