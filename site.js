/* Живая помогашка на сайте: повторяет клавиатуру и мышку посетителя. */
'use strict';
(() => {
  const ROOT = (window.SITE && window.SITE.root) || './';
  const V = `?v=${(window.SITE && window.SITE.v) || ''}`; // сбрасываем кэш картинок при каждом обновлении сайта
  const LEFT = new Set('Escape Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Tab KeyQ KeyW KeyE KeyR KeyT CapsLock KeyA KeyS KeyD KeyF KeyG ShiftLeft KeyZ KeyX KeyC KeyV KeyB ControlLeft AltLeft MetaLeft'.split(' '));
  const GROUPS = {
    drink: ['drink'],
    head: ['body', 'eyesOpen', 'eyesClosed', 'mouthHappy', 'mouthSleep'],
    desk: ['desk'],
    mouse: ['mouse', 'pawMouse'],
    paws: ['pawLeftUp', 'pawLeftDown', 'pawRightUp', 'pawRightDown'],
  };
  const PREVIEW = ['drink', 'body', 'eyesOpen', 'mouthHappy', 'desk', 'mouse', 'pawLeftUp', 'pawRightUp'];
  const cache = {};
  const loadSkin = (id) => cache[id] || (cache[id] = fetch(`${ROOT}skins/${id}/skin.json${V}`).then((r) => r.json()));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- живая помогашка в мониторе ----------
  const pet = document.getElementById('pet');
  const L = {};
  let man = null;
  const S = { left: 'up', right: 'up', lastMouse: 0, lastLeft: 0, lastRight: 0, lastInput: Date.now(), mx: 0.5, my: 0.5, cx: 0.5, cy: 0.5, bob: 0, blinkUntil: 0, nextBlink: Date.now() + 2000, demo: true };

  async function seat(id) {
    const mine = man = await loadSkin(id);
    for (const k in L) L[k] = null;
    pet.innerHTML = '';
    for (const [g, keys] of Object.entries(GROUPS)) {
      const el = document.createElement('div'); el.className = 'g'; el.dataset.g = g; pet.appendChild(el);
      for (const k of keys) {
        L[k] = null;
        if (!man.layers[k]) continue;
        const img = new Image(); img.alt = ''; img.src = `${ROOT}skins/${id}/${man.layers[k]}${V}`; el.appendChild(img); L[k] = img;
      }
    }
    fx = document.createElement('div'); fx.className = 'fx'; pet.appendChild(fx);
    ink.style(id);
    faces = [];
    (window.requestIdleCallback || setTimeout)(() => { if (mine === man) loadFaces(id); });
    document.querySelectorAll('.seat').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.skin === id)));
    try { localStorage.setItem('pet', id); } catch { /* приватный режим */ }
  }
  let fx = null;
  // рисунки эмоций догружаются, когда страница уже открылась; пока их нет, лицо обычное
  let faces = [];
  const layer = (k) => (man.layers[k] ? k : (window.STAGE_ALT[k] && man.layers[window.STAGE_ALT[k]] ? window.STAGE_ALT[k] : null));
  function loadFaces(id) {
    const head = pet.querySelector('[data-g="head"]');
    const want = window.STAGES.flatMap((s) => [...s.faces.flat(), ...(s.acc || []), ...(s.burst || [])]).map(layer);
    // лица под украшениями
    for (const k of [...new Set(want)].filter(Boolean).sort((a, b) => a.startsWith('accent') - b.startsWith('accent'))) {
      if (L[k]) continue;
      const img = new Image(); img.alt = ''; img.className = 'hidden' + (k.startsWith('accent') ? ' acc' : '');
      img.onload = () => { if (img.isConnected) L[k] = img; }; img.src = `${ROOT}skins/${id}/${man.layers[k]}${V}`; head.appendChild(img);
    }
    faces = [...new Set([...want.filter(Boolean), 'eyesOpen', 'eyesClosed', 'mouthHappy', 'mouthSleep'])];
  }
  const show = (k, on) => { if (L[k]) L[k].classList.toggle('hidden', !on); };
  const press = (side) => {
    S[side] = 'down'; S.bob = 1;
    if (side === 'left') S.lastLeft = Date.now(); else S.lastRight = Date.now();
    clearTimeout(S[side + 'T']); S[side + 'T'] = setTimeout(() => { S[side] = 'up'; }, 90);
  };

  // каракули в окошках: клавиши пишут строками, мышка рисует как ведут
  const ink = window.makeInk(document.getElementById('ink-text'), document.getElementById('ink-mouse'), (window.SITE && window.SITE.click) || '');
  const DEMO_KEYS = [...'ASDFGHJKLERTUIO'].map((c) => 'Key' + c);
  let inkSeen = true;
  new IntersectionObserver(([e]) => { inkSeen = e.isIntersecting; }).observe(document.querySelector('.screen'));

  addEventListener('keydown', (e) => {
    // пробел не листает страницу вниз, а уводит к выбору персонажа
    if (e.code === 'Space' && !e.target.closest('input, textarea, button, a, summary')) {
      e.preventDefault();
      if (!e.repeat && document.getElementById('who').getBoundingClientRect().top > 80) {
        document.getElementById('who').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      }
    }
    if (e.repeat) return;
    S.demo = false; S.lastInput = Date.now();
    if (e.code !== 'Space') countCombo();
    // буквы, цифры и знаки пишут закорючку; Shift, стрелки и сочетания с Ctrl — нет
    if ((e.key.length === 1 && !e.ctrlKey && !e.metaKey) || ['Enter', 'NumpadEnter', 'Backspace'].includes(e.code)) { const m = moodNow(Date.now()); ink.key(e.code, m.ink || 'happy', false, m.hand); }
    if (e.code === 'Space') { press('left'); press('right'); } else press(LEFT.has(e.code) ? 'left' : 'right');
  });
  addEventListener('pointermove', (e) => {
    S.demo = false; S.lastInput = S.lastMouse = Date.now();
    S.mx = e.clientX / innerWidth; S.my = e.clientY / innerHeight;
    ink.move(e.clientX, e.clientY);
  }, { passive: true });
  addEventListener('pointerdown', (e) => {
    S.demo = false; S.lastInput = S.lastMouse = Date.now();
    ink.click(e.clientX, e.clientY, e.pointerType !== 'mouse');
  });

  // если посетитель ничего не делает — помогашка сама «работает»
  setInterval(() => {
    if (reduced) return;
    if (Date.now() - S.lastInput > 5000) S.demo = true;
    if (!S.demo) return;
    if (Math.random() < 0.75) {
      press(Math.random() < 0.5 ? 'left' : 'right');
      ink.key(Math.random() < 0.17 ? 'Space' : DEMO_KEYS[Math.floor(Math.random() * DEMO_KEYS.length)], 'happy', true, moodNow(Date.now()).hand);
    }
  }, 170);

  // ---------- эмоции по ходу печати: список в stages.js, усталость только с 1000 ----------
  const STAGES = window.STAGES;
  const WORDS = (window.SITE && window.SITE.stages) || {};
  const GOAL = 1000;
  const bubble = document.getElementById('bubble');
  const comboEl = document.getElementById('combo');
  const glow = document.getElementById('glow');
  const bar = document.querySelector('.run i');
  const best = document.querySelector('.test-note b');
  let bubbleT = null, comboHideT = null, record = 0;
  try { record = +localStorage.getItem('combo-best') || 0; } catch { /* приватный режим */ }
  best.textContent = record;
  const chips = STAGES.map((s) => {
    const li = document.createElement('li'), n = document.createElement('span');
    n.textContent = Math.min(s.from, GOAL); li.append(n, (WORDS[s.id] || [''])[0]);
    if (s.id !== 'win') document.getElementById('stages').append(li); // победа — короткий праздник на пути к усталости
    return li;
  });
  const say = (t, ms = 2600) => { bubble.textContent = t; bubble.classList.add('show'); clearTimeout(bubbleT); bubbleT = setTimeout(() => bubble.classList.remove('show'), ms); };
  const pop = (txt, x, y, cls = '') => {
    if (!fx) return;
    const p = document.createElement('i'); p.className = 'pop ' + cls; p.textContent = txt;
    p.style.left = `${x + (Math.random() - 0.5) * 22}%`; p.style.top = `${y + (Math.random() - 0.5) * 10}%`;
    fx.appendChild(p); setTimeout(() => p.remove(), 1000);
  };
  const screen = document.querySelector('.screen');
  const hit = (n, big) => {
    const h = document.createElement('div'); h.className = 'hit' + (big ? ' big' : '');
    h.innerHTML = `HIT <b>${n}</b>`; screen.appendChild(h); setTimeout(() => h.remove(), 1100);
  };
  const grace = (c) => (c >= 100 ? 2000 : 1000); // на длинной дистанции можно перевести дух
  const stageAt = (c) => STAGES.reduce((r, s, i) => (c >= s.from ? i : r), -1);
  function countCombo() {
    const now = Date.now();
    S.combo = now - (S.lastKeyAt || 0) < grace(S.combo || 0) ? (S.combo || 0) + 1 : 1;
    S.lastKeyAt = now;
    const c = S.combo, i = stageAt(c), st = STAGES[i];
    comboEl.hidden = false; comboEl.querySelector('b').textContent = c;
    comboEl.classList.toggle('hot', c >= STAGES[1].from);
    clearTimeout(comboHideT); comboHideT = setTimeout(() => { comboEl.hidden = true; }, 2500);
    bar.style.transform = `scaleX(${Math.min(1, c / GOAL)})`;
    chips.forEach((li, k) => { li.classList.toggle('lit', k <= i); li.classList.toggle('now', k === i); });
    if (c > record) { record = c; best.textContent = c; try { localStorage.setItem('combo-best', c); } catch { /* приватный режим */ } }
    // рубежи как в файтингах: до сотни каждые 10, дальше каждые 50; сотни большие
    if (c <= GOAL && (c < 100 ? c % 10 === 0 : c % 50 === 0)) hit(c, c % 100 === 0);
    if (!st) return;
    if (c === st.from) { S.stageAt = now; say((WORDS[st.id] || ['', ''])[1], st.id === 'tired' ? 4000 : 2600); }
    if (st.id === 'tired') S.tiredUntil = Math.max(S.tiredUntil || 0, now + (c === st.from ? 6000 : 3000));
    // искры, сердечки и дым — над клавиатурой этой помогашки
    if (!st.pops || Math.random() > 0.35) return;
    const [kx, ky] = (man && man.anchors && man.anchors.keyboard) || [126, 186];
    const [cw, ch] = (man && man.canvas) || [320, 240];
    const p = st.pops[Math.floor(Math.random() * st.pops.length)];
    pop(p, (kx / cw) * 100, (ky / ch) * 100 - 4, /[!♪]/.test(p) ? '' : 'smoke');
  }
  const TIRED = STAGES[STAGES.length - 1];
  const REST = { id: '', faces: [['eyesOpen', 'mouthHappy']], move: '', ink: 'happy' };
  const SLEEP = { id: 'sleep', faces: [['eyesClosed', 'mouthSleep']], move: 'sleep' };
  // пока за клавиатурой никого, помогашка показывает, что умеет: понемногу каждой светлой эмоции
  const DEMO = ['', 'joy', 'focus', '', 'delight', 'love', '', 'dance', 'proud'].map((id) => STAGES.find((s) => s.id === id) || REST);
  function moodNow(now) {
    if (now < (S.tiredUntil || 0)) return TIRED;
    if (S.demo) return reduced ? REST : DEMO[Math.floor(now / 4500) % DEMO.length];
    if (now - S.lastInput > 20000) return SLEEP;
    return (now - (S.lastKeyAt || 0) < grace(S.combo || 0) && STAGES[stageAt(S.combo || 0)]) || REST;
  }
  // куда уходит голова: x, y в точках рисунка и наклон в градусах
  const MOVES = {
    nod: (t) => [0, Math.sin(t / 260) * 1.2, 0],
    bounce: (t) => [0, -Math.abs(Math.sin(t / 190)) * 4, Math.sin(t / 380) * 1.2],
    still: (t) => [0, 1.5 + Math.sin(t / 1300) * 0.5, 0],
    buzz: (t) => [Math.sin(t / 34) * 0.8, -1 + Math.sin(t / 47) * 0.6, 0],
    tall: (t) => [0, -2.5 + Math.sin(t / 900) * 0.8, Math.sin(t / 1100) * 1.5],
    sway: (t) => [Math.sin(t / 620) * 3, Math.cos(t / 310) * 1, Math.sin(t / 620) * 2.5],
    dance: (t) => [Math.sin(t / 270) * 5, -Math.abs(Math.cos(t / 270)) * 3, Math.sin(t / 270) * 4],
    shake: () => [(Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 1.6, 0],
    droop: (t) => [0, 3.5 + Math.sin(t / 900) * 1.2, Math.sin(t / 1500) * 1.5],
    sleep: () => [0, 3, 0],
  };

  // ---------- демо-тур: помогашка переезжает по экрану, потом камера наезжает на неё ----------
  const mon = document.querySelector('.monitor');
  const TOUR = [['center', 5000], ['br', 3200], ['tr', 3200], ['br', 1800], ['zoom', 5200], ['br', 2000]];
  let step = -1, paused = 0;
  const place = (spot) => { mon.dataset.spot = spot === 'zoom' ? 'br' : spot; mon.classList.toggle('zoom', spot === 'zoom'); };
  const next = () => {
    if (Date.now() - paused < 4000) { step = -1; place('center'); setTimeout(next, 1000); return; }
    step = (step + 1) % TOUR.length;
    place(TOUR[step][0]); setTimeout(next, TOUR[step][1]);
  };
  // когда посетитель сам пробует (жмёт клавиши или водит мышкой над монитором) — тур ждёт посередине
  const pause = () => { paused = Date.now(); if (step !== -1) { step = -1; place('center'); } };
  addEventListener('keydown', pause); mon.addEventListener('pointermove', pause, { passive: true });
  if (!reduced) next();

  function frame() {
    if (inkSeen) ink.frame(performance.now());
    if (man && inkSeen) {
      const now = Date.now();
      if (S.demo && !reduced) { S.mx = 0.5 + Math.sin(now / 1300) * 0.25; S.my = 0.5 + Math.cos(now / 1700) * 0.2; ink.demoMove(0.5 + Math.sin(now / 900) * 0.3 + Math.sin(now / 370) * 0.08, 0.5 + Math.cos(now / 610) * 0.28); }
      S.cx += (S.mx - S.cx) * 0.3; S.cy += (S.my - S.cy) * 0.3;
      const [W, H] = man.canvas || [320, 240];
      const area = man.mouseArea || { w: 40, h: 10 };
      const g = (n) => pet.querySelector(`[data-g="${n}"]`);
      g('mouse').style.transform = `translate(${((S.cx - 0.5) * area.w / W) * 100}%, ${((S.cy - 0.5) * area.h / H) * 100}%)`;
      S.bob *= 0.78;
      const md = moodNow(now);
      if (md !== S.md) {
        S.md = md; S.mdAt = now;
        pet.classList.toggle('angry', md.id === 'fury'); pet.classList.toggle('tired', md.id === 'tired');
        if (md.glow) glow.style.color = md.glow;
        glow.classList.toggle('on', !!md.glow);
      }
      const go = MOVES[md.move], [mx, my, rot] = go && !reduced ? go(now) : [0, 0, 0], hx = mx, hy = my + S.bob * 2.5;
      // новое движение подхватывается плавно, без рывка
      S.hx = md.move === 'shake' || md.move === 'buzz' ? hx : (S.hx || 0) + (hx - (S.hx || 0)) * 0.35;
      S.hy = (S.hy || 0) + (hy - (S.hy || 0)) * 0.45; S.rot = (S.rot || 0) + (rot - (S.rot || 0)) * 0.2;
      g('head').style.transform = `translate(${(S.hx / W) * 100}%, ${(S.hy / H) * 100}%) rotate(${S.rot.toFixed(2)}deg)`;
      if (now > S.nextBlink) { S.blinkUntil = now + 120; S.nextBlink = now + 2500 + Math.random() * 3500; }
      // лицо: пары меняются каждые 2,4 с; нет рисунка или он ещё грузится — обычное
      const pair = md.faces[Math.floor((now - S.mdAt) / 2400) % md.faces.length].map(layer);
      const eyes = now < S.blinkUntil ? 'eyesClosed' : L[pair[0]] ? pair[0] : 'eyesOpen', mouth = L[pair[1]] ? pair[1] : 'mouthHappy';
      const extra = [...(md.acc || []), ...(now - S.mdAt < 2600 ? md.burst || [] : [])];
      for (const k of faces.length ? faces : ['eyesOpen', 'eyesClosed', 'mouthHappy', 'mouthSleep']) show(k, k === eyes || k === mouth || extra.includes(k));
      const look = man.eyeLook || 3;
      if (L.eyesOpen) L.eyesOpen.style.transform = `translate(${((S.cx - 0.5) * 2 * look / W) * 100}%, ${((S.cy - 0.5) * 1.2 * look / H) * 100}%)`;
      const mh = man.mouseHand === 'left' ? 'left' : 'right';
      const lastKey = mh === 'left' ? S.lastLeft : S.lastRight;
      const onMouse = S[mh] !== 'down' && (S.demo || now - S.lastMouse < 1500) && now - lastKey > 300;
      for (const side of ['left', 'right']) {
        const c = side === 'left' ? 'Left' : 'Right';
        show(`paw${c}Down`, S[side] === 'down');
        show(`paw${c}Up`, S[side] !== 'down' && !(side === mh && onMouse));
      }
      show('pawMouse', onMouse);
    }
    requestAnimationFrame(frame);
  }

  // ---------- карточки персонажей ----------
  document.querySelectorAll('.char').forEach(async (card) => {
    const id = card.dataset.skin; const m = await loadSkin(id); const box = card.querySelector('.mini');
    for (const k of PREVIEW) if (m.layers[k]) { const img = new Image(); img.alt = ''; img.src = `${ROOT}skins/${id}/${m.layers[k]}${V}`; box.appendChild(img); }
  });
  // «Посадить на экран»: едем к монитору и показываем кнопку «назад к выбору»
  const back = document.querySelector('.back');
  const who = document.getElementById('who');
  let seated = false, whoVisible = false;
  const syncBack = () => { back.hidden = !seated || whoVisible; };
  new IntersectionObserver(([e]) => { whoVisible = e.isIntersecting; syncBack(); }, { threshold: 0.25 }).observe(who);
  document.querySelectorAll('.seat').forEach((b) => b.addEventListener('click', () => {
    seat(b.dataset.skin);
    seated = true; whoVisible = false; syncBack();
    document.querySelector('.monitor').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
  }));
  back.addEventListener('click', (e) => {
    e.preventDefault();
    who.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  });

  // ---------- кнопка «Скачать»: сразу на свежий Setup.exe ----------
  fetch('https://api.github.com/repos/Adyshmady/pomogashki-releases/releases/latest')
    .then((r) => (r.ok ? r.json() : null))
    .then((rel) => {
      if (!rel) return;
      const exe = (rel.assets || []).find((a) => /Setup.*\.exe$/i.test(a.name));
      if (exe) document.querySelectorAll('a.dl').forEach((a) => { a.href = exe.browser_download_url; });
      document.querySelectorAll('.ver').forEach((s) => { s.textContent = `(${rel.tag_name})`; });
    })
    .catch(() => { /* останется ссылка на страницу релизов */ });

  let start = 'mika';
  try { start = localStorage.getItem('pet') || 'mika'; } catch { /* ничего */ }
  seat(start).then(() => requestAnimationFrame(frame));
})();

