// Одежда датчика: он сделан из того же материала, что и помогашка, и в её цветах.
// Цвета шкал (gauge.js) не меняются, у светлых материалов они только темнее, чтобы читались.
const GaugeTheme = (() => {
  const hex = (c) => { const s = c.replace('#', ''), f = s.length === 3 ? [...s].map((x) => x + x).join('') : s; return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16)); };
  const mix = (a, b, k) => { const x = hex(a), y = hex(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
  // material: чем нарисован; main — главный цвет, ink — контур, face — циферблат, light — светлый ли он, top — что на макушке
  const BY_STYLE = {
    fur: { main: '#8d7a70', dark: '#3a2d2a', hi: '#e8dccb', ink: '#2b211e', face: '#2c2320', top: 'raccoon', accent: '#d9783f' },
    vinyl: { main: '#e9eefb', dark: '#9fb0dc', hi: '#ffffff', ink: '#1b1730', face: '#171427', top: 'phones', accent: '#ff7a2e' },
    knit: { main: '#e79aa6', dark: '#c06f80', hi: '#f8c7cd', ink: '#8c4a58', face: '#fff3e4', light: true, top: 'bunny', accent: '#d9a441' },
    retro: { main: '#e9dfc9', dark: '#b9a988', hi: '#fffaf0', ink: '#4a3c30', face: '#10302f', top: 'antenna', accent: '#e8623a' },
  };

  const TOP_BY_ID = [[/^(mika|mik-)/, 'cat'], [/^(niko|nik-)/, 'puppy'], [/^(pelmeshek|plm-)/, 'dill']];

  // skin: { id, style, palette: {main, ink} (skins.js читает её из body.svg), gauge: {…} — ручные правки в skin.json }
  function of(skin) {
    const s = skin || {}, own = s.gauge || {}, base = BY_STYLE[s.style];
    if (base) { const t = { material: s.style, ...base, ...own }; return own.main && !own.dark ? { ...t, dark: mix(own.main, '#000000', 0.35), hi: mix(own.main, '#ffffff', 0.55) } : t; }
    const p = s.palette || {}, main = own.main || p.main || '#b8a4ff', ink = own.ink || p.ink || '#3b2a3f';
    const top = (TOP_BY_ID.find(([re]) => re.test(s.id || '')) || [])[1] || '';
    return { material: 'paper', main, dark: mix(main, ink, 0.28), hi: mix(main, '#ffffff', 0.6), ink, face: mix(main, '#ffffff', 0.86), light: true, top, accent: top === 'puppy' ? mix(main, ink, 0.2) : '#ffb3d1', ...own };
  }

  const at = (r, deg) => { const a = deg * Math.PI / 180; return [r * Math.sin(a), -r * Math.cos(a)]; };
  const f = (n) => n.toFixed(1);
  const rnd = (i) => { const x = Math.sin(i * 127.1) * 43758.5; return x - Math.floor(x); }; // одинаковый «случай» при каждой отрисовке

  // Макушка: ушки, укроп, антенны. Рисуется позади кружка радиуса r.
  function topper(t, r) {
    const k = r / 54, line = `stroke="${t.ink}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
    const both = (deg, svg) => [-deg, deg].map((d) => { const [x, y] = at(r - 3, d); return `<g transform="translate(${f(x)} ${f(y)}) rotate(${d}) scale(${d < 0 ? -k : k} ${k})">${svg}</g>`; }).join('');
    if (t.top === 'cat') return both(34, `<path d="M-13 4L2-19L14 4z" fill="${t.main}" ${line}/><path d="M-5 1L2-10L8 1z" fill="${t.accent}"/>`);
    if (t.top === 'puppy') return both(36, `<path d="M-13 4C-16-15 15-18 13 4z" fill="${t.ear || t.main}" ${line}/><path d="M-6 1C-7-8 7-9 6 1z" fill="${t.accent}"/>`);
    if (t.top === 'dill') return `<g transform="translate(0 ${f(-r + 2)}) scale(${k})" fill="none" stroke-linecap="round"><path d="M0 2V-16M0-8L-7-14M0-6L7-12M0-14L-4-19M0-14L5-18" stroke="${t.ink}" stroke-width="5.5"/><path d="M0 2V-16M0-8L-7-14M0-6L7-12M0-14L-4-19M0-14L5-18" stroke="#5cae58" stroke-width="2.8"/></g>`;
    if (t.top === 'raccoon') return both(38, `<circle cy="-3" r="13" fill="${t.dark}"/><circle cy="-2" r="8" fill="${t.hi}"/>${Array.from({ length: 14 }, (_, i) => { const a = -110 + i * 17, [x, y] = at(12, a), [x2, y2] = at(16, a + 6); return `<path d="M${f(x)} ${f(y - 3)}L${f(x2)} ${f(y2 - 3)}" stroke="${t.dark}" stroke-width="2.4" stroke-linecap="round"/>`; }).join('')}`);
    if (t.top === 'phones') { // дужка вплотную к рамке и чашки по бокам
      const band = (w, c, d) => `<path d="M${at(r + 1, -d).map(f).join(' ')}A${f(r + 1)} ${f(r + 1)} 0 0 1 ${at(r + 1, d).map(f).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
      return `${band(8, '#15121f', 80)}${band(3.6, t.accent, 52)}${[-1, 1].map((d) => `<rect x="${f(d * (r + 0.5) - 4.5)}" y="${f(-13 * k)}" width="9" height="${f(26 * k)}" rx="4" fill="#15121f"/><path d="M${f(d * (r + 2.6))} ${f(-7 * k)}V${f(7 * k)}" stroke="${t.accent}" stroke-width="2.4" stroke-linecap="round"/>`).join('')}`;
    }
    if (t.top === 'bunny') return both(24, `<path d="M-8 4C-12-14 0-24 8-17C15-10 10 0 7 5z" fill="${t.main}" stroke="${t.dark}" stroke-width="2"/><path d="M-2 0C-4-10 2-16 5-12C8-7 5-2 3 1z" fill="${t.hi}"/><path d="M-6-3l3 3 3-3m2-6l2 3 3-3" fill="none" stroke="${t.dark}" stroke-width="1.3"/>`);
    if (t.top === 'antenna') return both(16, `<path d="M0 3L4-14" stroke="#6b6257" stroke-width="2.6" stroke-linecap="round"/><circle cx="4.5" cy="-16" r="4" fill="${t.accent}"/>`);
    return '';
  }

  // Рамка из материала: кольцо от r0 до r
  function ring(t, r0, r, id) {
    const m = (r0 + r) / 2, w = r - r0;
    if (t.material === 'fur') {
      let s = `<circle r="${f(m)}" fill="none" stroke="${t.main}" stroke-width="${w}"/>`;
      const n = Math.round(r * 4.2);
      for (let i = 0; i < n; i++) { // ворсинки в три тона
        const a = i / n * 360, z = rnd(i), [x, y] = at(r0 + 1 + z * w * 0.7, a), [x2, y2] = at(r0 + w * 0.75 + rnd(i + 500) * w * 0.65 + 1.5, a + 5 + z * 5);
        s += `<path d="M${f(x)} ${f(y)}L${f(x2)} ${f(y2)}" stroke="${z < 0.36 ? t.dark : z < 0.72 ? t.main : t.hi}" stroke-width="1.7" stroke-linecap="round"/>`;
      }
      return s;
    }
    if (t.material === 'knit') {
      let s = `<circle r="${f(m)}" fill="none" stroke="${t.dark}" stroke-width="${w}"/>`;
      for (const [rr, off] of w > 6 ? [[r0 + w * 0.27, 0], [r0 + w * 0.75, 0.5]] : [[m, 0]]) { // петельки-галочки
        const n = Math.round(rr * 0.82);
        for (let i = 0; i < n; i++) { const a = (i + off) / n * 360, [x, y] = at(rr, a); s += `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(a + 90)})" d="M-2.4-2.200L1.2 0L-2.4 2.2" fill="none" stroke="${i % 5 ? t.main : t.hi}" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>`; }
      }
      return s;
    }
    if (t.material === 'vinyl') {
      return `<linearGradient id="${id}" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="${t.hi}"/><stop offset=".5" stop-color="${t.main}"/><stop offset=".78" stop-color="${t.dark}"/><stop offset="1" stop-color="#ffb3d6"/></linearGradient>
        <circle r="${f(m)}" fill="none" stroke="url(#${id})" stroke-width="${w}"/><circle r="${f(r0 + 0.5)}" fill="none" stroke="#ff5fae" stroke-width="1.3"/>
        <path d="M${at(m + 0.5, -62).map(f).join(' ')}A${f(m + 0.5)} ${f(m + 0.5)} 0 0 1 ${at(m + 0.5, -18).map(f).join(' ')}" fill="none" stroke="#fff" stroke-width="${f(w * 0.34)}" stroke-linecap="round"/>`;
    }
    if (t.material === 'retro') {
      let s = `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.hi}"/><stop offset=".45" stop-color="${t.main}"/><stop offset="1" stop-color="${t.dark}"/></linearGradient>
        <circle r="${f(m)}" fill="none" stroke="url(#${id})" stroke-width="${w}"/><circle r="${f(r)}" fill="none" stroke="${t.ink}" stroke-opacity=".5" stroke-width="1"/><circle r="${f(r0)}" fill="none" stroke="${t.ink}" stroke-width="1.8"/>`;
      for (const a of [45, 135, 225, 315]) { const [x, y] = at(m, a); s += `<circle cx="${f(x)}" cy="${f(y)}" r="1.7" fill="${t.dark}" stroke="${t.ink}" stroke-width=".7"/>`; }
      return s;
    }
    // бумага: плоский цвет, чернильный контур, светлый блик, как на худи
    return `<circle r="${f(m)}" fill="none" stroke="${t.ink}" stroke-width="${w + 3}"/><circle r="${f(m)}" fill="none" stroke="${t.main}" stroke-width="${w - 1.5}"/>
      <path d="M${at(m + 0.4, -64).map(f).join(' ')}A${f(m)} ${f(m)} 0 0 1 ${at(m + 0.4, -30).map(f).join(' ')}" fill="none" stroke="${t.hi}" stroke-width="${f(w * 0.3)}" stroke-linecap="round"/>`;
  }
  // Циферблат
  function face(t, r, id) {
    let s = `<circle r="${r}" fill="${t.face}"/>`;
    if (t.material === 'retro') { s += `<radialGradient id="${id}"><stop offset="0" stop-color="#2f7a6c"/><stop offset="1" stop-color="${t.face}"/></radialGradient><circle r="${r}" fill="url(#${id})"/>`; for (let y = -r + 3; y < r; y += 4) { const x = Math.sqrt(r * r - y * y); s += `<path d="M${f(-x)} ${f(y)}H${f(x)}" stroke="#000" stroke-opacity=".2" stroke-width="1.4"/>`; } }
    if (t.material === 'vinyl') s += `<ellipse cx="-12" cy="-20" rx="24" ry="12" fill="#fff" opacity=".1" transform="rotate(-30)"/>`;
    return s;
  }
  // Плашка с минутами: те же цвета, рисуется через CSS-переменные
  function chip(el, t) {
    el.dataset.mat = t.material;
    const dark = t.material === 'retro' ? t.face : t.material === 'fur' ? t.dark : t.main;
    for (const [k, v] of Object.entries({ bg: dark, line: t.material === 'paper' ? t.ink : t.material === 'fur' ? t.main : t.material === 'retro' ? t.main : t.dark, hi: t.hi, text: t.material === 'fur' ? t.hi : t.material === 'retro' ? '#8ff5c8' : t.material === 'knit' ? '#4d1f2b' : t.ink })) el.style.setProperty(`--c-${k}`, v);
  }
  return { of, topper, ring, face, chip, mix };
})();
