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
  REST.gchair = `<rect x="440" y="300" width="80" height="100" rx="12" fill="${INK}"/>
      <path d="M418 404 q-6 -150 62 -178 q68 28 62 178Z" fill="#ff6fd0" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M446 400 q-4 -112 34 -134 q38 22 34 134Z" fill="#b8a4ff" stroke="${INK}" stroke-width="4"/>
      <rect x="452" y="238" width="56" height="20" rx="8" fill="#fff" stroke="${INK}" stroke-width="4"/>
      <rect x="388" y="340" width="40" height="16" rx="6" fill="${INK}"/><rect x="532" y="340" width="40" height="16" rx="6" fill="${INK}"/>`;
  REST.bench = `<rect x="296" y="318" width="368" height="22" rx="8" fill="#e7a45c" stroke="${INK}" stroke-width="5"/>
      <rect x="306" y="250" width="348" height="72" rx="14" fill="#f2c99a" stroke="${INK}" stroke-width="5"/>
      <g fill="#7fd6b4" stroke="${INK}" stroke-width="4"><rect x="324" y="262" width="92" height="52" rx="16"/><rect x="434" y="262" width="92" height="52" rx="16"/><rect x="544" y="262" width="92" height="52" rx="16"/></g>
      <rect x="312" y="340" width="18" height="72" rx="6" fill="#c9976a" stroke="${INK}" stroke-width="4"/><rect x="630" y="340" width="18" height="72" rx="6" fill="#c9976a" stroke="${INK}" stroke-width="4"/>`;
  // родная комната у каждой серии; Base живёт в родной, Pro выбирает обои/пол/вид, Elite+ может переехать в другую комнату
  const THEMES = {
    living: { wall: '#ece4ff', low: '#dcd0ff', trim: '#c7b6ff', wp: 'dots', floor: 'wood', rest: 'sofa', rug: 'pink', view: 'hills', shelf: 'books' },
    gamer: { wall: '#e8e0ff', low: '#d4c6ff', trim: '#ff8fd0', wp: 'stars', floor: 'carpet', rest: 'gchair', rug: 'lav', view: 'city', shelf: 'games', led: true },
    kitchen: { wall: '#fff6e6', low: '#d9f5e8', trim: '#7fd6b4', wp: 'tiles', floor: 'checker', rest: 'bench', rug: 'mint', view: 'garden', shelf: 'jars' },
  };
  const homeOf = (skin) => /^(mik|mika)/.test(skin || '') ? 'gamer' : /^(plm|pelmeshek)/.test(skin || '') ? 'kitchen' : 'living';
  const WP = {
    plain: '',
    dots: '<circle cx="9" cy="9" r="2.6" fill="#d8ccff"/><circle cx="27" cy="27" r="2.6" fill="#f6c9de"/>',
    stripes: '<rect x="0" width="12" height="36" fill="#fff" opacity=".45"/><rect x="18" width="3" height="36" fill="#d8ccff"/>',
    hearts: '<path d="M18 24 l-6 -5.5 a3.4 3.4 0 0 1 6 -3.6 a3.4 3.4 0 0 1 6 3.6z" fill="#f6c9de"/>',
    stars: '<path d="M10 4 l1.8 4.4 4.4 1.6 -4.4 1.6 -1.8 4.4 -1.8 -4.4 -4.4 -1.6 4.4 -1.6z" fill="#c9b8ff"/><circle cx="27" cy="26" r="1.8" fill="#ff9fd6"/>',
    tiles: '<rect x="1" y="1" width="34" height="34" rx="3" fill="#fff" opacity=".55" stroke="#e8d9bf" stroke-width="2"/>',
  };
  const FLOOR = {
    wood: (pl) => `<rect y="420" width="960" height="120" fill="url(#floor)"/><g stroke="#a27250" stroke-width="3" opacity=".6">${pl}</g>`,
    dark: (pl) => `<rect y="420" width="960" height="120" fill="#7b5a48"/><g stroke="#5b3f31" stroke-width="3" opacity=".7">${pl}</g>`,
    carpet: () => `<rect y="420" width="960" height="120" fill="#c9b8f2"/><rect y="420" width="960" height="120" fill="url(#wp-carpet)"/>`,
    checker: () => `<rect y="420" width="960" height="120" fill="#fff4e0"/><rect y="420" width="960" height="120" fill="url(#wp-check)"/>`,
  };
  const VIEW = {
    hills: `<path d="M218 214 q40 -26 80 -8 q48 20 92 -6 q24 -12 40 -4 V246 H218Z" fill="#7fd6b4" opacity=".9"/>`,
    city: `<g fill="#7a6bb8"><rect x="222" y="186" width="30" height="60"/><rect x="256" y="168" width="24" height="78"/><rect x="284" y="196" width="34" height="50"/><rect x="334" y="176" width="28" height="70"/><rect x="366" y="160" width="22" height="86"/><rect x="392" y="190" width="36" height="56"/></g>
      <g class="lit" fill="#ffe7a8"><rect x="230" y="196" width="5" height="6"/><rect x="262" y="182" width="5" height="6"/><rect x="292" y="206" width="5" height="6"/><rect x="342" y="190" width="5" height="6"/><rect x="372" y="174" width="5" height="6"/><rect x="402" y="200" width="5" height="6"/><rect x="242" y="214" width="5" height="6"/><rect x="350" y="210" width="5" height="6"/></g>`,
    sea: `<rect x="218" y="196" width="212" height="50" fill="#5fb6e8"/><path d="M218 206 q13 -6 26 0 t26 0 t26 0 t26 0 t26 0 t26 0 t26 0 t26 0" fill="none" stroke="#fff" stroke-width="3" opacity=".8"/><path d="M226 226 q13 -6 26 0 t26 0 t26 0 t26 0 t26 0 t26 0 t26 0" fill="none" stroke="#fff" stroke-width="3" opacity=".5"/>`,
    garden: `<path d="M218 222 q100 -16 212 0 V246 H218Z" fill="#7fd6b4"/><g stroke="#2a1d3d" stroke-width="3"><rect x="246" y="176" width="8" height="48" fill="#a27250"/><circle cx="250" cy="170" r="22" fill="#4c9a4a"/><rect x="390" y="186" width="8" height="38" fill="#a27250"/><circle cx="394" cy="180" r="18" fill="#6cbf5a"/></g><g fill="#ff6fa3"><circle cx="300" cy="228" r="4"/><circle cx="330" cy="232" r="4"/><circle cx="356" cy="226" r="4"/></g><g fill="#ffd36b"><circle cx="316" cy="236" r="3.5"/><circle cx="344" cy="238" r="3.5"/></g>`,
  };
  const SHELF = {
    books: () => ['#ff6fa3', '#b8a4ff', '#7fd6b4', '#ffd36b', '#8fb8ff'].map((c, i) => `<rect x="${592 + i * 17}" y="${196 - (i % 2) * 8}" width="14" height="${40 + (i % 2) * 8}" rx="3" fill="${c}" stroke="#2a1d3d" stroke-width="3"/>`).join(''),
    games: () => `<g transform="translate(588 206)"><rect width="62" height="34" rx="16" fill="#b8a4ff" stroke="#2a1d3d" stroke-width="4"/><circle cx="16" cy="17" r="5" fill="#2a1d3d"/><circle cx="44" cy="13" r="3.4" fill="#ff6fa3"/><circle cx="50" cy="21" r="3.4" fill="#7fd6b4"/></g>
      ${['#ff6fa3', '#ffd36b', '#8fb8ff'].map((c, i) => `<rect x="${656 + i * 12}" y="206" width="10" height="34" rx="2" fill="${c}" stroke="#2a1d3d" stroke-width="3"/>`).join('')}`,
    jars: () => [['#ffd36b', 0], ['#ff8f6b', 34], ['#7fd6b4', 68]].map(([c, dx]) => `<g transform="translate(${590 + dx} 196)"><rect y="6" width="28" height="40" rx="8" fill="#fff" opacity=".85" stroke="#2a1d3d" stroke-width="3"/><rect x="3" y="22" width="22" height="21" rx="5" fill="${c}"/><rect x="-2" width="32" height="10" rx="3" fill="#ff6fa3" stroke="#2a1d3d" stroke-width="3"/></g>`).join(''),
  };
  const RANK = { base: 0, pro: 1, elite: 2, exclusive: 3, epic: 4, dev: 5 };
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
    mug: `<svg viewBox="0 0 44 40"><path d="M8 10 h24 v20 q0 8 -8 8 h-8 q-8 0 -8 -8Z" fill="#fff" stroke="${INK}" stroke-width="2.5"/><path d="M32 15 q9 0 9 7 q0 7 -9 7" fill="none" stroke="${INK}" stroke-width="2.5"/><path d="M14 6 q3 -4 0 -6 M22 6 q3 -4 0 -6" fill="none" stroke="#b8a4ff" stroke-width="2"/><path d="M14 20 l4 4 4 -4" fill="none" stroke="#ff6fa3" stroke-width="2.5"/></svg>`,
    plant: `<svg viewBox="0 0 40 46"><path d="M11 44 h18 l3 -16 h-24Z" fill="#b8a4ff" stroke="${INK}" stroke-width="2.5"/><path d="M20 28 q-14 -4 -14 -16 q12 2 14 16 q2 -14 14 -16 q0 12 -14 16" fill="#7fd6b4" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 28 v-18" stroke="${INK}" stroke-width="2.5"/></svg>`,
    gamepad: `<svg viewBox="0 0 50 34"><path d="M10 6 h30 q10 0 10 14 q0 12 -8 12 q-5 0 -8 -6 h-18 q-3 6 -8 6 q-8 0 -8 -12 q0 -14 10 -14Z" fill="#ff8fd0" stroke="${INK}" stroke-width="2.5"/><path d="M14 13 v8 M10 17 h8" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><circle cx="34" cy="14" r="2.6" fill="${INK}"/><circle cx="39" cy="19" r="2.6" fill="${INK}"/></svg>`,
    books: `<svg viewBox="0 0 48 36"><rect x="4" y="24" width="40" height="9" rx="2" fill="#ff6fa3" stroke="${INK}" stroke-width="2.5"/><rect x="8" y="15" width="34" height="9" rx="2" fill="#7fd6b4" stroke="${INK}" stroke-width="2.5"/><rect x="6" y="6" width="30" height="9" rx="2" fill="#ffd36b" stroke="${INK}" stroke-width="2.5"/></svg>`,
  };
  const LIMIT = { clock: [[-300, 200], [-30, 60]], frame: [[-420, 120], [-40, 60]], shelf: [[-420, 60], [-120, 40]], lamp: [[-560, 40], [-60, 0]], rest: [[-160, 160], [-80, 10]], rug: [[-140, 140], [0, 0]] };
  // мебель на полу: чем дальше (выше), тем меньше; точка опоры — низ предмета
  const DEPTH = { rest: [480, 412], lamp: [770, 414] };
  const mvTransform = (k, x, y) => DEPTH[k] ? `translate(${x} ${y}) translate(${DEPTH[k][0]} ${DEPTH[k][1]}) scale(${(1 + y / 260).toFixed(3)}) translate(${-DEPTH[k][0]} ${-DEPTH[k][1]})` : `translate(${x} ${y})`;
  // стол: x — левый край вещи в % ширины стола, d — глубина 0 (ближний край, крупнее, перед лапками) … 1 (дальний край, мельче, за помогашкой)
  const MAXDESK = 5, BACK = 0.4;
  // геометрия стола по серии: верхний край столешницы наклонён (bottom в % слева → справа),
  // свободные места у ближнего края (клавиатура, коврик с мышкой и путь лапок заняты) и у дальнего (по бокам от помогашки)
  const GEO = {
    mik: { a: 20, b: 37, near: [[88, 90]], far: [[14, 22], [72, 90]] },
    plm: { a: 19, b: 30, near: [[0, 4]], far: [[0, 4], [17, 22], [66, 90]] },
  };
  const geoOf = (skin) => GEO[/^(mik|mika)/.test(skin || '') ? 'mik' : 'plm'];
  const fitX = (x, ranges) => { let best = x, dist = Infinity; for (const [a, b] of ranges) { const c = Math.max(a, Math.min(b, x)); if (Math.abs(c - x) < dist) { dist = Math.abs(c - x); best = c; } } return best; };
  const freshLay = (skin) => { const th = THEMES[homeOf(skin)]; return { theme: homeOf(skin), wp: th.wp, floor: th.floor, view: th.view, rest: th.rest, rug: th.rug, pet: 0, mv: {}, desk: [{ id: 'plant', x: geoOf(skin).near[0][0], d: 0 }, { id: 'mug', x: 76, d: 1 }] }; };

  // ---------- комната ----------
  function roomSVG(W) {
    const planks = Array.from({ length: 9 }, (_, i) => `<line x1="${i * 120 - 30}" y1="420" x2="${i * 120 - 90}" y2="540"/>`).join('');
    return `
<svg class="room-svg" viewBox="0 0 960 540" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <pattern id="wp" width="36" height="36" patternUnits="userSpaceOnUse"></pattern>
    <linearGradient id="sky-day" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ecbff"/><stop offset="1" stop-color="#d6f0ff"/></linearGradient>
    <linearGradient id="sky-morning" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc6dd"/><stop offset="1" stop-color="#fff0c2"/></linearGradient>
    <linearGradient id="sky-evening" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a5bd6"/><stop offset=".6" stop-color="#ff8fb0"/><stop offset="1" stop-color="#ffc98a"/></linearGradient>
    <linearGradient id="sky-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1236"/><stop offset="1" stop-color="#3a2a6e"/></linearGradient>
    <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe7a8" stop-opacity=".85"/><stop offset="1" stop-color="#ffe7a8" stop-opacity="0"/></radialGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9976a"/><stop offset="1" stop-color="#b5825a"/></linearGradient>
    <pattern id="wp-carpet" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="2" fill="#b39fe8"/><circle cx="18" cy="18" r="2" fill="#d9cbff"/></pattern>
    <pattern id="wp-check" width="60" height="60" patternUnits="userSpaceOnUse"><rect width="30" height="30" fill="#bfe8d6"/><rect x="30" y="30" width="30" height="30" fill="#bfe8d6"/></pattern>
    <linearGradient id="led" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff6fd0"/><stop offset=".5" stop-color="#8f7bff"/><stop offset="1" stop-color="#5fd0ff"/></linearGradient>
  </defs>
  <g class="layer-wall">
  <rect class="wall" width="960" height="420" fill="#ece4ff"/>
  <rect width="960" height="420" fill="url(#wp)"/>
  <rect class="wall-low" y="330" width="960" height="90" fill="#dcd0ff"/>
  <rect class="wall-trim" y="326" width="960" height="8" fill="#c7b6ff"/>
  <g class="led"><rect y="0" width="960" height="10" fill="url(#led)"/><rect y="10" width="960" height="26" fill="url(#led)" opacity=".18"/></g>
  </g>
  <g class="layer-floor" data-planks='${planks}'></g>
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
    <g class="view"></g>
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
  <g class="shelf-items"></g>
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
    const deskBack = h('div.room-desk.desk-back'), deskLayer = h('div.room-desk');
    scene.append(deskBack, petBox, deskLayer, bubble, plate);

    // ---------- обустройство: что за спиной, что на столе, где висят вещи ----------
    // у каждой помогашки своя комната: обстановка хранится отдельно и не смешивается
    const LKEY = () => 'world-layout-' + (pets[cur] ? pets[cur].id : 'x');
    const pet = () => pets[cur] || {};
    const gen = () => PomoGender.genderOf(pet().skin_id, pet().name);
    const rank = () => pet().tier == null ? 5 : (RANK[pet().tier] ?? 0);
    const fresh = () => freshLay(pet().skin_id);
    const loadLay = () => {
      try {
        const l = Object.assign(fresh(), JSON.parse(localStorage.getItem(LKEY()) || '{}'));
        l.desk = (l.desk || []).filter((d) => DESK[d.id]).slice(0, MAXDESK).map((d) => ({ id: d.id, x: d.x ?? 2, d: d.d ?? 0 }));
        if (!THEMES[l.theme]) l.theme = homeOf(pet().skin_id);
        return l;
      } catch (_) { return fresh(); }
    };
    let lay = loadLay(), editing = false;
    const planks = scene.querySelector('.layer-floor').dataset.planks;
    const geo = () => geoOf(pet().skin_id);
    const nearOf = () => geo().near;
    function deskEl(d, i) {
      const el = h('div.desk-it', { 'data-i': i, 'data-id': d.id });
      el.innerHTML = DESK[d.id] || ''; placeDesk(el, d); return el;
    }
    function placeDesk(el, d) {
      const k = 1 - 0.38 * d.d;
      const g = geo(), mid = (d.x + 5 * k) / 100;
      el.style.left = `${d.x}%`; el.style.bottom = `${g.a + (g.b - g.a) * mid + (d.d >= BACK ? d.d * 6 - 1 : d.d * 12 - 1)}%`; el.style.width = `${10 * k}%`;
      el.style.zIndex = String(Math.round((1 - d.d) * 10));
      const want = d.d >= BACK ? deskBack : deskLayer;
      if (el.parentNode !== want) want.append(el);
    }
    // ближайшее свободное место в своём ряду (ближний край / за помогашкой), чтобы вещи не налезали друг на друга
    function freeX(x, d, skip) {
      const ranges = d >= BACK ? geo().far : nearOf(), cands = [];
      for (const [a, b] of ranges) for (let v = a; v <= b + 0.01; v += 1) cands.push(v);
      const taken = lay.desk.filter((o, j) => j !== skip && (o.d >= BACK) === (d >= BACK));
      const ok = cands.filter((v) => taken.every((o) => Math.abs(o.x - v) >= 8));
      const pool = ok.length ? ok : cands;
      return pool.reduce((best, v) => Math.abs(v - x) < Math.abs(best - x) ? v : best, pool[0]);
    }
    function cozy() {
      const n = lay.desk.length * 6 + (lay.rug ? 8 : 0) + (scene.classList.contains('lamp-off') ? 0 : 10) + (lay.theme === homeOf(pet().skin_id) ? 8 : 4) + (lay.wp !== 'plain' ? 6 : 0);
      return Math.min(100, 44 + n);
    }
    function applyLayout() {
      const th = THEMES[lay.theme] || THEMES.living;
      const q = (c) => scene.querySelector(c);
      q('.wall').setAttribute('fill', th.wall); q('.wall-low').setAttribute('fill', th.low); q('.wall-trim').setAttribute('fill', th.trim);
      q('#wp').innerHTML = WP[lay.wp] ?? WP.dots;
      q('.led').style.display = th.led ? '' : 'none';
      q('.layer-floor').innerHTML = (FLOOR[lay.floor] || FLOOR.wood)(planks);
      q('.view').innerHTML = VIEW[lay.view] || VIEW.hills;
      q('.shelf-items').innerHTML = (SHELF[th.shelf] || SHELF.books)();
      q('.rest').innerHTML = REST[lay.rest] || REST.sofa;
      q('.rug').innerHTML = rugSVG(lay.rug);
      scene.dataset.theme = lay.theme;
      scene.querySelectorAll('.mv').forEach((g) => { const [x, y] = lay.mv[g.dataset.mv] || [0, 0]; g.setAttribute('transform', mvTransform(g.dataset.mv, x, y)); });
      scene.style.setProperty('--px', `${lay.pet}%`);
      deskBack.replaceChildren(); deskLayer.replaceChildren();
      lay.desk.forEach((d, i) => deskEl(d, i));
      if (applyLayout.ready) { needs.cozy = cozy(); drawNeeds(); }
    }
    const clamp = (v, [a, b]) => Math.max(a, Math.min(b, v));
    let drag = null;
    scene.addEventListener('pointerdown', (e) => {
      if (!editing) return;
      const dk = e.target.closest('.desk-it'), g = e.target.closest('.mv');
      if (!dk && !g) return;
      e.preventDefault();
      const r = (dk ? deskLayer : scene).getBoundingClientRect();
      drag = dk ? { desk: +dk.dataset.i, x0: e.clientX, y0: e.clientY, start: lay.desk[+dk.dataset.i].x, d0: lay.desk[+dk.dataset.i].d, w: r.width, hgt: r.height }
                : { mv: g.dataset.mv, x0: e.clientX, y0: e.clientY, start: lay.mv[g.dataset.mv] || [0, 0], k: 960 / r.width };
      (dk || g).classList.add('dragging'); drag.el = dk || g;
      scene.setPointerCapture(e.pointerId);
    });
    scene.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (drag.desk != null) {
        const it = lay.desk[drag.desk];
        it.x = Math.round(Math.max(0, Math.min(90, drag.start + (e.clientX - drag.x0) / drag.w * 100)) * 10) / 10;
        it.d = Math.round(Math.max(0, Math.min(1, drag.d0 - (e.clientY - drag.y0) / (drag.hgt * 0.22))) * 100) / 100;
        placeDesk(drag.el, it);
        drag.el.classList.toggle('blocked', fitX(it.x, it.d >= BACK ? geo().far : nearOf()) !== it.x);
      } else {
        const L = LIMIT[drag.mv];
        const x = clamp(drag.start[0] + (e.clientX - drag.x0) * drag.k, L[0]), y = clamp(drag.start[1] + (e.clientY - drag.y0) * drag.k, L[1]);
        lay.mv[drag.mv] = [Math.round(x), Math.round(y)]; drag.el.setAttribute('transform', mvTransform(drag.mv, Math.round(x), Math.round(y)));
      }
    });
    // вещь на столе прилипает к ближайшему свободному месту: на клавиатуру и на путь лапок не встаёт
    const endDrag = () => {
      if (!drag) return;
      if (drag.desk != null) {
        const it = lay.desk[drag.desk];
        it.d = it.d >= BACK ? (it.d > 0.8 ? 1 : 0.6) : 0;
        it.x = freeX(it.x, it.d, drag.desk);
        drag.el.classList.remove('blocked'); placeDesk(drag.el, it);
      }
      drag.el.classList.remove('dragging'); drag = null;
    };
    scene.addEventListener('pointerup', endDrag); scene.addEventListener('pointercancel', endDrag);

    const editBtn = h('button.btn.ghost.w-edit', { type: 'button', 'aria-pressed': 'false', onclick: () => setEdit(!editing) }, '🛠 ', W.edit);
    const editPanel = h('div.w-editp', { hidden: true });
    function chipRow(label, opts, cur, onPick, need = 0, lockTxt = '') {
      const locked = rank() < need;
      return h('div.e-row', { 'data-locked': locked ? '1' : null }, h('span.e-l', {}, label, locked ? h('em.e-lock', {}, '🔒 ', lockTxt) : null), h('div.e-chips', {}, opts.map(([k, text, extra]) =>
        h('button.e-chip', { type: 'button', 'aria-pressed': String(cur(k)), disabled: locked && !cur(k), onclick: () => { onPick(k); applyLayout(); fillEdit(); } }, extra || null, text))));
    }
    const setTheme = (k) => { const t = THEMES[k]; Object.assign(lay, { theme: k, wp: t.wp, floor: t.floor, view: t.view, rest: t.rest, rug: t.rug }); };
    function fillEdit() {
      editPanel.replaceChildren(
        h('p.small', {}, W.edit_hint),
        h('p.e-layers', {}, h('b', {}, W.e_layers_h), ' ', W.e_layers),
        chipRow(W.e_theme, Object.keys(THEMES).map((k) => [k, W['theme_' + k] + (k === homeOf(pet().skin_id) ? ` · ${W.home_tag}` : '')]), (k) => lay.theme === k, setTheme, 2, W.lock_elite),
        chipRow(W.e_wp, Object.keys(WP).map((k) => [k, W['wp_' + k]]), (k) => lay.wp === k, (k) => { lay.wp = k; }, 1, W.lock_pro),
        chipRow(W.e_floor, Object.keys(FLOOR).map((k) => [k, W['floor_' + k]]), (k) => lay.floor === k, (k) => { lay.floor = k; }, 1, W.lock_pro),
        chipRow(W.e_view, Object.keys(VIEW).map((k) => [k, W['view_' + k]]), (k) => lay.view === k, (k) => { lay.view = k; }, 1, W.lock_pro),
        chipRow(W.e_rest, Object.keys(REST).map((k) => [k, W['rest_' + k]]), (k) => lay.rest === k, (k) => { lay.rest = k; }),
        chipRow(W.e_desk, Object.keys(DESK).map((k) => [k, W['desk_' + k]]), (k) => lay.desk.some((d) => d.id === k), (k) => {
          const i = lay.desk.findIndex((d) => d.id === k);
          if (i >= 0) lay.desk.splice(i, 1);
          else {
            if (lay.desk.length >= MAXDESK) lay.desk.shift();
            const g = geo(), spots = [[g.near[0][0], 0], [76, 1], [g.far[0][0], 1], [g.near[g.near.length - 1][1], 0], [g.far[g.far.length - 1][1], 0.6], [70, 0.6]];
            const free = spots.find(([x, d]) => !lay.desk.some((o) => Math.abs(o.x - x) < 8 && (o.d >= BACK) === (d >= BACK))) || spots[1];
            lay.desk.push({ id: k, x: freeX(free[0], free[1], -1), d: free[1] });
          }
        }),
        chipRow(W.e_rug, Object.keys(RUGS).map((k) => [k, W['rug_' + k], h('i.sw', { style: `background:${RUGS[k][1]}` })]), (k) => lay.rug === k, (k) => { lay.rug = k; }),
        h('div.e-row', {}, h('span.e-l', {}, W.e_pet), h('input', { type: 'range', min: -14, max: 14, step: 1, value: lay.pet, 'aria-label': W.e_pet,
          oninput: (e) => { lay.pet = +e.target.value; scene.style.setProperty('--px', `${lay.pet}%`); } })),
        h('div.e-act', {}, h('button.btn.primary', { type: 'button', onclick: () => setEdit(false) }, W.e_save),
          h('button.link', { type: 'button', onclick: () => { lay = fresh(); applyLayout(); fillEdit(); } }, W.e_reset),
          h('small', {}, W.e_local)),
        h('p.small.e-pc', {}, '🖥 ', W.e_pc, ' ', W.e_own));
    }
    function setEdit(on) {
      editing = on; scene.classList.toggle('edit', on); editPanel.hidden = !on; editBtn.setAttribute('aria-pressed', String(on));
      if (on) fillEdit();
      else { try { localStorage.setItem(LKEY(), JSON.stringify(lay)); } catch (_) {} say(W.e_saved); joy(); }
    }
    applyLayout();

    // ---------- самочувствие (пока живёт только на этой странице) ----------
    const needs = { energy: 82, food: 64, fun: 58, cozy: 60 };
    const bars = h('ul.needs');
    const drawNeeds = () => bars.replaceChildren(...Object.entries(needs).map(([k, val]) =>
      h('li', {}, h('span', {}, W['n_' + k]), h('span.nb', { role: 'img', 'aria-label': `${Math.round(val)}%` }, h('i', { style: `width:${Math.round(val)}%`, 'data-k': k })))));
    const bump = (k, d) => { needs[k] = Math.max(5, Math.min(100, needs[k] + d)); drawNeeds(); };
    needs.cozy = cozy(); drawNeeds(); applyLayout.ready = true;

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
        L.mhand = mhand || 'right';
        L.only = mhand === 'left' ? 'right' : mhand === 'right' ? 'left' : null;
        const paws = mhand === 'left' ? [L.pm, L.ru, L.rd] : mhand === 'right' ? [L.lu, L.ld, L.pm] : [L.lu, L.ld, L.ru, L.rd];
        petBox.append(...[img('body'), img('swayLockL'), img('swayLockR'), L.mh, L.mo, L.eo, L.ec, L.ej, L.hearts, img('drink'), img('desk'), img('mouse'), ...paws].filter(Boolean));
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
    const petIt = () => { joy(); say(PomoGender.fill(W.pet_phr[phr++ % W.pet_phr.length], gen())); bump('fun', 8); bump('cozy', 3); };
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
    loadPet().then(() => { if (!RM) setTimeout(() => { joy(); say(PomoGender.fill(W.pet_phr[0], gen())); }, 500); });
  }

  window.PomoWorld = { render };
})();