// блоки и карточки каруселей за краем экрана замирают, чтобы прокрутка шла ровно
(() => {
  const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('away', !e.isIntersecting)), { rootMargin: '120px' });
  document.querySelectorAll('main > section, .series-card, .pt-card').forEach((el) => io.observe(el));
})();

// «Войти» → «Мой аккаунт», если в этом браузере уже есть вход
(() => {
  const a = document.querySelector('.top .acc');
  try { if (a && localStorage.getItem('sb-fymylwjwwxvjqliqufkl-auth-token')) { a.href = a.dataset.acc; a.textContent = a.dataset.accLabel; } } catch (_) {}
})();

// карусель серий: вкладки, стрелки, свайп, автопереключение до первого касания
(() => {
  const view = document.querySelector('.series-view'); if (!view) return;
  const track = view.querySelector('.series-track'), cards = track.children, tabs = document.querySelectorAll('.stab');
  let i = 0, auto = true;
  const go = (n) => {
    i = (n + cards.length) % cards.length;
    track.style.transform = `translateX(${-100 * i}%)`;
    tabs.forEach((t, k) => t.setAttribute('aria-selected', String(k === i)));
    [...cards].forEach((c, k) => c.inert = k !== i);
  };
  const user = (n) => { auto = false; go(n); };
  tabs.forEach((t) => t.addEventListener('click', () => user(+t.dataset.i)));
  document.querySelector('.series-nav .prev').addEventListener('click', () => user(i - 1));
  document.querySelector('.series-nav .next').addEventListener('click', () => user(i + 1));
  let x0 = null;
  view.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  view.addEventListener('pointerup', (e) => { if (x0 != null && Math.abs(e.clientX - x0) > 40) user(i + (e.clientX < x0 ? 1 : -1)); x0 = null; });
  let hover = false;
  view.addEventListener('mouseenter', () => { hover = true; });
  view.addEventListener('mouseleave', () => { hover = false; });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(() => { if (auto && !hover && !document.hidden) go(i + 1); }, 7000);
  go(0);
})();

