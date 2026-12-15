/* Живая помогашка на сайте: повторяет клавиатуру и мышку посетителя. */
'use strict';
(() => {
  const ROOT = (window.SITE && window.SITE.root) || './';
  const V = `?v=${(window.SITE && window.SITE.v) || ''}`; // сбрасываем кэш картинок при каждом обновлении сайта
  const LEFT = new Set('Escape Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Tab KeyQ KeyW KeyE KeyR KeyT CapsLock KeyA KeyS KeyD KeyF KeyG ShiftLeft KeyZ KeyX KeyC KeyV KeyB ControlLeft AltLeft MetaLeft'.split(' '));
  const GROUPS = {
    drink: ['drink'],
    head: ['body', 'eyesOpen', 'eyesClosed', 'eyesAngry', 'eyesTired', 'mouthHappy', 'mouthAngry', 'mouthTired', 'mouthSleep'],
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
    man = await loadSkin(id);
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
    document.querySelectorAll('.seat').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.skin === id)));
    try { localStorage.setItem('pet', id); } catch { /* приватный режим */ }
  }
  let fx = null;
  const show = (k, on) => { if (L[k]) L[k].classList.toggle('hidden', !on); };
  const press = (side) => {
    S[side] = 'down'; S.bob = 1;
    if (side === 'left') S.lastLeft = Date.now(); else S.lastRight = Date.now();
    clearTimeout(S[side + 'T']); S[side + 'T'] = setTimeout(() => { S[side] = 'up'; }, 90);
  };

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
    if (e.code === 'Space') { press('left'); press('right'); } else press(LEFT.has(e.code) ? 'left' : 'right');
  });
  addEventListener('pointermove', (e) => {
    S.demo = false; S.lastInput = S.lastMouse = Date.now();
    S.mx = e.clientX / innerWidth; S.my = e.clientY / innerHeight;
  }, { passive: true });
  addEventListener('pointerdown', () => { S.lastInput = S.lastMouse = Date.now(); });

  // если посетитель ничего не делает — помогашка сама «работает»
  setInterval(() => {
    if (reduced) return;
    if (Date.now() - S.lastInput > 5000) S.demo = true;
    if (!S.demo) return;
    if (Math.random() < 0.75) press(Math.random() < 0.5 ? 'left' : 'right');
  }, 170);

  // ---------- тест на характер: комбо 20 / 50 / 100 (как в приложении: злится, дымится, выдыхается) ----------
  const FX = (window.SITE && window.SITE.fx) || [];
  const bubble = document.getElementById('bubble');
  const comboEl = document.getElementById('combo');
  const steps = document.querySelectorAll('.test li');
  let bubbleT = null, comboHideT = null;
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
  function countCombo() {
    const now = Date.now();
    S.combo = now - (S.lastKeyAt || 0) < 1000 ? (S.combo || 0) + 1 : 1;
    S.lastKeyAt = now;
    const c = S.combo;
    comboEl.hidden = false; comboEl.querySelector('b').textContent = c;
    comboEl.classList.toggle('hot', c >= 20);
    clearTimeout(comboHideT); comboHideT = setTimeout(() => { comboEl.hidden = true; }, 2500);
    steps.forEach((li) => li.classList.toggle('done', c >= +li.dataset.n));
    // промежуточные рубежи как в файтингах: HIT 10, HIT 20, HIT 30...; 20/50/100 — большие
    if (c % 10 === 0) hit(c, [20, 50, 100].includes(c) || c % 100 === 0);
    if (c === 20) say(FX[0]);
    if (c === 50) say(FX[1]);
    if (c === 100) { say(FX[2], 4000); S.tiredUntil = now + 6000; }
    if (c >= 100) S.tiredUntil = Math.max(S.tiredUntil, now + 3000);
    // искры и дым — над клавиатурой этой помогашки
    const [kx, ky] = (man && man.anchors && man.anchors.keyboard) || [126, 186];
    const [cw, ch] = (man && man.canvas) || [320, 240];
    const x = (kx / cw) * 100, y = (ky / ch) * 100;
    if (c >= 50 && c < 100 && Math.random() < 0.6) pop(Math.random() < 0.6 ? '💨' : '🔥', x, y, 'smoke');
    else if (c >= 20 && c < 100 && Math.random() < 0.35) pop(['ГРР', '!!', '💥'][Math.floor(Math.random() * 3)], x, y - 4);
  }
  const moodNow = (now) => (now < (S.tiredUntil || 0) ? 'tired' : (S.combo >= 20 && now - S.lastKeyAt < 1000 ? 'angry' : 'happy'));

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
    if (man) {
      const now = Date.now();
      if (S.demo && !reduced) { S.mx = 0.5 + Math.sin(now / 1300) * 0.25; S.my = 0.5 + Math.cos(now / 1700) * 0.2; }
      S.cx += (S.mx - S.cx) * 0.3; S.cy += (S.my - S.cy) * 0.3;
      const [W, H] = man.canvas || [320, 240];
      const area = man.mouseArea || { w: 40, h: 10 };
      const g = (n) => pet.querySelector(`[data-g="${n}"]`);
      g('mouse').style.transform = `translate(${((S.cx - 0.5) * area.w / W) * 100}%, ${((S.cy - 0.5) * area.h / H) * 100}%)`;
      S.bob *= 0.78;
      const sleeping = !S.demo && now - S.lastInput > 20000;
      const md = sleeping ? 'sleep' : moodNow(now);
      let hx = 0, hy = S.bob * 2.5 + (sleeping ? 3 : 0);
      if (md === 'angry') { hx += (Math.random() - 0.5) * 2.2; hy += (Math.random() - 0.5) * 1.5; }
      if (md === 'tired') hy += 2 + Math.sin(now / 900) * 1.2;
      g('head').style.transform = `translate(${(hx / W) * 100}%, ${(hy / H) * 100}%)`;
      if (now > S.nextBlink) { S.blinkUntil = now + 120; S.nextBlink = now + 2500 + Math.random() * 3500; }
      const closed = sleeping || now < S.blinkUntil;
      const eyes = md === 'angry' && L.eyesAngry ? 'eyesAngry' : md === 'tired' && L.eyesTired ? 'eyesTired' : 'eyesOpen';
      for (const k of ['eyesOpen', 'eyesAngry', 'eyesTired']) show(k, !closed && k === eyes);
      show('eyesClosed', closed);
      const mouth = { sleep: 'mouthSleep', angry: 'mouthAngry', tired: 'mouthTired', happy: 'mouthHappy' }[md];
      for (const k of ['mouthHappy', 'mouthAngry', 'mouthTired', 'mouthSleep']) show(k, k === (L[mouth] ? mouth : 'mouthHappy'));
      pet.classList.toggle('angry', md === 'angry'); pet.classList.toggle('tired', md === 'tired');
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
  // клавиши как в desk.svg Мики: 3 ряда по 14 + пробел, стол повёрнут на -7°
  const keyGrid = () => {
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 320 240');
    const g = document.createElementNS(NS, 'g'); g.setAttribute('transform', 'rotate(-7 160 190)'); svg.append(g);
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
