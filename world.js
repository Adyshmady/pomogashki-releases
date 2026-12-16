// Мир Помогашек, часть 1: комната помогашки в личном кабинете.
// Комната рисуется SVG, сама помогашка — слоями её скина (как в приложении): моргает, печатает вместе с тобой,
// радуется, когда её трогают. Окно показывает настоящее время суток, часы идут по-настоящему.
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function h(tag, attrs = {}, ...kids) {
    const [name, ...cls] = tag.split('.');
    const el = document.createElement(name || 'div');
    if (cls.length) el.className = cls.join(' ');
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else if (v !== false && v != null) el.setAttribute(k, v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
    return el;
  }
  const skinBase = (root, id) => /^(mik|plm)-s\d+-/.test(id) ? `${root}store/skins/${id}/` : `${root}skins/${id}/`;
  const phase = (d = new Date()) => { const x = d.getHours() + d.getMinutes() / 60; return x < 6.5 || x >= 21 ? 'night' : x >= 17.5 ? 'evening' : x < 9 ? 'morning' : 'day'; };


  const INK = '#2a1d3d';
  const REST = {
    sofa: `<rect x="300" y="300" width="360" height="94" rx="38" fill="#ff8fb8" stroke="${INK}" stroke-width="5"/>
      <rect x="280" y="336" width="58" height="76" rx="24" fill="#ff6fa3" stroke="${INK}" stroke-width="5"/>
      <rect x="622" y="336" width="58" height="76" rx="24" fill="#ff6fa3" stroke="${INK}" stroke-width="5"/>
      <rect x="332" y="348" width="296" height="54" rx="18" fill="#ffb3cf" stroke="${INK}" stroke-width="5"/>
      <ellipse cx="380" cy="318" rx="34" ry="22" fill="#fff4e0" stroke="${INK}" stroke-width="4"/>`,
    armchair: `<rect x="380" y="282" width="200" height="120" rx="44" fill="#8fb8ff" stroke="${INK}" stroke-width="5"/>
      <rect x="360" y="336" width="52" height="78" rx="22" fill="#6f9ef2" stroke="${INK}" stroke-width="5"/>
      <rect x="548" y="336" width="52" height="78" rx="22" fill="#6f9ef2" stroke="${INK}" stroke-width="5"/>
      <rect x="404" y="352" width="152" height="50" rx="18" fill="#b8d2ff" stroke="${INK}" stroke-width="5"/>
      <path d="M430 300 l60 30 l-60 20Z" fill="#ffd36b" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`,
    pouf: `<path d="M380 412 q-24 -96 100 -112 q124 16 100 112Z" fill="#7fd6b4" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M420 330 q60 -20 120 0" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" opacity=".5"/>
      <ellipse cx="480" cy="300" rx="40" ry="10" fill="#a9ead0" stroke="${INK}" stroke-width="4"/>`,
    hammock: `<rect x="296" y="220" width="12" height="194" rx="5" fill="${INK}"/><rect x="652" y="220" width="12" height="194" rx="5" fill="${INK}"/>
      <path d="M302 240 L340 300 M658 240 L620 300" stroke="${INK}" stroke-width="4"/>
      <path d="M330 296 q150 110 300 0 q-150 60 -300 0Z" fill="#ffd36b" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M360 312 q120 70 240 0" fill="none" stroke="#ff8f6b" stroke-width="5" stroke-dasharray="14 12"/>`,
    bed: `<rect x="290" y="250" width="40" height="164" rx="12" fill="#c9976a" stroke="${INK}" stroke-width="5"/>
      <rect x="300" y="330" width="370" height="70" rx="20" fill="#fff4e0" stroke="${INK}" stroke-width="5"/>
      <path d="M420 330 h236 q20 0 20 20 v40 q0 14 -14 14 h-242Z" fill="#b8a4ff" stroke="${INK}" stroke-width="5"/>
      <ellipse cx="372" cy="322" rx="46" ry="22" fill="#fff" stroke="${INK}" stroke-width="4"/>`,
  };
  const RUGS = { pink: ['#ffd9e7', '#ff8fb8'], mint: ['#d9f5e8', '#7fd6b4'], lav: ['#e2d8ff', '#b8a4ff'], sun: ['#fff0c4', '#ffc83d'] };
  const rugSVG = (k) => { const [a, b] = RUGS[k] || RUGS.pink; return `<ellipse cx="480" cy="494" rx="300" ry="34" fill="${a}" stroke="${INK}" stroke-width="4" opacity=".95"/>
    <ellipse cx="480" cy="494" rx="240" ry="22" fill="none" stroke="${b}" stroke-width="4" stroke-dasharray="10 10"/>`; };
  // вещи на столе (рисуются поверх стола помогашки)
  const DESK = {
    cactus: `<svg viewBox="0 0 40 50"><path d="M12 48 h16 l3 -14 h-22Z" fill="#ff8f6b" stroke="${INK}" stroke-width="2.5"/><rect x="15" y="10" width="10" height="26" rx="5" fill="#4c9a4a" stroke="${INK}" stroke-width="2.5"/><path d="M15 22 h-5 v-7" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M15 22 h-5 v-7" fill="none" stroke="#4c9a4a" stroke-width="2" stroke-linecap="round"/><circle cx="20" cy="9" r="3" fill="#ff6fa3" stroke="${INK}" stroke-width="1.5"/></svg>`,
    photo: `<svg viewBox="0 0 44 44"><rect x="4" y="4" width="36" height="32" rx="4" fill="#fff" stroke="${INK}" stroke-width="2.5"/><rect x="9" y="9" width="26" height="20" rx="2" fill="#bfe3ff"/><circle cx="17" cy="17" r="4" fill="#ffd36b"/><path d="M9 29 l9 -8 l7 6 l4 -3 l6 5Z" fill="#7fd6b4"/><path d="M16 36 l-4 7 M28 36 l4 7" stroke="${INK}" stroke-width="2.5"/></svg>`,
    donut: `<svg viewBox="0 0 48 30"><ellipse cx="24" cy="24" rx="22" ry="5" fill="#fff" stroke="${INK}" stroke-width="2.5"/><ellipse cx="24" cy="16" rx="16" ry="9" fill="#e7a45c" stroke="${INK}" stroke-width="2.5"/><path d="M10 14 q14 -10 28 0 q-4 6 -14 5 q-10 1 -14 -5Z" fill="#ff8fb8"/><ellipse cx="24" cy="14" rx="5" ry="2.4" fill="#c9976a" stroke="${INK}" stroke-width="2"/></svg>`,
    duck: `<svg viewBox="0 0 44 40"><path d="M6 26 q0 12 18 12 q16 0 16 -12 q-6 4 -14 0Z" fill="#ffd36b" stroke="${INK}" stroke-width="2.5"/><circle cx="26" cy="16" r="9" fill="#ffd36b" stroke="${INK}" stroke-width="2.5"/><path d="M34 16 l7 2 l-7 3Z" fill="#ff8f6b" stroke="${INK}" stroke-width="2"/><circle cx="28" cy="14" r="1.8" fill="${INK}"/></svg>`,
    lamp: `<svg viewBox="0 0 40 50"><path d="M8 20 l6 -16 h12 l6 16Z" fill="#b8a4ff" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 20 v20" stroke="${INK}" stroke-width="3"/><ellipse cx="20" cy="44" rx="11" ry="4" fill="${INK}"/></svg>`,
    books: `<svg viewBox="0 0 48 36"><rect x="4" y="24" width="40" height="9" rx="2" fill="#ff6fa3" stroke="${INK}" stroke-width="2.5"/><rect x="8" y="15" width="34" height="9" rx="2" fill="#7fd6b4" stroke="${INK}" stroke-width="2.5"/><rect x="6" y="6" width="30" height="9" rx="2" fill="#ffd36b" stroke="${INK}" stroke-width="2.5"/></svg>`,
  };
  const LIMIT = { clock: [[-300, 200], [-30, 60]], frame: [[-420, 120], [-40, 60]], shelf: [[-420, 60], [-120, 40]], lamp: [[-560, 40], [0, 0]], rest: [[-160, 160], [-10, 10]], rug: [[-140, 140], [0, 0]] };
  const DEFAULT = { rest: 'sofa', rug: 'pink', pet: 0, mv: {}, desk: [{ id: 'cactus', x: 12 }] };

  // ---------- комната ----------
  function roomSVG(W) {
    const planks = Array.from({ length: 9 }, (_, i) => `<line x1="${i * 120 - 30}" y1="420" x2="${i * 120 - 90}" y2="540"/>`).join('');
    const books = ['#ff6fa3', '#b8a4ff', '#7fd6b4', '#ffd36b', '#8fb8ff'].map((c, i) => `<rect x="${592 + i * 17}" y="${196 - (i % 2) * 8}" width="14" height="${40 + (i % 2) * 8}" rx="3" fill="${c}" stroke="#2a1d3d" stroke-width="3"/>`).join('');
    return `
<svg class="room-svg" viewBox="0 0 960 540" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <pattern id="wp" width="36" height="36" patternUnits="userSpaceOnUse"><circle cx="9" cy="9" r="2.6" fill="#d8ccff"/><circle cx="27" cy="27" r="2.6" fill="#f6c9de"/></pattern>
    <linearGradient id="sky-day" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ecbff"/><stop offset="1" stop-color="#d6f0ff"/></linearGradient>
    <linearGradient id="sky-morning" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc6dd"/><stop offset="1" stop-color="#fff0c2"/></linearGradient>
    <linearGradient id="sky-evening" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a5bd6"/><stop offset=".6" stop-color="#ff8fb0"/><stop offset="1" stop-color="#ffc98a"/></linearGradient>
    <linearGradient id="sky-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1236"/><stop offset="1" stop-color="#3a2a6e"/></linearGradient>
    <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe7a8" stop-opacity=".85"/><stop offset="1" stop-color="#ffe7a8" stop-opacity="0"/></radialGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9976a"/><stop offset="1" stop-color="#b5825a"/></linearGradient>
  </defs>
  <rect width="960" height="420" fill="#ece4ff"/>
  <rect width="960" height="420" fill="url(#wp)"/>
  <rect y="330" width="960" height="90" fill="#dcd0ff"/>
  <rect y="326" width="960" height="8" fill="#c7b6ff"/>
  <rect y="420" width="960" height="120" fill="url(#floor)"/>
  <g stroke="#a27250" stroke-width="3" opacity=".6">${planks}</g>
  <rect y="414" width="960" height="10" fill="#2a1d3d" opacity=".9"/>

  <!-- дверь в кладовку -->
  <g class="hot" data-hot="pantry" tabindex="0" role="button">
    <rect x="34" y="150" width="128" height="268" rx="14" fill="#f2c99a" stroke="#2a1d3d" stroke-width="5"/>
    <rect x="52" y="172" width="92" height="96" rx="8" fill="#ffe0b8" stroke="#2a1d3d" stroke-width="4"/>
    <rect x="52" y="284" width="92" height="114" rx="8" fill="#ffe0b8" stroke="#2a1d3d" stroke-width="4"/>
    <circle cx="140" cy="284" r="7" fill="#2a1d3d"/>
    <rect x="60" y="120" width="76" height="26" rx="8" fill="#fff" stroke="#2a1d3d" stroke-width="4"/>
    <text x="98" y="139" text-anchor="middle" class="sign" data-t="r_pantry"></text>
  </g>

  <!-- окно: небо по настоящему времени суток -->
  <g class="hot" data-hot="window" tabindex="0" role="button">
    <rect x="206" y="62" width="236" height="196" rx="16" fill="#2a1d3d"/>
    <rect class="sky" x="218" y="74" width="212" height="172" rx="8" fill="url(#sky-day)"/>
    <g class="sun"><circle cx="380" cy="118" r="22" fill="#ffd36b"/></g>
    <g class="moon"><circle cx="380" cy="116" r="20" fill="#fff4c9"/><circle cx="390" cy="108" r="18" fill="#2c1f55"/></g>
    <g class="stars" fill="#fff"><circle cx="250" cy="98" r="2.4"/><circle cx="296" cy="132" r="1.8"/><circle cx="330" cy="92" r="2"/><circle cx="268" cy="176" r="1.6"/><circle cx="410" cy="196" r="2"/></g>
    <g class="clouds" fill="#fff"><g class="cloud c1"><ellipse cx="270" cy="150" rx="34" ry="14"/><ellipse cx="290" cy="140" rx="20" ry="14"/></g><g class="cloud c2"><ellipse cx="360" cy="196" rx="28" ry="11"/><ellipse cx="374" cy="188" rx="16" ry="11"/></g></g>
    <path d="M218 214 q40 -26 80 -8 q48 20 92 -6 q24 -12 40 -4 V246 H218Z" fill="#7fd6b4" opacity=".9"/>
    <rect x="320" y="74" width="8" height="172" fill="#2a1d3d"/>
    <rect x="218" y="156" width="212" height="8" fill="#2a1d3d"/>
    <path d="M196 56 h46 q-6 80 -30 214 h-22Z" fill="#ff8fb8" stroke="#2a1d3d" stroke-width="4"/>
    <path d="M452 56 h-46 q6 80 30 214 h22Z" fill="#ff8fb8" stroke="#2a1d3d" stroke-width="4"/>
    <rect x="186" y="46" width="276" height="14" rx="7" fill="#2a1d3d"/>
    <rect x="198" y="258" width="252" height="14" rx="7" fill="#fff" stroke="#2a1d3d" stroke-width="4"/>
  </g>

  <!-- часы, которые идут -->
  <g class="mv" data-mv="clock"><g class="clock" transform="translate(518 104)">
    <circle r="40" fill="#fff" stroke="#2a1d3d" stroke-width="6"/>
    <g fill="#2a1d3d"><circle cy="-29" r="3"/><circle cx="29" r="3"/><circle cy="29" r="3"/><circle cx="-29" r="3"/></g>
    <line class="hh" y2="-18" stroke="#2a1d3d" stroke-width="6" stroke-linecap="round"/>
    <line class="mh" y2="-28" stroke="#ff6fa3" stroke-width="4" stroke-linecap="round"/>
    <circle r="5" fill="#2a1d3d"/>
  </g></g>

  <!-- полка с книгами и цветком -->
  <g class="mv" data-mv="shelf">
  <rect x="580" y="242" width="150" height="12" rx="5" fill="#2a1d3d"/>
  ${books}
  <g transform="translate(700 204)"><path d="M-18 38 h36 l-5 -30 h-26Z" fill="#ff8f6b" stroke="#2a1d3d" stroke-width="4"/>
    <path d="M0 8 q-26 -18 -20 -44 q18 10 20 44 q4 -34 26 -40 q2 26 -26 40" fill="#4c9a4a" stroke="#2a1d3d" stroke-width="4" stroke-linejoin="round"/></g>
  </g>

  <!-- рамка с табличкой -->
  <g class="mv" data-mv="frame"><g transform="translate(600 92)"><rect width="120" height="92" rx="10" fill="#fff" stroke="#2a1d3d" stroke-width="5"/>
    <rect x="12" y="12" width="96" height="68" rx="6" fill="#ffd9e7"/><path d="M60 64 l-22 -20 a12 12 0 0 1 22 -12 a12 12 0 0 1 22 12z" fill="#ff6fa3" stroke="#2a1d3d" stroke-width="3"/></g></g>

  <!-- торшер -->
  <g class="mv" data-mv="lamp"><g class="hot" data-hot="lamp" tabindex="0" role="button">
    <circle class="lamp-glow" cx="770" cy="210" r="150" fill="url(#glow)"/>
    <rect x="766" y="216" width="8" height="196" fill="#2a1d3d"/>
    <ellipse cx="770" cy="414" rx="34" ry="8" fill="#2a1d3d"/>
    <path class="shade" d="M730 214 l14 -70 h52 l14 70Z" fill="#ffd36b" stroke="#2a1d3d" stroke-width="5" stroke-linejoin="round"/>
  </g></g>

  <!-- шкаф-гардероб -->
  <g class="hot" data-hot="wardrobe" tabindex="0" role="button">
    <rect x="818" y="120" width="128" height="296" rx="14" fill="#b8a4ff" stroke="#2a1d3d" stroke-width="5"/>
    <line x1="882" y1="132" x2="882" y2="404" stroke="#2a1d3d" stroke-width="4"/>
    <circle cx="872" cy="270" r="6" fill="#2a1d3d"/><circle cx="892" cy="270" r="6" fill="#2a1d3d"/>
    <rect x="830" y="94" width="104" height="30" rx="8" fill="#fff" stroke="#2a1d3d" stroke-width="4"/>
    <text x="882" y="115" text-anchor="middle" class="sign" data-t="r_wardrobe"></text>
  </g>

  <!-- место отдыха за спиной: диван / кресло / пуфик / гамак / кровать -->
  <g class="mv" data-mv="rest"><g class="rest"></g></g>
  <g class="mv" data-mv="rug"><g class="rug"></g></g>
  <rect class="night-dim" width="960" height="540" fill="#1b1236"/>
</svg>`;
  }

  function render(box, opts) {
    const { root, v, T, pets, storeUrl } = opts;
    const W = T.world;
    const V = `?v=${v}`;
    let cur = Math.max(0, pets.findIndex((p) => p.id === localStorage.getItem('world-pet')));
    const scene = h('div.room', { 'data-phase': phase() });
    scene.innerHTML = roomSVG(W);
    scene.querySelectorAll('[data-t]').forEach((t) => { t.textContent = W[t.dataset.t]; });
    scene.querySelectorAll('.hot').forEach((g) => g.setAttribute('aria-label', W['r_' + g.dataset.hot] || W[g.dataset.hot] || g.dataset.hot));
    const petBox = h('div.room-pet', { role: 'button', tabindex: '0', 'aria-label': pets[cur] ? pets[cur].name : 'pet' });
    const bubble = h('div.room-bubble', { 'aria-live': 'polite' });
    const plate = h('div.room-plate');
    const deskLayer = h('div.room-desk');
    scene.append(petBox, deskLayer, bubble, plate);

    // ---------- обустройство: что за спиной, что на столе, где висят вещи ----------
    const LKEY = () => 'world-layout-' + (pets[cur] ? pets[cur].id : 'x');
    const fresh = () => JSON.parse(JSON.stringify(DEFAULT));
    const loadLay = () => { try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(LKEY()) || '{}')); } catch (_) { return fresh(); } };
    let lay = loadLay(), editing = false;
    function applyLayout() {
      scene.querySelector('.rest').innerHTML = REST[lay.rest] || REST.sofa;
      scene.querySelector('.rug').innerHTML = rugSVG(lay.rug);
      scene.querySelectorAll('.mv').forEach((g) => { const [x, y] = lay.mv[g.dataset.mv] || [0, 0]; g.setAttribute('transform', `translate(${x} ${y})`); });
      scene.style.setProperty('--px', `${lay.pet}%`);
      deskLayer.replaceChildren(...lay.desk.map((d, i) => { const el = h('div.desk-it', { 'data-i': i, 'data-id': d.id, style: `left:${d.x}%` }); el.innerHTML = DESK[d.id] || ''; return el; }));
    }
    const clamp = (v, [a, b]) => Math.max(a, Math.min(b, v));
    let drag = null;
    scene.addEventListener('pointerdown', (e) => {
      if (!editing) return;
      const dk = e.target.closest('.desk-it'), g = e.target.closest('.mv');
      if (!dk && !g) return;
      e.preventDefault();
      const r = (dk ? deskLayer : scene).getBoundingClientRect();
      drag = dk ? { desk: +dk.dataset.i, x0: e.clientX, start: lay.desk[+dk.dataset.i].x, w: r.width }
                : { mv: g.dataset.mv, x0: e.clientX, y0: e.clientY, start: lay.mv[g.dataset.mv] || [0, 0], k: 960 / r.width };
      (dk || g).classList.add('dragging'); drag.el = dk || g;
      scene.setPointerCapture(e.pointerId);
    });
    scene.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (drag.desk != null) {
        const x = Math.max(0, Math.min(90, drag.start + (e.clientX - drag.x0) / drag.w * 100));
        lay.desk[drag.desk].x = Math.round(x * 10) / 10; drag.el.style.left = `${x}%`;
      } else {
        const L = LIMIT[drag.mv];
        const x = clamp(drag.start[0] + (e.clientX - drag.x0) * drag.k, L[0]), y = clamp(drag.start[1] + (e.clientY - drag.y0) * drag.k, L[1]);
        lay.mv[drag.mv] = [Math.round(x), Math.round(y)]; drag.el.setAttribute('transform', `translate(${Math.round(x)} ${Math.round(y)})`);
      }
    });
    const endDrag = () => { if (drag) { drag.el.classList.remove('dragging'); drag = null; } };
    scene.addEventListener('pointerup', endDrag); scene.addEventListener('pointercancel', endDrag);

    const editBtn = h('button.btn.ghost.w-edit', { type: 'button', 'aria-pressed': 'false', onclick: () => setEdit(!editing) }, '🛠 ', W.edit);
    const editPanel = h('div.w-editp', { hidden: true });
    function chipRow(label, opts, cur, onPick) {
      return h('div.e-row', {}, h('span.e-l', {}, label), h('div.e-chips', {}, opts.map(([k, text, extra]) =>
        h('button.e-chip', { type: 'button', 'aria-pressed': String(cur(k)), onclick: () => { onPick(k); applyLayout(); fillEdit(); } }, extra || null, text))));
    }
    function fillEdit() {
      editPanel.replaceChildren(
        h('p.small', {}, W.edit_hint),
        chipRow(W.e_rest, Object.keys(REST).map((k) => [k, W['rest_' + k]]), (k) => lay.rest === k, (k) => { lay.rest = k; }),
        chipRow(W.e_desk, Object.keys(DESK).map((k) => [k, W['desk_' + k]]), (k) => lay.desk.some((d) => d.id === k), (k) => {
          const i = lay.desk.findIndex((d) => d.id === k);
          if (i >= 0) lay.desk.splice(i, 1);
          else { if (lay.desk.length >= 3) lay.desk.shift(); lay.desk.push({ id: k, x: [10, 80, 45][lay.desk.length % 3] }); }
        }),
        chipRow(W.e_rug, Object.keys(RUGS).map((k) => [k, W['rug_' + k], h('i.sw', { style: `background:${RUGS[k][1]}` })]), (k) => lay.rug === k, (k) => { lay.rug = k; }),
        h('div.e-row', {}, h('span.e-l', {}, W.e_pet), h('input', { type: 'range', min: -14, max: 14, step: 1, value: lay.pet, 'aria-label': W.e_pet,
          oninput: (e) => { lay.pet = +e.target.value; scene.style.setProperty('--px', `${lay.pet}%`); } })),
        h('div.e-act', {}, h('button.btn.primary', { type: 'button', onclick: () => setEdit(false) }, W.e_save),
          h('button.link', { type: 'button', onclick: () => { lay = fresh(); applyLayout(); fillEdit(); } }, W.e_reset),
          h('small', {}, W.e_local)));
    }
    function setEdit(on) {
      editing = on; scene.classList.toggle('edit', on); editPanel.hidden = !on; editBtn.setAttribute('aria-pressed', String(on));
      if (on) fillEdit();
      else { try { localStorage.setItem(LKEY(), JSON.stringify(lay)); } catch (_) {} say(W.e_saved); joy(); }
    }
    applyLayout();

    // ---------- самочувствие (пока живёт только на этой странице) ----------
    const needs = { energy: 82, food: 64, fun: 58, cozy: phase() === 'night' ? 50 : 72 };
    const bars = h('ul.needs');
    const drawNeeds = () => bars.replaceChildren(...Object.entries(needs).map(([k, val]) =>
      h('li', {}, h('span', {}, W['n_' + k]), h('span.nb', { role: 'img', 'aria-label': `${Math.round(val)}%` }, h('i', { style: `width:${Math.round(val)}%`, 'data-k': k })))));
    const bump = (k, d) => { needs[k] = Math.max(5, Math.min(100, needs[k] + d)); drawNeeds(); };
    drawNeeds();

    let L = null, tm = [];
    const say = (text, ms = 2200) => { bubble.textContent = text; bubble.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => bubble.classList.remove('on'), ms); };
    async function loadPet() {
      tm.forEach(clearInterval); tm = []; petBox.replaceChildren(); L = null;
      const p = pets[cur]; if (!p) return;
      plate.replaceChildren(h('b', {}, p.name), h('span', {}, `${W.plate_birth} ${p.birth_id}`));
      petBox.setAttribute('aria-label', p.name);
      const base = skinBase(root, p.skin_id);
      try {
        const m = await fetch(`${base}skin.json${V}`).then((r) => r.json());
        const Ls = m.layers, img = (k) => Ls[k] ? h('img', { src: `${base}${Ls[k]}${V}`, alt: '' }) : null;
        L = { eo: img('eyesOpen'), ec: img('eyesClosed'), ej: img('eyesArc') || img('eyesHearts') || img('eyesSparkle'), mh: img('mouthHappy'), mo: img('mouthOpen') || img('mouthGrin'),
          lu: img('pawLeftUp'), ld: img('pawLeftDown'), ru: img('pawRightUp'), rd: img('pawRightDown'), pm: img('pawMouse'), hearts: img('accentHearts') };
        [L.ec, L.ej, L.mo, L.ld, L.rd, L.hearts].forEach((x) => x && (x.style.opacity = 0));
        const mhand = m.mouseHand && Ls.pawMouse ? m.mouseHand : null;
        L.only = mhand === 'left' ? 'right' : mhand === 'right' ? 'left' : null;
        const paws = mhand === 'left' ? [L.pm, L.ru, L.rd] : mhand === 'right' ? [L.lu, L.ld, L.pm] : [L.lu, L.ld, L.ru, L.rd];
        petBox.append(...[img('body'), L.mh, L.mo, L.eo, L.ec, L.ej, L.hearts, img('drink'), img('desk'), img('mouse'), ...paws].filter(Boolean));
        if (!RM) tm.push(setInterval(blink, 3400));
      } catch (_) { /* скин не нашёлся — комната всё равно открывается */ }
    }
    const show = (a, b) => { if (a) a.style.opacity = 1; if (b) b.style.opacity = 0; };
    function blink() { if (!L || !L.ec || joy.on) return; show(L.ec, L.eo); setTimeout(() => !joy.on && show(L.eo, L.ec), 140); }
    function joy(ms = 1300) {
      if (!L) return; joy.on = true; clearTimeout(joy.t);
      if (L.ej) show(L.ej, L.eo); if (L.mo) show(L.mo, L.mh); if (L.hearts) L.hearts.style.opacity = 1;
      petBox.classList.remove('hop'); void petBox.offsetWidth; petBox.classList.add('hop');
      joy.t = setTimeout(() => { joy.on = false; show(L.eo, L.ej); if (L.mo) show(L.mh, L.mo); if (L.hearts) L.hearts.style.opacity = 0; }, ms);
    }
    function tap(left) {
      if (!L) return;
      if (L.only) left = L.only === 'left';
      const [u, d] = left ? [L.lu, L.ld] : [L.ru, L.rd];
      if (!u || !d) return;
      show(d, u); clearTimeout(tap['t' + left]); tap['t' + left] = setTimeout(() => show(u, d), 110);
    }
    let phr = 0;
    const petIt = () => { joy(); say(W.pet_phr[phr++ % W.pet_phr.length]); bump('fun', 8); bump('cozy', 3); };
    petBox.addEventListener('click', petIt);
    petBox.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); petIt(); } });

    // помогашка печатает вместе с тобой: левая половина клавиатуры — левая лапка
    const LEFT = new Set('qwertasdfgzxcvb12345йцукефывапячсми`ё'.split(''));
    const onKey = (e) => {
      if (!document.body.contains(scene)) return window.removeEventListener('keydown', onKey);
      if (e.target.closest && e.target.closest('input, textarea, select')) return;
      tap(LEFT.has((e.key || '').toLowerCase())); bump('energy', -0.4);
    };
    window.addEventListener('keydown', onKey);

    // горячие точки комнаты
    const room = scene.querySelector('svg');
    const act = (k) => {
      if (k === 'lamp') { scene.classList.toggle('lamp-off'); const on = !scene.classList.contains('lamp-off'); say(on ? W.lamp_on : W.lamp_off); bump('cozy', on ? 12 : -12); if (on) joy(800); }
      else if (k === 'window') { say(W.window_p); bump('fun', 4); }
      else if (k === 'pantry') say(W.pantry_soon, 3200);
      else if (k === 'wardrobe') say(W.wardrobe_soon, 3200);
    };
    room.addEventListener('click', (e) => { if (editing) return; const g = e.target.closest('.hot'); if (g) act(g.dataset.hot); });
    room.addEventListener('keydown', (e) => { const g = e.target.closest('.hot'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(g.dataset.hot); } });

    // часы и небо
    const tick = () => {
      if (!document.body.contains(scene)) return clearInterval(clk);
      const d = new Date(), hh = scene.querySelector('.hh'), mm = scene.querySelector('.mh');
      hh.setAttribute('transform', `rotate(${(d.getHours() % 12) * 30 + d.getMinutes() / 2})`);
      mm.setAttribute('transform', `rotate(${d.getMinutes() * 6})`);
      const ph = phase(d); scene.dataset.phase = ph; scene.querySelector('.sky').setAttribute('fill', `url(#sky-${ph})`);
    };
    const clk = setInterval(tick, 20000); tick();
    if (phase() !== 'night') scene.classList.add('lamp-off');

    // ---------- боковая панель ----------
    const picker = pets.length > 1 ? h('div.w-pick', {}, h('h3', {}, W.pick), h('div.w-pets', {}, pets.map((p, i) =>
      h('button.w-pet', { type: 'button', 'aria-pressed': String(i === cur), onclick: (e) => {
        cur = i; localStorage.setItem('world-pet', p.id);
        e.currentTarget.parentNode.querySelectorAll('.w-pet').forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
        lay = loadLay(); applyLayout(); if (editing) fillEdit(); loadPet().then(() => joy());
      } }, h('b', {}, p.name))))) : null;
    const ROOMS = ['room', 'pantry', 'wardrobe', 'workshop', 'garden', 'neighbors'];
    const map = h('div.w-map', {}, h('h3', {}, W.rooms), h('ul', {}, ROOMS.map((r, i) => h('li', { 'data-open': i === 0 ? '1' : null },
      h('span.ri', { 'aria-hidden': 'true' }, ['⌂', '🥕', '👕', '🔧', '🌷', '👋'][i]),
      h('span', {}, h('b', {}, W['r_' + r]), h('small', {}, W['r_' + r + '_p'])),
      h('em', {}, i === 0 ? W.here : W.soon)))));

    box.append(...[
      h('div.w-head', {}, h('h1', {}, W.title, ' ', h('small.beta', {}, W.beta)), h('p.lead-s', {}, W.lead)),
      opts.guest ? h('div.panel.hl.w-guest', {}, h('p', {}, W.guest), h('a.btn.primary', { href: storeUrl }, W.to_store)) : null,
      h('div.w-wrap', {}, h('div.w-stage', {}, h('div.w-tools', {}, editBtn), scene, editPanel, h('p.small.w-hint', {}, W.type_hint)),
        h('aside.w-side', {}, picker, h('div.w-needs', {}, h('h3', {}, W.needs), bars), map))].filter(Boolean));
    loadPet().then(() => { if (!RM) setTimeout(() => { joy(); say(W.pet_phr[0]); }, 500); });
  }

  window.PomoWorld = { render };
})();