// сцена серии: показывает помогашек по очереди, они печатают и моргают
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ROOT = (window.SITE && window.SITE.root) || './', V = `?v=${(window.SITE && window.SITE.v) || ''}`;
  const cache = {};
  const json = (u) => cache[u] || (cache[u] = fetch(u).then((r) => r.json()));
  document.querySelectorAll('.series-card').forEach((card) => {
    const stage = card.querySelector('.stage'); if (!stage) return;
    const pet = stage.querySelector('.s-pet'), front = stage.querySelector('.s-front'), paws = stage.querySelector('.s-paws');
    const plate = stage.querySelector('.stage-plate'), lock = stage.querySelector('.lock');
    const picks = [...card.querySelectorAll('.pick')];
    let i = 0, eyes = null, pawEls = null, busy = false, hover = false, visible = false;
    const img = (src) => { const el = new Image(); el.alt = ''; el.src = src; return el; };
    async function fill(f) {
      pet.replaceChildren(); front.replaceChildren(); paws.replaceChildren(); eyes = pawEls = null;
      stage.classList.toggle('epic', !!f.dataset.epic);
      if (f.dataset.epic) { pet.append(img(`${ROOT}series/${f.dataset.epic}${V}`)); }
      else {
        const base = `${ROOT}series/${f.dataset.skin}/`; const m = await json(`${base}skin.json${V}`); const L = m.layers;
        const u = (k) => `${base}${L[k]}${V}`;
        pet.append(img(u('body')), img(u('mouthHappy')));
        eyes = [img(u('eyesOpen')), img(u('eyesClosed'))]; eyes[1].style.opacity = 0; pet.append(...eyes);
        front.append(...['drink', 'desk', 'mouse'].filter((k) => L[k]).map((k) => img(u(k))));
        pawEls = { lu: img(u('pawLeftUp')), ld: img(u('pawLeftDown')), ru: img(u('pawRightUp')), rd: img(u('pawRightDown')) };
        pawEls.ld.style.opacity = pawEls.rd.style.opacity = 0;
        // у кого мышка в руке (Мика — левой), та рука держит мышку, печатает другая
        const mh = m.mouseHand && L.pawMouse ? m.mouseHand : null;
        pawEls.only = mh === 'left' ? 'right' : mh === 'right' ? 'left' : null;
        if (mh === 'left') paws.append(img(u('pawMouse')), pawEls.ru, pawEls.rd);
        else if (mh === 'right') paws.append(pawEls.lu, pawEls.ld, img(u('pawMouse')));
        else paws.append(pawEls.lu, pawEls.ld, pawEls.ru, pawEls.rd);
      }
      plate.querySelector('b').textContent = f.dataset.name;
      plate.querySelector('span').textContent = f.dataset.tier;
      lock.hidden = !f.classList.contains('locked');
      picks.forEach((p) => p.classList.toggle('on', p === f));
    }
    async function show(k) {
      if (busy) return; busy = true; i = (k + picks.length) % picks.length;
      stage.classList.remove('up'); stage.classList.add('duck');
      await new Promise((r) => setTimeout(r, RM ? 0 : 430));
      await fill(picks[i]);
      requestAnimationFrame(() => { stage.classList.add('up'); stage.classList.remove('duck'); busy = false; });
    }
    picks.forEach((p, k) => {
      p.addEventListener('click', () => { hover = true; show(k); });
      p.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(k); } });
    });
    stage.addEventListener('click', () => show(i + 1));
    card.addEventListener('mouseenter', () => { hover = true; });
    card.addEventListener('mouseleave', () => { hover = false; });
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.3 }).observe(stage);
    fill(picks[0]);
    if (RM) return;
    // печатает: лапки по очереди стучат по клавиатуре
    setInterval(() => {
      if (!pawEls || !visible) return;
      const left = pawEls.only ? pawEls.only === 'left' : Math.random() < 0.5, down = Math.random() < 0.6;
      const [u, d] = left ? [pawEls.lu, pawEls.ld] : [pawEls.ru, pawEls.rd];
      u.style.opacity = down ? 0 : 1; d.style.opacity = down ? 1 : 0;
    }, 170);
    // моргает
    (function blink() {
      setTimeout(() => { if (eyes) { eyes[1].style.opacity = 1; eyes[0].style.opacity = 0; setTimeout(() => { if (eyes) { eyes[0].style.opacity = 1; eyes[1].style.opacity = 0; } }, 140); } blink(); }, 2200 + Math.random() * 2600);
    })();
    // по очереди выглядывают все
    setInterval(() => { if (visible && !hover && !card.inert && !document.hidden) show(i + 1); }, 3400);
  });
})();

// мини-герои на вкладках серий
(() => {
  const nav = document.querySelector('.series-nav'); if (!nav) return;
  const ROOT = (window.SITE && window.SITE.root) || './', V = `?v=${(window.SITE && window.SITE.v) || ''}`;
  nav.querySelectorAll('.stab[data-hero]').forEach(async (tab) => {
    const id = tab.dataset.hero, base = `${ROOT}skins/${id}/`;
    const m = await fetch(`${base}skin.json${V}`).then((r) => r.json());
    const peek = document.createElement('span'); peek.className = 'peek'; peek.setAttribute('aria-hidden', 'true');
    const head = document.createElement('span'); head.className = 'head';
    const open = [], shut = [];
    for (const k of ['body', 'mouthHappy', 'eyesOpen', 'eyesClosed']) {
      const img = new Image(); img.alt = ''; img.src = `${base}${m.layers[k]}${V}`; head.append(img);
      if (k === 'eyesClosed') { img.style.opacity = 0; shut.push(img); } if (k === 'eyesOpen') open.push(img);
    }
    peek.append(head);
    const bubble = document.createElement('span'); bubble.className = 'pick-bubble'; bubble.textContent = nav.dataset.pick; bubble.setAttribute('aria-hidden', 'true');
    tab.append(peek, Object.assign(document.createElement('span'), { className: 'peek-paw l' }), Object.assign(document.createElement('span'), { className: 'peek-paw r' }), bubble);
    // моргает; выбранный щурится от радости
    setInterval(() => {
      const sel = tab.getAttribute('aria-selected') === 'true';
      if (sel) { open[0].style.opacity = 0; shut[0].style.opacity = 1; return; }
      open[0].style.opacity = 1; shut[0].style.opacity = 0;
      if (Math.random() < 0.25) { open[0].style.opacity = 0; shut[0].style.opacity = 1; setTimeout(() => { open[0].style.opacity = 1; shut[0].style.opacity = 0; }, 140); }
    }, 600);
  });
  // «Выбери меня!» у того, кого сейчас не показывают
  setInterval(() => {
    const t = nav.querySelector('.stab[aria-selected="false"] .pick-bubble'); if (!t) return;
    t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 1800);
  }, 4200);
})();

// ---------- живые карточки: Мика печатает с разными лицами, клавиши отзываются ----------
(() => {
  const ROOT = (window.SITE && window.SITE.root) || './', V = `?v=${(window.SITE && window.SITE.v) || ''}`;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cards = document.querySelectorAll('.type-card');
  if (!cards.length) return;
  const NS = 'http://www.w3.org/2000/svg';
  // клавиши как в desk.svg Мики: 3 ряда по 14 + пробел, стол повёрнут на -7°, ряды развёрнуты к Мике
  const keyGrid = () => {
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 320 240');
    const g0 = document.createElementNS(NS, 'g'); g0.setAttribute('transform', 'rotate(-7 160 190)'); svg.append(g0);
    // клавиатура лицом к помогашке: пробел у неё, вверху (как в desk.svg)
    const g = document.createElementNS(NS, 'g'); g.setAttribute('transform', 'rotate(180 222 198)'); g0.append(g);
    const keys = [];
    [[148, 184], [150, 191], [152, 198]].forEach(([x0, y]) => { for (let i = 0; i < 14; i++) keys.push([x0 + i * 10, y, 8]); });
    keys.push([180, 205, 52]);
    return { svg, els: keys.map(([x, y, w]) => { const r = document.createElementNS(NS, 'rect');
      Object.entries({ x, y, width: w, height: 5, rx: 1.5, class: 'kf' }).forEach(([k, v]) => r.setAttribute(k, v)); g.append(r); return r; }) };
  };
  fetch(`${ROOT}skins/mika/skin.json${V}`).then((r) => r.json()).then((m) => {
    const L = m.layers, src = (k) => `${ROOT}skins/mika/${L[k]}${V}`;
    const im = (k, cls) => { const i = new Image(); i.alt = ''; i.src = src(k); if (cls) i.className = cls; return i; };
    cards.forEach((card) => {
      const box = card.querySelector('.type-stage');
      const [eyes, mouth] = card.dataset.face.split(',');
      const speed = Number(card.dataset.speed) || 200;
      const acc = card.dataset.accent;
      const kg = keyGrid();
      const paws = { lu: im('pawLeftUp'), ld: im('pawLeftDown'), ru: im('pawRightUp'), rd: im('pawRightDown') };
      paws.ld.style.opacity = paws.rd.style.opacity = 0;
      const blink = im('eyesClosed'); blink.style.opacity = 0;
      const eyeImg = im(eyes);
      box.append(im('drink'), im('body'), eyeImg, blink, im(mouth));
      if (acc && L[acc]) box.append(im(acc, 'acc'));
      const desk = document.createElement('div'); desk.className = 'type-desk';
      desk.append(im('desk'), im('mouse'), kg.svg);
      box.append(desk, paws.lu, paws.ld, paws.ru, paws.rd);
      let visible = false, side = 0, t0 = 0;
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.2 }).observe(box);
      const tap = () => {
        side = speed < 150 ? side ^ 1 : (Math.random() < 0.5 ? 0 : 1);
        const [up, down] = side ? [paws.ru, paws.rd] : [paws.lu, paws.ld];
        up.style.opacity = 0; down.style.opacity = 1;
        setTimeout(() => { up.style.opacity = 1; down.style.opacity = 0; }, speed * 0.55);
        // нажатые клавиши: левая лапа — левая половина клавиатуры, правая — правая
        const row = Math.floor(Math.random() * 3), col = side ? 7 + Math.floor(Math.random() * 7) : Math.floor(Math.random() * 7);
        const k = Math.random() < 0.08 ? kg.els[42] : kg.els[row * 14 + col];
        k.classList.add('on'); setTimeout(() => k.classList.remove('on'), Math.max(120, speed));
        desk.classList.remove('bump'); void desk.offsetWidth; desk.classList.add('bump');
      };
      const loop = (now) => {
        if (visible && !RM && now - t0 > speed * (0.7 + Math.random() * 0.6)) {
          t0 = now; tap();
          if (Math.random() < 0.015) { blink.style.opacity = 1; eyeImg.style.opacity = 0; setTimeout(() => { blink.style.opacity = 0; eyeImg.style.opacity = 1; }, 140); }
        }
        requestAnimationFrame(loop);
      };
      if (RM) paws.ld.style.opacity = 1, paws.lu.style.opacity = 0;
      requestAnimationFrame(loop);
    });
  });
})();

// Питомцы готовы: вкладки как у серий, большой живой питомец; у Слизнюши окрасы и эмоции
(function () {
  const sec = document.getElementById('pets'); if (!sec) return;
  const track = sec.querySelector('.pt-track'), cards = [...track.children], tabs = [...sec.querySelectorAll('.pt-tab')];
  let i = 0, settled = 0;
  // рисуем только то, что видно: пока карусель едет — карточки по пути, потом одну открытую
  const near = (a, b) => cards.forEach((c, k) => c.classList.toggle('far', k < Math.min(a, b) || k > Math.max(a, b)));
  const go = (n) => {
    const from = settled ? null : i; i = (n + cards.length) % cards.length;
    if (from === null) cards.forEach((c) => c.classList.remove('far')); else near(from, i); // щёлкают быстрее, чем едет
    clearTimeout(settled); settled = setTimeout(() => { settled = 0; near(i, i); }, 700);
    track.style.transform = `translateX(calc(${-100 * i}% - ${i * 40}px))`;
    need(i); need((i + 1) % cards.length); need((i + cards.length - 1) % cards.length);
    tabs.forEach((t, k) => t.setAttribute('aria-selected', k === i ? 'true' : 'false'));
    tabs[i].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  };
  tabs.forEach((t, k) => t.addEventListener('click', () => go(k)));
  // питомцы над вкладками играют друг с другом: кидают мячик, обнимаются, здороваются
  const row = sec.querySelector('.pt-tabs'), SAY = (row.dataset.say || '').split('|');
  const peeks = tabs.map((t) => t.querySelector('.pt-peek'));
  const at = (el, dy = 0) => { const r = el.getBoundingClientRect(), b = row.getBoundingClientRect(); return { x: r.left - b.left + row.scrollLeft + r.width / 2, y: r.top - b.top + dy }; };
  const say = (el, text, heart) => { const p = at(el, 4), s = document.createElement('span'); s.className = 'pt-say' + (heart ? ' h' : ''); s.textContent = text; s.style.left = p.x + 'px'; s.style.top = p.y + 'px'; row.append(s); setTimeout(() => s.remove(), 1800); };
  const pulse = (el, c, ms) => { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); setTimeout(() => el.classList.remove(c), ms); };
  const visible = (el) => { const r = el.getBoundingClientRect(), b = row.getBoundingClientRect(); return r.left >= b.left - 4 && r.right <= b.right + 4 && r.bottom > 0 && r.top < innerHeight; };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function play() {
    const cand = []; for (let k = 0; k + 1 < peeks.length; k++) if (visible(peeks[k]) && visible(peeks[k + 1])) cand.push(k);
    if (!cand.length || document.hidden) return;
    let a = cand[Math.floor(Math.random() * cand.length)], b = a + 1; if (Math.random() < .5) [a, b] = [b, a];
    const A = peeks[a], B = peeks[b], dir = b > a ? 'r' : 'l', kind = Math.random();
    if (kind < .5) { // мячик по дуге
      pulse(A, 'jump', 1200); say(A, SAY[1] || '!');
      const p0 = at(A, 18), p1 = at(B, 18), ball = document.createElement('span'); ball.className = 'pt-ball'; row.append(ball);
      ball.animate([{ left: p0.x + 'px', top: p0.y + 'px' }, { left: (p0.x + p1.x) / 2 + 'px', top: (Math.min(p0.y, p1.y) - 70) + 'px' }, { left: p1.x + 'px', top: p1.y + 'px' }],
        { duration: 900, easing: 'ease-in-out' }).onfinish = () => { ball.remove(); pulse(B, 'catch', 520); say(B, SAY[2] || '!'); };
    } else if (kind < .8) { // обнимашки: тянутся друг к другу, сердечко
      A.classList.add('lean-' + dir); B.classList.add('lean-' + (dir === 'r' ? 'l' : 'r'));
      setTimeout(() => { const p0 = at(A), p1 = at(B); const h = document.createElement('span'); h.className = 'pt-say h'; h.textContent = '\u2665'; h.style.left = (p0.x + p1.x) / 2 + 'px'; h.style.top = p0.y + 10 + 'px'; row.append(h); setTimeout(() => h.remove(), 1800); }, 300);
      setTimeout(() => { A.classList.remove('lean-' + dir); B.classList.remove('lean-l', 'lean-r'); }, 1500);
    } else { pulse(A, 'jump', 1200); say(A, SAY[3] || 'hi'); setTimeout(() => { pulse(B, 'jump', 1200); say(B, SAY[3] || 'hi'); }, 700); }
  }
  if (!still) setInterval(play, 2600);
  if (!still) setInterval(() => { // моргает кто-нибудь один
    const seen = document.hidden ? [] : peeks.filter(visible), p = seen[Math.floor(Math.random() * seen.length)];
    if (p) pulse(p, 'wink', 260);
  }, 700);
  tabs.forEach((t, k) => t.addEventListener('mouseenter', () => { if (k !== i) say(peeks[k], SAY[0] || ''); }));
  sec.querySelector('.pt-nav .prev').addEventListener('click', () => go(i - 1));
  sec.querySelector('.pt-nav .next').addEventListener('click', () => go(i + 1));
  // окрас бумажной Слизнюши (как в программе: узор по телу, объём и контур сохраняются)
  const coatSvg = (html, coat, uid, COATS) => {
    const box = document.createElement('div'); box.innerHTML = html; const svg = box.firstElementChild;
    const c = coat !== 'pink' && COATS && COATS[coat];
    const body = svg && svg.querySelector('path[fill="url(#j)"]');
    // у каждой картинки свои id, иначе одинаковые градиенты на странице спорят
    svg.querySelectorAll('[id="j"]').forEach((e) => e.id = 'j' + uid); svg.querySelectorAll('[fill="url(#j)"]').forEach((e) => e.setAttribute('fill', `url(#j${uid})`));
    if (!c || !body) return svg.outerHTML;
    const d = body.getAttribute('d'), defs = svg.querySelector('defs');
    defs.insertAdjacentHTML('beforeend', c.defs.replace(/cb-g/g, 'cb-g' + uid) + `<clipPath id="cbc${uid}"><path d="${d}"/></clipPath>`
      + `<radialGradient id="cbs${uid}" cx="38%" cy="28%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#2b1630" stop-opacity=".28"/></radialGradient>`);
    body.setAttribute('fill', c.base.replace('cb-g', 'cb-g' + uid));
    const sw = body.getAttribute('stroke-width'); // у Тостика окрас на мякише без обводки
    body.insertAdjacentHTML('afterend', `<g clip-path="url(#cbc${uid})">${c.over}<path d="${d}" fill="url(#cbs${uid})"/></g>` + (sw ? `<path d="${d}" fill="none" stroke="#2b1630" stroke-width="${sw}" stroke-linejoin="round"/>` : ''));
    svg.querySelectorAll('[fill="#f27cba"], [fill="#ff9fd0"], .pe-foot').forEach((e) => e.setAttribute('fill', c.foot));
    svg.querySelectorAll('.pe-dots').forEach((e) => e.remove());
    return svg.outerHTML;
  };
  // у всех десяти одна и та же карточка: окрасы и 13 действий; картинки питомца грузятся, когда открыли его вкладку или соседнюю
  const started = new Set();
  function setup(card) {
    const id = card.dataset.pet, P = window.PETS2D && PETS2D[id]; if (!P || card.dataset.ready) return;
    card.dataset.ready = '1';
    const pet = card.querySelector('.pt-pet'), name = card.querySelector('.pt-coat-name');
    let coat = 'pink', st = 'idle', back = 0;
    const draw = () => { pet.innerHTML = coatSvg(P.svg[st], coat, id + 'big', P.coats); };
    // окрасы у каждого свои: первый родной, дальше из файла питомца, названия на языке страницы
    const en = /^en/.test(document.documentElement.lang), list = card.querySelector('.pt-coats');
    list.innerHTML = [['pink', list.dataset.own]].concat(Object.entries(P.coats).map(([k, c]) => [k, c.name ? (en ? c.name.en : c.name.ru) : k]))
      .map(([k, t], n) => `<button type="button" class="pt-coat${n ? '' : ' on'}" data-coat="${k}" title="${t}" aria-label="${t}"></button>`).join('');
    card.querySelectorAll('.pt-coat').forEach((b, k) => {
      b.innerHTML = coatSvg(P.svg.idle, b.dataset.coat, id + 'c' + k, P.coats);
      b.addEventListener('click', () => { coat = b.dataset.coat; card.querySelectorAll('.pt-coat').forEach((x) => x.classList.toggle('on', x === b)); name.textContent = b.title; draw(); });
    });
    const setSt = (s) => { st = s; card.querySelectorAll('.pt-emo').forEach((x) => x.classList.toggle('on', x.dataset.st === s)); draw(); };
    card.querySelectorAll('.pt-emo').forEach((b) => {
      b.addEventListener('click', () => { clearTimeout(back); setSt(b.dataset.st); });
      b.addEventListener('mouseenter', () => { if (matchMedia('(hover: hover)').matches) { clearTimeout(back); setSt(b.dataset.st); } });
    });
    card.querySelector('.pt-stage').addEventListener('click', () => { const was = st; setSt('love'); clearTimeout(back); back = setTimeout(() => setSt(was === 'love' ? 'idle' : was), 1600); });
    draw();
  }
  function need(k) {
    const card = cards[k], id = card && card.dataset.pet; if (!id) return;
    if (window.PETS2D && PETS2D[id]) { setup(card); return; }
    if (started.has(id)) return; started.add(id);
    const base = (document.querySelector('script[src*="pets/2d/"]') || {}).src || '';
    const sc = document.createElement('script'); sc.src = base.replace(/pets\/2d\/[^/?]+\.js/, `pets/2d/${id}.js`); sc.onload = () => setup(card);
    document.head.append(sc);
  }
  need(0); need(1); near(0, 0);
  // глазки следят за мышкой, клик — сжимается и сердечки
  let mx = 0, my = 0, raf = 0;
  const look = () => {
    raf = 0; const c = cards[i], r = c.querySelector('.pt-stage').getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const dx = mx - (r.left + r.width / 2), dy = my - (r.top + r.height * 0.4), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 400) * 7;
    for (const g of c.querySelectorAll('.pe-look')) g.style.transform = `translate(${(dx / d * k).toFixed(1)}px,${(dy / d * k).toFixed(1)}px)`;
  };
  addEventListener('mousemove', (e) => { mx = e.clientX; my = e.clientY; if (!raf) raf = requestAnimationFrame(look); }, { passive: true });
  for (const c of cards) {
    const stage = c.querySelector('.pt-stage');
    stage.addEventListener('click', (e) => {
      c.classList.remove('pe-tap'); void c.offsetWidth; c.classList.add('pe-tap'); setTimeout(() => c.classList.remove('pe-tap'), 520);
      const r = stage.getBoundingClientRect();
      for (let n = 0; n < 3; n++) {
        const h = document.createElement('span'); h.className = 'pe-heart'; h.textContent = '\u2665';
        h.style.left = (e.clientX - r.left) + 'px'; h.style.top = (e.clientY - r.top - 10) + 'px';
        h.style.setProperty('--dx', ((n - 1) * 26) + 'px'); h.style.animationDelay = (n * 0.08) + 's';
        stage.appendChild(h); setTimeout(() => h.remove(), 1200);
      }
    });
  }
})();

// ---------- датчик настроения: три вида, рисует тот же gauge.js, что и в программе ----------
(() => {
  const sec = document.getElementById('gauge');
  if (!sec || typeof Gauge === 'undefined') return;
  const ROOT = (window.SITE && window.SITE.root) || './', V = `?v=${(window.SITE && window.SITE.v) || ''}`, LANG = (window.SITE && window.SITE.lang) || 'ru';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s) => sec.querySelector(s), all = (s) => [...sec.querySelectorAll(s)];
  const stage = $('.ga-stage'), petEl = $('.ga-pet'), dialEl = $('.ga-dial'), tip = $('.ga-tip'), chip = $('.ga-chip'), rows = $('.ga-rows');
  // [бодрость, драйв, фокус, радость], нажатий в минуту, глаза, рот
  const MOMENTS = [
    { v: [98, 30, 0, 34], kpm: 40, face: ['eyesOpen', 'mouthHappy'] },
    { v: [64, 100, 34, 62], kpm: 320, face: ['eyesDetermined', 'mouthGrin'] },
    { v: [48, 66, 96, 58], kpm: 120, face: ['eyesFocus', 'mouthFocus'] },
    { v: [80, 38, 12, 97], kpm: 20, face: ['eyesHearts', 'mouthSmile'] },
    { v: [14, 70, 66, 34], kpm: 90, face: ['eyesTired', 'mouthTired'] },
  ];
  // чей датчик: материал и цвета рамки берутся у помогашки, как в программе
  const PETS = { mika: { main: '#b8a4ff', ink: '#3b2a3f', temper: 'choleric' }, niko: { main: '#8fd9b6', ink: '#3b2a3f', temper: 'sanguine' }, pelmeshek: { main: '#fff4e0', ink: '#5a4636', temper: 'phlegmatic' } };
  let cur = 1, pet = 'mika', look = 'auto', own = 'g', main, minis, auto = true, visible = false, open = false, L = null;
  function dress() {
    const theme = GaugeTheme.of({ id: pet, palette: PETS[pet] });
    main = Gauge.create(dialEl, look === 'auto' ? own : look, theme);
    minis = all('.ga-look').map((b) => Gauge.create(b.querySelector('.ga-mini'), b.dataset.kind === 'auto' ? own : b.dataset.kind, theme));
    GaugeTheme.chip(chip, theme);
  }
  function pickOwn() { // «Сама выбирает»: по характеру и моменту
    own = Gauge.choose(PETS[pet].temper, MOMENTS[cur].v, MOMENTS[cur].kpm, own);
    minis[0].turnTo(own, RM); if (look === 'auto') main.turnTo(own, RM);
  }
  dress();
  rows.innerHTML = Gauge.describe(MOMENTS[0].v, 0, LANG).rows.map((r) => `<li><b>${r.name}</b><span class="bar"><i style="background:${r.color}"></i></span><span></span></li>`).join('');

  function go(i) {
    if (i !== cur) { cur = i; pickOwn(); }
    const m = MOMENTS[i], d = Gauge.describe(m.v, m.kpm, LANG);
    all('.ga-when button').forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', String(k === i)); });
    d.rows.forEach((r, k) => { const li = rows.children[k]; li.querySelector('i').style.width = `${r.value}%`; li.lastChild.textContent = r.level; });
    const t = document.createElement('b'); t.textContent = d.title;
    const mix = document.createElement('i');
    d.mix.forEach((x, k) => { if (k) mix.append(' + '); const s = document.createElement('span'); s.style.color = x.color; s.textContent = x.text; mix.append(s); });
    tip.replaceChildren(t, ...(d.mix.length ? [mix] : []), d.text);
    // плашка с минутами есть только во время концентрации, как в программе
    chip.classList.toggle('on', m.v[2] >= 50); chip.textContent = `🎯 ${Math.round(10 + (m.v[2] - 50) * 1.2)} ${stage.dataset.min}`;
    if (L) for (const k of ['eyes', 'mouth']) for (const n in L) if (n.startsWith(k) && n !== 'eyesClosed') L[n].style.opacity = m.face.includes(n) ? 1 : 0;
  }
  const setOpen = (on) => { open = on; dialEl.classList.toggle('open', on); dialEl.setAttribute('aria-expanded', String(on)); tip.classList.toggle('on', on); chip.style.visibility = on ? 'hidden' : ''; };
  let mouse = false;
  dialEl.addEventListener('pointerenter', (e) => { mouse = e.pointerType === 'mouse'; if (mouse) setOpen(true); });
  dialEl.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') setOpen(false); });
  dialEl.addEventListener('click', (e) => { if (!mouse || e.detail === 0) setOpen(!open); });
  all('.ga-look').forEach((b) => b.addEventListener('click', () => {
    look = b.dataset.kind; main.turnTo(look === 'auto' ? own : look, RM);
    all('.ga-look').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));
  all('.ga-who button').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.pet === pet) return;
    pet = b.dataset.pet; dress(); load();
    all('.ga-who button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
  }));
  all('.ga-when button').forEach((b, i) => b.addEventListener('click', () => { auto = false; go(i); }));
  // посетитель сам быстро печатает — датчик уходит в Турбо
  let keys = [];
  addEventListener('keydown', (e) => {
    if (e.repeat || !visible || e.target.closest('input, textarea')) return;
    const now = Date.now(); keys = keys.filter((t) => now - t < 3000); keys.push(now);
    if (keys.length >= 8 && cur !== 1) go(1);
  });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.15 }).observe(sec);

  function load() {
    const id = pet, dir = `${ROOT}skins/${id}/`;
    fetch(`${dir}skin.json${V}`).then((r) => r.json()).then((m) => {
      if (id !== pet) return; // пока грузилось, выбрали другую
      const faces = [...new Set(MOMENTS.flatMap((x) => x.face))], img = (k) => Object.assign(new Image(), { alt: '', src: `${dir}${m.layers[k]}${V}` });
      L = {};
      for (const k of ['drink', 'body', ...faces, 'eyesClosed', 'desk', 'mouse', 'pawMouse', 'pawRightUp', 'pawRightDown']) L[k] = img(k);
      // мышка под правой рукой (Пельмешек): печатает левая
      if (m.mouseHand !== 'left') for (const k of ['Up', 'Down']) L[`pawRight${k}`] = img(`pawLeft${k}`);
      L.eyesClosed.style.opacity = L.pawRightDown.style.opacity = 0;
      petEl.replaceChildren(...Object.values(L));
      go(cur);
    });
  }
  load();
  let lastTap = 0;
  function frame(now) {
    if (visible) {
      const m = MOMENTS[cur];
      main.draw(m.v, RM ? 0 : m.kpm, LANG, now);
      for (const g of minis) g.draw(m.v, RM ? 0 : m.kpm, LANG, now);
      if (L && !RM && now - lastTap > 60000 / Math.max(60, m.kpm) * (0.7 + Math.random() * 0.6)) {
        lastTap = now; L.pawRightUp.style.opacity = 0; L.pawRightDown.style.opacity = 1;
        setTimeout(() => { L.pawRightUp.style.opacity = 1; L.pawRightDown.style.opacity = 0; }, 90);
      }
    }
    requestAnimationFrame(frame);
  }
  go(cur); requestAnimationFrame(frame);
  if (!RM) setInterval(() => { if (auto && visible && !open && !document.hidden) go((cur + 1) % MOMENTS.length); }, 4500);
})();
