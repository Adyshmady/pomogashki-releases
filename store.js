// Магазин Помогашек: витрина серий, фильтры, карточка помогашки и «забрать бесплатную Base».
// Витрина берётся из store/catalog.json (работает даже без сервера), а кто свободен и кто чей — из Supabase.
(() => {
  const S = window.SITE, T = window.T, EN = S.lang === 'en';
  const V = `?v=${S.v}`, ROOT = S.root;
  const sb = window.supabase ? supabase.createClient('https://fymylwjwwxvjqliqufkl.supabase.co', 'sb_publishable_JneJiNPcstQNsGfWHTkj6Q_-J_vx991') : null;
  const $ = (id) => document.getElementById(id);
  const tr = (s, it) => (T.tr && T.tr[s]) || (EN || !it ? s : PomoGender.word(s, PomoGender.genderOf(it.skin, it.name))); // по-русски слова в роде помогашки
  const fmt = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TIERS = ['base', 'pro', 'elite', 'exclusive', 'epic'];
  const SERIES = ['MIK-S1', 'PLM-S1', 'NIK-S1'];
  const SER_DIR = { 'MIK-S1': 'mika-s1', 'PLM-S1': 'pelmeshki-s1', 'NIK-S1': 'niko-s1' };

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

  // ---------- состояние ----------
  const story = (ser) => (st.stories[ser] || {})[EN ? 'en' : 'ru'];
  const st = {
    stories: {},
    items: [], live: new Map(), online: false, session: null, freeClaimed: false, mine: new Set(),
    series: localStorage.getItem('store-series') || 'MIK-S1', tier: 'all', view: 'album', page: 0, opened: {},
  };
  try { const q = new URLSearchParams(location.search); if (SERIES.includes(q.get('s'))) st.series = q.get('s'); } catch (_) {}
  const nameOf = (it) => (EN ? it.name_en : it.name) || it.name;
  const titleOf = (it) => (EN ? it.title_en : it.title) || '';
  const statusOf = (it) => {
    if (it.tier === 'dev') return 'dev';
    const l = st.live.get(it.cid);
    if (l && st.mine.has(l.id)) return 'mine';
    if (l && l.status !== 'available') return 'owned';
    return 'available';
  };
  const takenIn = (ser) => st.items.filter((it) => it.series === ser && it.tier !== 'dev' && statusOf(it) !== 'available').length;
  const totalIn = (ser) => st.items.filter((it) => it.series === ser && it.tier !== 'dev').length + 5; // + 5 скрытых Epic
  const salesOpen = (ser) => !!(st.seriesRows && st.seriesRows[ser] && st.seriesRows[ser].sales_open);
  // тестовые покупки (Stripe test mode): /store/?stripe_test=1 включает кнопку, сервер пускает только тестеров
  try { const q = new URLSearchParams(location.search).get('stripe_test'); if (q != null) q === '0' ? localStorage.removeItem('store-test') : localStorage.setItem('store-test', '1'); } catch (_) {}
  const testBuy = (() => { try { return localStorage.getItem('store-test') === '1'; } catch (_) { return false; } })();
  const canBuy = (ser) => salesOpen(ser) || testBuy;
  const excOpen = (ser) => !!(st.seriesRows && st.seriesRows[ser] && st.seriesRows[ser].exclusive_open);

  // ---------- шапка: вход / аккаунт ----------
  function headerAcc() {
    const a = document.querySelector('.top .acc');
    if (a && st.session) { a.href = a.dataset.acc; a.textContent = a.dataset.accLabel; }
  }

  // ---------- баннер «первая Base бесплатно» ----------
  function banner() {
    const b = $('free-banner'); b.hidden = false; b.replaceChildren();
    const done = st.session && st.freeClaimed;
    b.classList.toggle('done', !!done);
    b.append(h('div.gift', { 'aria-hidden': 'true' }, done ? '✓' : '🎁'),
      h('div', {}, h('b', {}, done ? T.free_done_h : T.free_h),
        h('p', {}, done ? T.free_done_p : T.free_p + (st.session ? '' : ' ' + T.free_guest_p))));
    if (!done) b.append(h('button.btn.primary', { type: 'button', onclick: () => {
      st.view = 'album'; render(); goTier('base');
      $('album-wrap').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
    } }, T.free_btn));
  }

  // ---------- избранное и сравнение (хранятся на этом устройстве) ----------
  const loadSet = (k) => { try { return new Set(JSON.parse(localStorage.getItem(k) || '[]')); } catch (_) { return new Set(); } };
  const fav = loadSet('store-fav'), cmp = loadSet('store-cmp');
  const saveSet = (k, set) => { try { localStorage.setItem(k, JSON.stringify([...set])); } catch (_) {} };
  const byCid = (cid) => st.items.find((x) => x.cid === cid);
  function toggleFav(it) { fav.has(it.cid) ? fav.delete(it.cid) : fav.add(it.cid); saveSet('store-fav', fav); refresh(); }
  function toggleCmp(it) {
    if (cmp.has(it.cid)) cmp.delete(it.cid);
    else { if (cmp.size >= 3) cmp.delete([...cmp][0]); cmp.add(it.cid); }
    saveSet('store-cmp', cmp); refresh();
  }
  function refresh() { renderMenu(); cmpBar(); if (st.view === 'album') renderBook(); else if (st.view === 'full') renderFull(); else renderList(); if (dlg.open && cur) dlgButtons(cur); }

  // ---------- альбом серии: как альбом с наклейками ----------
  const PER = 12;
  const mobile = () => matchMedia('(max-width: 860px)').matches;
  const stateOf = (it) => {
    const s = statusOf(it);
    if (s === 'dev') return 'dev';
    if (s === 'mine') return 'mine';
    if (s === 'owned') return 'sold';
    if (it.tier === 'exclusive' && !excOpen(it.series)) return 'hold';
    return 'free';
  };
  const RUN = { base: 50, pro: 30, elite: 15, exclusive: 5, epic: 5 };
  const tierStats = (ser, t) => {
    if (t === 'epic') return { free: 0, sold: 0, hold: 5, total: 5 };
    const list = st.items.filter((it) => it.series === ser && it.tier === t);
    const c = { free: 0, sold: 0, hold: 0, total: list.length };
    for (const it of list) { const x = stateOf(it); if (x === 'free') c.free++; else if (x === 'hold') c.hold++; else c.sold++; }
    return c;
  };
  function pagesFor(ser) {
    const items = st.items.filter((it) => it.series === ser);
    const pages = [{ kind: 'intro' }];
    for (const t of ['base', 'pro', 'elite', 'exclusive']) {
      const list = items.filter((it) => it.tier === t);
      for (let i = 0; i < list.length; i += PER) pages.push({ kind: 'slots', tier: t, items: list.slice(i, i + PER), part: i / PER + 1, parts: Math.ceil(list.length / PER) });
    }
    pages.push({ kind: 'epic' });
    const sto = story(ser);
    if (sto) {
      if (pages.length % 2) pages.push({ kind: 'pre' }); // история всегда с левой страницы разворота
      sto.pages.forEach((paras, i) => pages.push({ kind: 'story', i, paras }));
    }
    if (pages.length % 2) pages.push({ kind: 'end' }); else pages.push({ kind: 'end' }, { kind: 'blank' });
    return pages;
  }
  // небольшой «наклеенный» наклон, всегда одинаковый для одной помогашки
  const tilt = (cid) => { let x = 0; for (const ch of cid) x = (x * 31 + ch.charCodeAt(0)) % 997; return ((x % 7) - 3) * 0.6; };

  function slot(it, big) {
    const state = stateOf(it);
    const badge = { sold: T.sold_tag, hold: '🔒 ' + T.hold_tag, mine: '★ ' + T.mine_tag, dev: T.t_dev }[state];
    return h('button.slot', { type: 'button', 'data-state': state, 'data-tier': it.tier, 'data-big': big ? '1' : null,
      'aria-label': `${nameOf(it)}, ${T['t_' + it.tier]} ${it.n || ''}, ${badge || T.free_tag}`, onclick: () => openCard(it) },
      h('span.cap-t', {}, h('b', {}, nameOf(it)), h('i', {}, it.tier === 'dev' ? '#0' : '#' + it.n.split('/')[0])),
      h('span.pocket', {}, h('img.sticker', { src: `${ROOT}store/thumbs/${it.skin}.webp${V}`, alt: '', loading: 'lazy', style: `--t:${tilt(it.cid)}deg` }),
        h('span.tchip', { 'aria-hidden': 'true' }, T['t_' + it.tier]), badge ? h('span.badge', {}, badge) : null, fav.has(it.cid) ? h('span.heart', { 'aria-hidden': 'true' }, '♥') : null,
        cmp.has(it.cid) ? h('span.cmpmark', { 'aria-hidden': 'true' }, '⇄') : null),
      h('span.cap-b', {}, slotAct(it, state)));
  }
  // подпись наклейки: имя и номер над картинкой, уровень = цвет рамки + значок на углу, снизу действие (Забрать / Купить $20 / продана)
  const PRICE = { base: 2, pro: 5, elite: 20, exclusive: 50, epic: 99 };
  function slotAct(it, state) {
    if (state === 'dev') return h('span.ca.muted', {}, T.p_dev);
    if (state === 'mine') return h('span.ca.mine', {}, '★ ', T.mine_tag);
    if (state === 'sold') return h('span.ca.muted', {}, T.sold_tag);
    if (state === 'hold') return h('span.ca.muted', {}, '🔒 $' + PRICE[it.tier]);
    if (it.tier === 'base' && !(st.session && st.freeClaimed)) return h('span.ca.pill.take', {}, T.take);
    return h('span.ca.pill', {}, fmt(T.buy_btn, { price: '$' + PRICE[it.tier] }));
  }
  const epicSlot = (i) => h('div.slot', { 'data-state': 'hold', 'data-tier': 'epic' },
    h('span.cap-t', {}, h('b', {}, '???'), h('i', {}, `#${String(i + 1).padStart(2, '0')}`)),
    h('span.pocket', {}, h('img.sticker.sil', { src: `${ROOT}series/${SER_DIR[st.series]}/epic-silhouette.png${V}`, alt: '' }), h('span.qm', { 'aria-hidden': 'true' }, '?'),
      h('span.tchip', { 'aria-hidden': 'true' }, T.t_epic), h('span.badge', {}, '🔒 ' + T.hold_tag)), h('span.cap-b', {}, h('span.ca.muted', {}, '🔒 $99')));

  function pageEl(pg, idx) {
    const el = h('div.page', { 'data-kind': pg.kind });
    const foot = h('span.pno', {}, String(idx + 1));
    const ser = st.series;
    if (pg.kind === 'intro') {
      const dev = st.items.find((it) => it.series === ser && it.tier === 'dev');
      const sold = takenIn(ser), total = totalIn(ser);
      const sto = story(ser);
      el.append(h('p.kicker', {}, T.album_of), h('h2.ph', {}, T['ser_' + ser]),
        sto ? h('div.prologue', {}, h('p', {}, sto.prologue), h('button.link', { type: 'button', onclick: () => goStory() }, '📖 ', sto.read, ' →'))
          : h('p.small', {}, T['serd_' + ser], ' ', T.album_intro),
        dev ? h('div.dev-slot', {}, slot(dev, true), h('p.small', {}, T.dev_note)) : null,
        h('div.collect', {}, h('span', {}, fmt(T.taken_n, { n: sold, t: total })), h('span.bar', {}, h('i', { style: `width:${Math.max(2, sold / total * 100)}%` }))));
    } else if (pg.kind === 'slots') {
      el.append(h('div.ph-row', {}, h('h3', { 'data-tier': pg.tier }, T['t_' + pg.tier]),
        h('small', {}, `${T['p_' + pg.tier]}${pg.parts > 1 ? ` · ${pg.part}/${pg.parts}` : ''}`)),
        h('div.slots', {}, pg.items.map((it) => slot(it))));
      if (pg.tier === 'exclusive' && !excOpen(ser)) el.append(h('p.small.hold-note', {}, T.exc_lock));
    } else if (pg.kind === 'epic') {
      el.append(h('div.ph-row', {}, h('h3', { 'data-tier': 'epic' }, T.t_epic), h('small', {}, T.p_epic)),
        h('div.slots', {}, Array.from({ length: 5 }, (_, i) => epicSlot(i))), h('p.small.hold-note', {}, T.epic_p));
    } else if (pg.kind === 'pre') {
      const sto = story(ser);
      el.append(h('div.end.pre', {}, h('span.pre-ic', { 'aria-hidden': 'true' }, '📖'), h('p.kicker', {}, T.story_next), h('h3', {}, sto.title),
        h('p.small', {}, sto.genre), h('button.btn.ghost', { type: 'button', onclick: () => turn(1) }, sto.read, ' →')));
    } else if (pg.kind === 'story') {
      const sto = story(ser);
      el.classList.add('story');
      if (pg.i === 0) el.append(h('p.kicker', {}, sto.genre), h('h2.ph.st-title', {}, sto.title));
      el.append(h('div.st-text', { 'data-poem': ser === 'MIK-S1' ? '1' : null }, pg.paras.map((t, k) => h('p', { 'data-first': pg.i === 0 && k === 0 ? '1' : null }, t))));
      if (pg.i === sto.pages.length - 1) el.append(h('p.st-sign', {}, '✦ ', T['ser_' + ser], ' ✦'));
    } else if (pg.kind === 'end') {
      const nxt = SERIES[(SERIES.indexOf(ser) + 1) % SERIES.length];
      el.append(h('div.end', {}, h('p.kicker', {}, T.album_end), h('h3', {}, T['ser_' + ser]),
        h('p.small', {}, T.album_end_p),
        h('button.btn.primary', { type: 'button', onclick: () => goSeries(nxt) }, T.next_album, ' → ', T['ser_' + nxt])));
    }
    el.append(foot);
    return el;
  }

  function cover(ser) {
    const dev = st.items.find((it) => it.series === ser && it.tier === 'dev');
    const c = h('div.cover', { 'data-ser': ser },
      h('div.c-inner', {},
        h('p.kicker', {}, T.album_of),
        h('h2', {}, T['ser_' + ser]),
        dev ? h('div.c-frame', {}, h('img', { src: `${ROOT}store/thumbs/${dev.skin}.webp${V}`, alt: '' })) : null,
        h('p.c-count', {}, T.album_count),
        h('button.btn.primary', { type: 'button', onclick: () => openAlbum() }, T.open_album)));
    return c;
  }

  function renderBook(dir) {
    const book = $('book');
    book.dataset.ser = st.series;
    if (!st.opened[st.series]) { book.classList.remove('open'); book.replaceChildren(cover(st.series)); return; }
    book.classList.add('open');
    const pages = pagesFor(st.series), one = mobile();
    const step = one ? 1 : 2, maxI = one ? pages.length - (pages[pages.length - 1].kind === 'blank' ? 2 : 1) : pages.length - 2;
    st.page = Math.max(0, Math.min(st.page, maxI));
    const i = one ? st.page : st.page - (st.page % 2);
    const spread = h('div.spread', { 'data-turn': dir || null },
      pageEl(pages[i], i), !one && pages[i + 1] ? pageEl(pages[i + 1], i + 1) : null);
    const nav = h('div.book-nav', {},
      h('button.pg', { type: 'button', 'aria-label': T.prev_page, disabled: i === 0, onclick: () => turn(-step) }, '‹'),
      h('span.small', {}, fmt(T.page_n, { n: one ? i + 1 : `${i + 1}–${Math.min(i + 2, pages.length)}`, t: pages.filter((p) => p.kind !== 'blank').length })),
      h('button.pg', { type: 'button', 'aria-label': T.next_page, disabled: i >= maxI - (one ? 0 : 0) && i + step > maxI, onclick: () => turn(step) }, '›'),
      h('button.link', { type: 'button', onclick: () => { st.opened[st.series] = false; renderBook(); } }, T.close_album));
    book.replaceChildren(spread, nav);
  }
  function turn(d) { st.page += d; renderBook(d > 0 ? 'next' : 'prev'); }
  // открытие альбома: разворот сразу под обложкой, обложка переезжает на правую половину и перелистывается влево
  function openAlbum() {
    const book = $('book'), old = book.querySelector('.cover');
    const r0 = old ? old.getBoundingClientRect() : null;
    st.opened[st.series] = true; st.page = 0; renderBook('open');
    if (RM || !r0 || !book.animate) return;
    const spread = book.querySelector('.spread'), one = mobile(), rs = spread.getBoundingClientRect();
    const tw = one ? rs.width : rs.width / 2, tl = one ? rs.left : rs.left + rs.width / 2;
    const front = old.cloneNode(true); front.querySelectorAll('button').forEach((x) => x.remove());
    // обратная сторона обложки = копия левой страницы: обложка ложится влево и становится этой страницей, без вспышек
    const left = one ? null : spread.querySelector('.page');
    const back = h('div.fc-back', { 'data-page': left ? '1' : null });
    if (left) { const cp = left.cloneNode(true); cp.classList.add('fc-page'); back.append(cp); left.style.visibility = 'hidden'; }
    const inner = h('div.fc-inner', {}, h('div.fc-front', {}, front), back);
    const fc = h('div.flipcover', { 'data-one': one ? '1' : null, 'aria-hidden': 'true' }, inner);
    if (one) spread.append(fc);
    else {
      // обложка живёт поверх книги, а левая половина разворота пустая, пока на неё не ляжет обложка
      const rb = book.getBoundingClientRect();
      Object.assign(fc.style, { left: `${tl - rb.left}px`, top: `${rs.top - rb.top - 3}px`, width: `${tw + 3}px`, height: `${rs.height + 6}px`, bottom: 'auto' });
      book.append(fc);
    }
    const clip = (f) => { if (!one) spread.style.clipPath = `inset(-90px -90px -90px ${(50 - 50 * f).toFixed(2)}%)`; };
    clip(0);
    const done = () => { if (left) left.style.visibility = ''; spread.style.clipPath = ''; fc.remove(); };
    const move = fc.animate([{ transform: `translate(${r0.left - tl}px, ${r0.top - rs.top}px) scale(${r0.width / tw}, ${r0.height / rs.height})` }, { transform: 'none' }],
      { duration: 320, easing: 'cubic-bezier(.3,.7,.3,1)' });
    move.oncancel = done;
    move.onfinish = () => {
      if (one) {
        const flip = inner.animate([{ transform: 'rotateY(0)', opacity: 1 }, { transform: 'rotateY(-100deg)', opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' });
        flip.onfinish = done; flip.oncancel = done; return;
      }
      // перелистывание кадрами: угол обложки и открытая часть левой страницы идут вместе
      // таймер — пустая анимация, чтобы кадры шли по часам страницы (и замедлялись вместе с ними в DevTools)
      const D = 820, ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
      const drv = fc.animate([{ opacity: 1 }, { opacity: 1 }], { duration: D });
      const tick = () => {
        if (!fc.isConnected) return;
        const k = Math.min(1, (drv.currentTime || 0) / D), deg = -180 * ease(k);
        inner.style.transform = `rotateY(${deg}deg)`;
        clip(Math.max(0, -Math.cos(deg * Math.PI / 180)));
        if (drv.playState !== 'finished') requestAnimationFrame(tick);
      };
      drv.onfinish = done; drv.oncancel = done;
      requestAnimationFrame(tick);
    };
  }
  function goSeries(ser) {
    st.series = ser; localStorage.setItem('store-series', ser); st.page = 0; st.opened[ser] = false;
    render(); $('album-wrap').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
  }
  function goStory() {
    if (st.view !== 'album') { st.view = 'album'; }
    st.opened[st.series] = true;
    const idx = pagesFor(st.series).findIndex((p) => p.kind === 'story');
    st.page = Math.max(0, idx); render();
    $('album-wrap').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
  }
  function goTier(t) {
    if (st.view === 'album') {
      st.opened[st.series] = true;
      const pages = pagesFor(st.series), idx = pages.findIndex((p) => (p.kind === 'slots' && p.tier === t) || (t === 'epic' && p.kind === 'epic') || (t === 'dev' && p.kind === 'intro'));
      st.page = Math.max(0, idx); renderBook('next');
    } else if (st.view === 'full') {
      const sec = $('full').querySelector(`[data-sec="${t}"]`); if (sec) sec.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
    } else { st.tier = t === 'dev' ? 'all' : t; renderList(); }
  }

  // ---------- весь альбом одним листом ----------
  function renderFull() {
    const box = $('full'); box.replaceChildren();
    const items = st.items.filter((it) => it.series === st.series);
    for (const t of ['dev', 'base', 'pro', 'elite', 'exclusive', 'epic']) {
      const list = items.filter((it) => it.tier === t);
      box.append(h('section.f-sec', { 'data-sec': t }, h('div.ph-row', {}, h('h3', { 'data-tier': t }, T['t_' + t]), h('small', {}, T['p_' + t])),
        h('div.slots.mini', {}, t === 'epic' ? Array.from({ length: 5 }, (_, i) => epicSlot(i)) : list.map((it) => slot(it)))));
    }
    const sto = story(st.series);
    if (sto) box.append(h('section.f-sec.f-story', { 'data-sec': 'story' }, h('p.kicker', {}, sto.genre), h('h3', {}, sto.title),
      h('div.st-text', { 'data-poem': st.series === 'MIK-S1' ? '1' : null }, sto.pages.flat().map((t) => h('p', {}, t)))));
  }

  // ---------- список: все, кто есть, и кого уже забрали ----------
  const form = $('st-filters');
  function fillSelects() {
    const opts = (key, vals) => {
      const sel = form[key], cur = sel.value;
      sel.replaceChildren(h('option', { value: '' }, T.any), ...vals.map((v) => h('option', { value: v }, tr(v, girls ? inSer[0] : null))));
      sel.value = vals.includes(cur) ? cur : '';
    };
    const inSer = st.items.filter((it) => it.series === st.series);
    const girls = inSer.length > 0 && inSer.every((it) => PomoGender.genderOf(it.skin, it.name) === 'f'); // серия девочек: и в фильтре «Взрослая»
    const uniq = (f) => [...new Set(inSer.flatMap(f))].sort((a, b) => a.localeCompare(b, 'ru'));
    opts('age', ['Малыш', 'Подросток', 'Взрослый', 'Старичок'].filter((a) => inSer.some((it) => it.age === a)));
    opts('temp', uniq((it) => [it.temp]));
    opts('talent', uniq((it) => it.talents));
  }
  form.addEventListener('input', () => renderList());
  form.addEventListener('reset', () => setTimeout(() => { st.tier = 'all'; renderList(); }));
  function renderList() {
    const f = Object.fromEntries(new FormData(form));
    const q = (f.q || '').trim().toLowerCase();
    let list = st.items.filter((it) => it.series === st.series);
    if (st.tier !== 'all') list = list.filter((it) => it.tier === st.tier);
    if (f.age) list = list.filter((it) => it.age === f.age);
    if (f.temp) list = list.filter((it) => it.temp === f.temp);
    if (f.talent) list = list.filter((it) => it.talents.includes(f.talent));
    if (f.free) list = list.filter((it) => stateOf(it) === 'free');
    if (f.fav) list = st.items.filter((it) => fav.has(it.cid));
    if (q) list = list.filter((it) => [it.name, it.name_en, it.cid, it.bid, it.title, it.title_en].some((x) => (x || '').toLowerCase().includes(q)));
    const st8 = { free: T.free_state, sold: T.sold_tag, hold: T.hold_tag, mine: T.mine_tag, dev: T.p_dev };
    $('st-table').replaceChildren(...list.map((it) => {
      const s = stateOf(it);
      return h('button.row-it', { type: 'button', 'data-state': s, onclick: () => openCard(it) },
        h('img', { src: `${ROOT}store/thumbs/${it.skin}.webp${V}`, alt: '', loading: 'lazy' }),
        h('span.r-name', {}, h('b', {}, fav.has(it.cid) ? '♥ ' : '', nameOf(it)), h('small', {}, it.cid)),
        h('span.r-tier', { 'data-tier': it.tier }, T['t_' + it.tier]),
        h('span.r-chars', {}, `${tr(it.age, it)} · ${tr(it.temp, it)} · ${(it.talents || []).map((x) => tr(x, it)).join(', ')}`),
        h('span.r-state', {}, st8[s]),
        h('span.r-price', {}, it.tier === 'dev' || s === 'sold' || s === 'mine' ? '—' : it.tier === 'base' ? (st.session && st.freeClaimed ? '$2' : T.free_tag) : T['p_' + it.tier]));
    }));
    if (!list.length) $('st-table').append(h('p.empty', {}, T.nothing));
    $('st-count').textContent = fmt(T.shown, { n: list.length }) + (st.tier !== 'all' ? ` · ${T['t_' + st.tier]}` : '');
  }

  // ---------- меню справа ----------
  function renderMenu() {
    const m = $('album-menu'); m.replaceChildren();
    const views = h('div.m-views', { role: 'group' }, ['album', 'full', 'list'].map((v) =>
      h('button', { type: 'button', 'aria-pressed': String(st.view === v), onclick: () => { st.view = v; render(); } }, T['view_' + v])));
    const secs = h('ul.m-secs', {}, ['dev', 'base', 'pro', 'elite', 'exclusive', 'epic'].map((t) => {
      if (t === 'dev') return h('li', {}, h('button', { type: 'button', 'data-tier': t, onclick: () => goTier(t) },
        h('span.dot', {}), h('span.m-n', {}, h('b', {}, T.t_dev), h('small', {}, T.p_dev)), h('span.m-c', {}, '1')));
      const c = tierStats(st.series, t);
      const info = t === 'epic' || c.hold === c.total ? T.hold_tag : fmt(T.free_of, { n: c.free, t: c.total });
      return h('li', {}, h('button', { type: 'button', 'data-tier': t, 'aria-pressed': String(st.view === 'list' && st.tier === t), onclick: () => goTier(t) },
        h('span.dot', {}), h('span.m-n', {}, h('b', {}, T['t_' + t]), h('small', {}, `${T['p_' + t]} · ${info}`)),
        h('span.m-c', {}, String(RUN[t])),
        h('span.m-bar', { title: fmt(T.taken_n, { n: c.sold, t: c.total }) }, h('i', { style: `width:${c.sold / c.total * 100}%` }))));
    }));
    const legend = h('ul.legend', {}, [['free', T.lg_free], ['sold', T.lg_sold], ['hold', T.lg_hold], ['mine', T.lg_mine]].map(([k, v]) =>
      h('li', { 'data-state': k }, h('i', {}), v)));
    const favBox = h('div.m-fav', {},
      h('button', { type: 'button', onclick: () => { st.view = 'list'; render(); form.fav.checked = true; renderList(); } }, '♥ ', T.fav_h, h('b', {}, String(fav.size))),
      h('button', { type: 'button', disabled: cmp.size < 2, onclick: () => openCompare() }, '⇄ ', T.cmp_h, h('b', {}, String(cmp.size))));
    const sto = story(st.series);
    m.append(...[favBox, h('h3', {}, T.view_h), views, h('h3', {}, T.sections_h), secs,
      sto ? h('button.m-story', { type: 'button', onclick: () => goStory() }, h('span', {}, '📖'), h('span.m-n', {}, h('b', {}, sto.read), h('small', {}, `${sto.genre} · ${sto.title}`))) : null, h('h3', {}, T.legend_h), legend].filter(Boolean));
    renderShelf();
  }

  // ---------- полка альбомов слева ----------
  const shelf = { mode: localStorage.getItem('store-shelf') || (SERIES.length > 6 ? 'rows' : 'covers'), q: '', free: false };
  const freeIn = (ser, t) => (t ? [t] : ['base', 'pro', 'elite', 'exclusive']).reduce((n, x) => n + tierStats(ser, x).free, 0);
  function renderShelf() {
    const sh = $('album-shelf');
    const hadFocus = document.activeElement && document.activeElement.name === 'shelf-q';
    sh.replaceChildren(); sh.dataset.mode = shelf.mode;
    const i = SERIES.indexOf(st.series), n = SERIES.length;
    const prev = SERIES[(i - 1 + n) % n], nxt = SERIES[(i + 1) % n];
    const total = SERIES.reduce((s, x) => s + freeIn(x), 0);
    const head = h('div.sh-head', {}, h('h3', {}, T.albums_h),
      h('button.sh-arr', { type: 'button', 'aria-label': T.prev_album, title: T.prev_album, onclick: () => goSeries(prev) }, '‹'),
      h('button.sh-arr', { type: 'button', 'aria-label': T.next_album, title: T.next_album, onclick: () => goSeries(nxt) }, '›'));
    const sum = h('p.sh-sum', {}, h('span', {}, h('b', {}, String(n)), ' ', T.shelf_a), h('span', {}, h('b', {}, String(total)), ' ', T.shelf_n));
    const tools = h('div.sh-tools', {},
      n > 4 ? h('input', { name: 'shelf-q', type: 'search', placeholder: T.shelf_search, value: shelf.q, autocomplete: 'off',
        oninput: (e) => { shelf.q = e.target.value; renderShelf(); } }) : null,
      h('label.sh-chip', {}, h('input', { type: 'checkbox', checked: shelf.free, onchange: (e) => { shelf.free = e.target.checked; renderShelf(); } }), T.shelf_only_free),
      h('div.sh-mode', { role: 'group' }, ['covers', 'rows'].map((m) => h('button', { type: 'button', 'aria-pressed': String(shelf.mode === m), title: T['shelf_' + m],
        onclick: () => { shelf.mode = m; localStorage.setItem('store-shelf', m); renderShelf(); } }, m === 'covers' ? '▦' : '☰'))));
    const q = shelf.q.trim().toLowerCase();
    const list = SERIES.filter((ser) => (!q || T['ser_' + ser].toLowerCase().includes(q)) && (!shelf.free || freeIn(ser) > 0));
    const cards = list.map((ser) => {
      const dev = st.items.find((it) => it.series === ser && it.tier === 'dev');
      const tk = takenIn(ser), t = totalIn(ser), cur = st.series === ser;
      const mini = h('span.alb-mini', {}, ['base', 'pro', 'elite', 'exclusive'].map((x) => {
        const c = tierStats(ser, x);
        return h('span', { 'data-tier': x, title: `${T['t_' + x]}: ${c.hold === c.total ? T.hold_tag : fmt(T.free_of, { n: c.free, t: c.total })}` },
          h('i', {}), c.hold === c.total ? '🔒' : String(c.free));
      }));
      return h('li', {}, h('button.alb', { type: 'button', 'data-ser': ser, 'aria-current': cur ? 'true' : null, onclick: () => goSeries(ser) },
        h('span.alb-cov', {}, dev ? h('img', { src: `${ROOT}store/thumbs/${dev.skin}.webp${V}`, alt: '' }) : null),
        h('span.alb-t', {}, h('b', {}, T['ser_' + ser]), cur ? h('em', {}, T.shelf_cur) : null),
        h('small', { title: fmt(T.taken_n, { n: tk, t }) }, fmt(T.shelf_free, { n: freeIn(ser) }), ' / ', String(t)),
        mini,
        h('span.m-bar', {}, h('i', { style: `width:${tk / t * 100}%` }))));
    });
    if (!cards.length) cards.push(h('li.sh-none', {}, T.shelf_none));
    if (!q && !shelf.free) cards.push(h('li', {}, h('div.alb.soon', {}, h('span.alb-cov', {}, h('span', {}, '?')),
      h('span.alb-t', {}, h('b', {}, T.shelf_soon)), h('small', {}, T.shelf_soon_p))));
    sh.append(head, sum, tools, h('ul.shelf', {}, cards),
      h('button.btn.ghost.m-next', { type: 'button', onclick: () => goSeries(nxt) }, T.next_album, ' →'));
    if (hadFocus) { const inp = sh.querySelector('[name="shelf-q"]'); inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  }

  function render() {
    $('book').hidden = st.view !== 'album'; $('full').hidden = st.view !== 'full'; $('list').hidden = st.view !== 'list';
    renderMenu();
    if (st.view === 'album') renderBook();
    else if (st.view === 'full') renderFull();
    else { fillSelects(); renderList(); }
  }
  let lastMobile = mobile();
  addEventListener('resize', () => { if (mobile() !== lastMobile) { lastMobile = mobile(); if (st.view === 'album') renderBook(); } });

  // ---------- карточка помогашки ----------
  const dlg = $('st-dlg');
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  let cur = null;
  dlg.addEventListener('close', () => { stopLive(); cur = null; if (location.hash) history.replaceState(null, '', location.pathname + location.search); });
  // стрелки: соседние помогашки этой серии (в порядке альбома)
  const seq = (it) => st.items.filter((x) => x.series === it.series);
  const step = (d) => { if (!cur) return; const l = seq(cur), i = l.indexOf(cur); openCard(l[(i + d + l.length) % l.length], d); };
  document.addEventListener('keydown', (e) => {
    if (!dlg.open) return;
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  });
  let sx = null;
  dlg.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  dlg.addEventListener('touchend', (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 70) step(dx < 0 ? 1 : -1); });
  function dlgButtons(it) {
    const box = dlg.querySelector('.d-tools'); if (!box) return;
    // круглые значки в левом верхнем углу картинки, подпись всплывает при наведении
    const ico = (on, glyph, tip, onclick, cls = '') => h('button.ico' + cls, { type: 'button', 'aria-pressed': on == null ? null : String(on), 'aria-label': tip, 'data-tip': tip,
      onclick: (e) => { e.stopPropagation(); onclick(); } }, glyph);
    box.replaceChildren(...[
      ico(fav.has(it.cid), fav.has(it.cid) ? '♥' : '♡', fav.has(it.cid) ? T.fav_on : T.fav_add, () => toggleFav(it)),
      ico(cmp.has(it.cid), '⇄', cmp.has(it.cid) ? T.cmp_on : T.cmp_add, () => toggleCmp(it)),
      cmp.size >= 2 ? ico(null, String(cmp.size), fmt(T.cmp_go, { n: cmp.size }), () => openCompare(), '.go') : null].filter(Boolean));
  }
  let liveTimers = [];
  const stopLive = () => { liveTimers.forEach(clearInterval); liveTimers = []; };

  async function livePet(box, it) {
    // живая помогашка: моргает и печатает, как на главной
    box.replaceChildren(h('img', { src: `${ROOT}store/thumbs/${it.skin}.webp${V}`, alt: '' }));
    try {
      const m = await fetch(`${ROOT}store/skins/${it.skin}/skin.json${V}`).then((r) => r.json());
      const L = m.layers, u = (k) => `${ROOT}store/skins/${it.skin}/${L[k]}${V}`;
      const img = (k) => L[k] ? h('img', { src: u(k), alt: '' }) : null;
      const eo = img('eyesOpen'), ec = img('eyesClosed'), ea = img('eyesArc') || img('eyesSparkle');
      const pl = { lu: img('pawLeftUp'), ld: img('pawLeftDown'), ru: img('pawRightUp'), rd: img('pawRightDown') };
      [ec, ea, pl.ld, pl.rd].forEach((x) => x && (x.style.opacity = 0));
      const mh = m.mouseHand && L.pawMouse ? m.mouseHand : null;
      const paws = mh === 'left' ? [img('pawMouse'), pl.ru, pl.rd] : mh === 'right' ? [pl.lu, pl.ld, img('pawMouse')] : [pl.lu, pl.ld, pl.ru, pl.rd];
      const kids = [img('body'), img('swayLockL'), img('swayLockR'), img('mouthHappy'), eo, ec, ea, img('drink'), img('desk'), img('mouse'), ...paws].filter(Boolean);
      await Promise.all(kids.map((k) => k.decode().catch(() => {})));
      box.replaceChildren(...kids);
      box.onclick = () => { if (!ea) return; eo.style.opacity = 0; ea.style.opacity = 1; setTimeout(() => { eo.style.opacity = 1; ea.style.opacity = 0; }, 900); };
      if (RM) return;
      liveTimers.push(setInterval(() => { if (!ec) return; eo.style.opacity = 0; ec.style.opacity = 1; setTimeout(() => { eo.style.opacity = 1; ec.style.opacity = 0; }, 140); }, 3200));
      const only = mh === 'left' ? 'right' : mh === 'right' ? 'left' : null;
      liveTimers.push(setInterval(() => {
        const left = only ? only === 'left' : Math.random() < 0.5, down = Math.random() < 0.6;
        const [up, dn] = left ? [pl.lu, pl.ld] : [pl.ru, pl.rd];
        if (up && dn) { up.style.opacity = down ? 0 : 1; dn.style.opacity = down ? 1 : 0; }
      }, 190));
    } catch (_) { /* остаётся картинка */ }
  }

  function scales(it) {
    return h('ul.scales', {}, Object.entries(it.scales).map(([k, v]) => h('li', {}, h('span', {}, T['s_' + k]),
      h('span.sc', { role: 'img', 'aria-label': `${v}/10` }, Array.from({ length: 10 }, (_, i) => h('i', { class: i < v ? 'on' : '' }))), h('b', {}, String(v)))));
  }

  function action(it, box) {
    const s = statusOf(it), locked = it.tier === 'exclusive' && !excOpen(it.series);
    const out = h('p.msg', { role: 'status' });
    const note = (t) => h('p.small', {}, t);
    box.replaceChildren();
    if (s === 'dev') return box.append(note(T.dev_note));
    if (s === 'mine') return box.append(h('p.done', {}, T.mine_note), h('a.btn.ghost', { href: `${ROOT}${S.home}account/#/world` }, T.to_world));
    if (s === 'owned') return box.append(note(T.owned_note));
    if (locked) return box.append(h('button.btn.primary', { type: 'button', disabled: true }, '🔒 ' + fmt(T.buy_soon, { price: T.p_exclusive })), note(T.exc_lock));
    if (it.tier !== 'base' || (st.session && st.freeClaimed)) {
      const price = it.tier === 'base' ? '$2' : T['p_' + it.tier];
      if (!canBuy(it.series)) {
        const buy = h('button.btn.primary', { type: 'button', disabled: true }, fmt(T.buy_soon, { price }));
        return box.append(buy, note(it.tier === 'base' ? T.base_paid_note : T.buy_note));
      }
      // покупки открыты: промокод, согласие на мгновенную доставку, переход в Stripe Checkout
      if (!st.session) {
        return box.append(h('a.btn.primary', { href: `${ROOT}${S.home}login/`, onclick: () => localStorage.setItem('pomo-return', location.pathname + location.search + '#' + it.skin) }, fmt(T.buy_login, { price })), note(T.buy_login_note));
      }
      if (!st.online || !st.live.get(it.cid)) return box.append(h('button.btn.primary', { type: 'button', disabled: true }, fmt(T.buy, { price })), note(T.offline));
      const buy = h('button.btn.primary', { type: 'button', disabled: true }, fmt(T.buy, { price }));
      const agree = h('input', { type: 'checkbox', name: 'waiver', onchange: () => { buy.disabled = !agree.checked; } });
      const legal = h('label.waiver', {}, agree, h('span', {}, T.waiver_a, h('a', { href: `${ROOT}${S.home}terms/`, target: '_blank' }, T.waiver_terms), T.waiver_b,
        h('a', { href: `${ROOT}${S.home}refunds/`, target: '_blank' }, T.waiver_refunds), T.waiver_c));
      buy.onclick = () => checkout(it, box, buy, agree);
      // галочка сверху, ниже одной строкой: поле промокода слева, «Купить» справа
      const buyRow = h('div.buy-row', {}, promoBox(it, buy, price, T.buy, true), buy);
      return box.append(...[legal, buyRow, testBuy && !salesOpen(it.series) ? note(T.test_note) : null, note(T.buy_secure)].filter(Boolean));
    }
    // бесплатная Base
    if (!st.session) {
      return box.append(h('a.btn.primary', { href: `${ROOT}${S.home}login/`, onclick: () => localStorage.setItem('pomo-return', location.pathname + location.search) }, T.claim_login), note(T.free_p));
    }
    if (!st.online || !st.live.get(it.cid)) return box.append(h('button.btn.primary', { type: 'button', disabled: true }, T.claim), note(T.offline));
    const btn = h('button.btn.primary', { type: 'button' }, T.claim);
    btn.onclick = () => {
      box.replaceChildren(h('p', {}, fmt(T.claim_q, { name: nameOf(it) })),
        h('div.row', {}, h('button.btn.primary', { type: 'button', onclick: (e) => claim(it, box, e.currentTarget) }, T.claim_yes),
          h('button.btn.ghost', { type: 'button', onclick: () => action(it, box) }, T.claim_no)), out);
    };
    box.append(btn, note(T.free_p));
  }

  // ---------- промокод ----------
  // код помним до конца визита; ссылка вида /store/?promo=START10 подставляет его сама
  try { const q = new URLSearchParams(location.search).get('promo'); if (q) sessionStorage.setItem('store-promo', q.toUpperCase()); } catch (_) {}
  const money = (n) => '$' + (Math.round(n * 100) % 100 ? Number(n).toFixed(2) : String(Math.round(n)));
  function promoBox(it, buy, price, tpl = T.buy_soon, inline = false) {
    const box = h('div.promo');
    const msg = h('p.promo-msg', { role: 'status' });
    const showPrice = (r) => {
      buy.replaceChildren();
      if (r && r.ok) buy.append(tpl.split('{price}')[0], h('s', {}, money(r.price)), ' ', money(r.new_price), tpl.split('{price}')[1] || '');
      else buy.append(fmt(tpl, { price }));
    };
    const check = async (code) => {
      code = code.trim().toUpperCase(); if (!code) return;
      msg.className = 'promo-msg'; msg.textContent = T.promo_checking;
      const live = st.live.get(it.cid);
      if (!sb || !live) { msg.className = 'promo-msg bad'; msg.textContent = T.promo_offline; return; }
      const { data, error } = await sb.rpc('store_check_promo', { p_code: code, p_pomogashka: live.id });
      if (error || !data) { msg.className = 'promo-msg bad'; msg.textContent = T.promo_offline; return; }
      if (!data.ok) { msg.className = 'promo-msg bad'; msg.textContent = T['promo_' + data.reason] || T.promo_not_found; showPrice(null); return; }
      sessionStorage.setItem('store-promo', data.code);
      const off = data.kind === 'percent' ? `−${Math.round(data.value)}%` : `−${money(data.value)}`;
      showPrice(data);
      box.replaceChildren(h('p.promo-ok', {}, '🎟 ', fmt(T.promo_ok, { code: data.code, off }), ' ',
        h('button.link', { type: 'button', onclick: () => { sessionStorage.removeItem('store-promo'); showPrice(null); box.replaceWith(promoBox(it, buy, price, tpl, inline)); } }, T.promo_remove)),
        h('p.small', {}, canBuy(it.series) ? T.promo_note_open : T.promo_note));
    };
    const inp = h('input', { type: 'text', name: 'promo', placeholder: T.promo_ph, autocomplete: 'off', maxlength: 32, spellcheck: false,
      onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); check(inp.value); } } });
    if (inline) inp.placeholder = T.promo_have;
    const apply = inline ? h('button.promo-go', { type: 'button', 'aria-label': T.promo_apply, title: T.promo_apply, onclick: () => check(inp.value) }, '✓')
      : h('button.btn.ghost', { type: 'button', onclick: () => check(inp.value) }, T.promo_apply);
    const form = h('div.promo-form', { hidden: !inline }, inp, apply);
    const open = h('button.link.promo-open', { type: 'button', onclick: () => { open.hidden = true; form.hidden = false; inp.focus(); } }, '🎟 ', T.promo_have);
    if (inline) open.hidden = true;
    box.append(open, form, msg);
    const saved = sessionStorage.getItem('store-promo');
    if (saved) { open.hidden = true; form.hidden = false; inp.value = saved; check(saved); }
    return box;
  }

  // ---------- оплата: Stripe Checkout ----------
  async function checkout(it, box, btn, agree) {
    box.querySelectorAll('.err').forEach((e) => e.remove());
    btn.disabled = true; btn.classList.add('busy');
    const fail = (t) => { btn.disabled = !agree.checked; btn.classList.remove('busy'); box.append(h('p.err', { role: 'alert' }, t)); };
    let data, error;
    try {
      ({ data, error } = await sb.functions.invoke('store-checkout', { body: {
        pomogashka_id: st.live.get(it.cid).id, promo: sessionStorage.getItem('store-promo') || null,
        lang: EN ? 'en' : 'ru', waiver: agree.checked, back: location.pathname } }));
    } catch (e) { error = e; }
    if (error) {
      let code = '';
      try { code = (await error.context.json()).error || ''; } catch (_) {}
      if (code === 'taken') { st.live.get(it.cid).status = 'reserved'; render(); }
      if (code.startsWith('promo_')) sessionStorage.removeItem('store-promo');
      return fail(T['pay_' + code] || T['promo_' + code.slice(6)] || T.pay_err);
    }
    if (!data || !data.url) return fail(T.pay_err);
    try { sessionStorage.setItem('store-paying', JSON.stringify({ order: data.order_id, skin: it.skin })); } catch (_) {}
    location.href = data.url;
  }

  // вернулись из Stripe: ждём, пока вебхук выдаст помогашку
  async function afterPay() {
    let q; try { q = new URLSearchParams(location.search); } catch (_) { return; }
    const paid = q.get('paid'), canceled = q.get('canceled');
    if (!paid && !canceled) return;
    let skin = null; try { skin = (JSON.parse(sessionStorage.getItem('store-paying') || '{}')).skin; } catch (_) {}
    history.replaceState(null, '', location.pathname + location.hash);
    const b = h('div.pay-banner', { role: 'status' });
    $('free-banner').before(b);
    if (canceled) {
      b.classList.add('off');
      b.append(h('b', {}, T.pay_canceled_h), h('p', {}, T.pay_canceled_p));
      if (sb && st.session) sb.functions.invoke('store-checkout', { body: { cancel: canceled } }).then(() => loadLive()).then(() => refresh()).catch(() => {});
      return;
    }
    b.append(h('b', {}, T.pay_wait_h), h('p', {}, T.pay_wait_p));
    for (let i = 0; i < 20; i++) {
      const { data } = sb ? await sb.from('store_orders').select('status, pomogashka_id').eq('id', paid).maybeSingle() : { data: null };
      if (data && data.status === 'paid') {
        st.mine.add(data.pomogashka_id);
        for (const l of st.live.values()) if (l.id === data.pomogashka_id) l.status = 'owned';
        refresh();
        const it = st.items.find((x) => x.skin === skin) || st.items.find((x) => st.live.get(x.cid) && st.live.get(x.cid).id === data.pomogashka_id);
        b.classList.add('ok');
        b.replaceChildren(h('b', {}, '🎉 ' + (it ? fmt(T.pay_ok_h, { name: nameOf(it) }) : T.pay_ok_h0)), h('p', {}, T.pay_ok_p),
          h('div.row', {}, h('a.btn.primary', { href: `${ROOT}${S.home}account/#/world` }, T.to_world), h('a.btn.ghost', { href: `${ROOT}${S.home}account/#/my` }, T.to_account)));
        confetti(b);
        try { sessionStorage.removeItem('store-paying'); sessionStorage.removeItem('store-promo'); } catch (_) {}
        return;
      }
      if (data && data.status !== 'pending') break;
      await new Promise((r) => setTimeout(r, 1500));
    }
    b.classList.add('off');
    b.replaceChildren(h('b', {}, T.pay_slow_h), h('p', {}, T.pay_slow_p));
  }

  async function claim(it, box, btn) {
    btn.disabled = true; btn.classList.add('busy');
    const { data, error } = await sb.rpc('store_claim_free', { p_pomogashka: st.live.get(it.cid).id });
    if (error) {
      btn.disabled = false; btn.classList.remove('busy');
      const m = error.message || '';
      if (/taken/.test(m)) { st.live.get(it.cid).status = 'owned'; render(); }
      if (/already_claimed/.test(m)) { st.freeClaimed = true; banner(); render(); }
      box.append(h('p.err', { role: 'alert' }, /taken/.test(m) ? T.claim_taken : /already_claimed/.test(m) ? T.claim_already : T.claim_err));
      return;
    }
    st.freeClaimed = true; st.mine.add(data.id); st.live.get(it.cid).status = 'owned';
    banner(); render();
    box.replaceChildren(h('p.done', { role: 'status' }, '🎉 ' + fmt(T.claim_ok, { name: nameOf(it) })),
      h('div.row', {}, h('a.btn.primary', { href: `${ROOT}${S.home}account/#/world` }, T.to_world), h('a.btn.ghost', { href: `${ROOT}${S.home}account/#/my` }, T.to_account)));
    confetti(dlg.querySelector('.d-pet'));
  }

  function confetti(el) {
    if (RM || !el) return;
    for (let i = 0; i < 26; i++) {
      const c = h('i.cf', { style: `left:${50 + (Math.random() - 0.5) * 30}%;--dx:${(Math.random() - 0.5) * 340}px;--dy:${-120 - Math.random() * 160}px;--r:${Math.random() * 720}deg;background:${['#ff6fa3', '#b8a4ff', '#ffd36b', '#7fd6b4'][i % 4]}` });
      el.append(c); setTimeout(() => c.remove(), 1400);
    }
  }

  function openCard(it, dir) {
    stopLive(); cur = it;
    const l = seq(it), i = l.indexOf(it);
    const pet = h('div.d-pet', { 'data-tier': it.tier });
    const act = h('div.d-act');
    const title = titleOf(it);
    const facts = [
      [T.talents, it.talents.map((x) => tr(x, it)).join(', ')],
      ...(EN ? [] : [[T.quirks, it.quirks.map((x) => tr(x, it)).join(' · ')], [T.food, it.food], [T.drink, it.drink], [T.allergy, it.allergy || T.none]]),
    ].filter(([, v]) => v);
    dlg.replaceChildren(
      h('button.d-x', { type: 'button', 'aria-label': T.close, onclick: () => dlg.close() }, '×'),
      h('button.d-nav.prev', { type: 'button', 'aria-label': T.prev_pomo, onclick: () => step(-1) }, h('span.ar', { 'aria-hidden': 'true' }, '‹'), h('span.lb', {}, T.prev_pomo)),
      h('button.d-nav.next', { type: 'button', 'aria-label': T.next_pomo, onclick: () => step(1) }, h('span.lb', {}, T.next_pomo), h('span.ar', { 'aria-hidden': 'true' }, '›')),
      h('div.d-grid', { 'data-dir': dir > 0 ? 'next' : dir < 0 ? 'prev' : null },
        h('div.d-left', {}, h('div.d-petbox', {}, pet, h('div.d-tools')),
          h('dl.ids', {}, h('dt', {}, T.birth), h('dd', {}, it.bid), h('dt', {}, T.cid), h('dd', {}, it.cid),
            h('dt', {}, T.intel), h('dd', {}, T['intel_' + it.intel])),
          h('p.small.cert', {}, '✓ ', T.cert_note)),
        h('div.d-right', {},
          h('div.d-head', {}, h('span.d-tier', { 'data-tier': it.tier }, `${T['t_' + it.tier]} · ${T['ser_' + it.series]}`),
            h('span.small.d-pos', {}, `${i + 1} / ${l.length} · ← →`)),
          h('h2', { id: 'dlg-name' }, nameOf(it)),
          title ? h('p.d-title', {}, title) : null,
          h('p.chips', {}, h('i', {}, tr(it.age, it)), h('i', {}, tr(it.temp, it))),
          h('h3', {}, T.char_h), scales(it),
          h('dl.facts', {}, facts.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]))),
        // второй ряд: покупка слева и «Внешность» справа — линии сверху и снизу на одном уровне
        act,
        !EN && Object.keys(it.look).length ? h('details.look', { open: true }, h('summary', {}, T.look_h),
          h('dl.facts', {}, Object.entries(it.look).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]))) : null));
    action(it, act); dlgButtons(it);
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
    livePet(pet, it);
    history.replaceState(null, '', `#${encodeURIComponent(it.skin)}`);
  }

  // ---------- сравнение 2–3 помогашек ----------
  const cdlg = $('cmp-dlg');
  cdlg.addEventListener('click', (e) => { if (e.target === cdlg) cdlg.close(); });
  function cmpBar() {
    const bar = $('cmp-bar'); bar.hidden = cmp.size === 0; bar.replaceChildren();
    if (!cmp.size) return;
    const list = [...cmp].map(byCid).filter(Boolean);
    bar.append(h('span.cb-t', {}, '⇄ ', T.cmp_h),
      ...list.map((it) => h('span.cb-it', {}, h('img', { src: `${ROOT}store/thumbs/${it.skin}.webp${V}`, alt: '' }), h('b', {}, nameOf(it)),
        h('button', { type: 'button', 'aria-label': T.cmp_remove, onclick: () => toggleCmp(it) }, '×'))),
      ...(list.length < 3 ? [h('span.cb-hint', {}, T.cmp_hint)] : []),
      h('button.btn.primary', { type: 'button', disabled: list.length < 2, onclick: () => openCompare() }, T.cmp_open),
      h('button.link', { type: 'button', onclick: () => { cmp.clear(); saveSet('store-cmp', cmp); refresh(); } }, T.cmp_clear));
  }
  function openCompare() {
    const list = [...cmp].map(byCid).filter(Boolean); if (list.length < 2) return;
    if (dlg.open) dlg.close();
    const keys = Object.keys(list[0].scales);
    const best = (k) => Math.max(...list.map((it) => it.scales[k]));
    const price = (it) => it.tier === 'dev' ? T.p_dev : it.tier === 'base' ? (st.session && st.freeClaimed ? '$2' : T.free_tag) : T['p_' + it.tier];
    const stl = { free: T.free_state, sold: T.sold_tag, hold: T.hold_tag, mine: T.mine_tag, dev: T.p_dev };
    const row = (label, f, cls) => h('tr', { class: cls || null }, h('th', { scope: 'row' }, label), ...list.map((it) => h('td', {}, f(it))));
    const sc = (k) => (it) => h('span.cs', {}, h('span.sc', { role: 'img', 'aria-label': `${it.scales[k]}/10` }, Array.from({ length: 10 }, (_, i) => h('i', { class: i < it.scales[k] ? 'on' : '' }))),
      h('b', { class: it.scales[k] === best(k) ? 'best' : null }, String(it.scales[k])));
    const table = h('table.cmp', {},
      h('thead', {}, h('tr', {}, h('td'), ...list.map((it) => h('th', { scope: 'col' },
        h('button.c-pet', { type: 'button', 'data-tier': it.tier, onclick: () => { cdlg.close(); openCard(it); } }, h('img', { src: `${ROOT}store/thumbs/${it.skin}.webp${V}`, alt: '' })),
        h('b', {}, nameOf(it)), h('small', {}, `${T['t_' + it.tier]} · ${T['ser_' + it.series]}`),
        h('button.link', { type: 'button', onclick: () => { toggleCmp(it); cmp.size >= 2 ? openCompare() : cdlg.close(); } }, T.cmp_remove))))),
      h('tbody', {},
        row(T.price_h, price, 'em'), row(T.state_h, (it) => stl[stateOf(it)]),
        row(T.intel, (it) => T['intel_' + it.intel]), row(T.age, (it) => tr(it.age, it)), row(T.temp, (it) => tr(it.temp, it)),
        row(T.talents, (it) => it.talents.map((x) => tr(x, it)).join(', ')),
        ...keys.map((k) => row(T['s_' + k], sc(k))),
        h('tr.sum', {}, h('th', { scope: 'row' }, T.sum_h), ...list.map((it) => h('td', {}, h('b', {}, String(keys.reduce((a, k) => a + it.scales[k], 0))), ' / 60'))),
        ...(EN ? [] : [row(T.quirks, (it) => it.quirks.map((x) => tr(x, it)).join(' · ')), row(T.food, (it) => it.food), row(T.drink, (it) => it.drink), row(T.allergy, (it) => it.allergy || T.none)]),
        row(T.birth, (it) => it.bid)));
    cdlg.replaceChildren(h('button.d-x', { type: 'button', 'aria-label': T.close, onclick: () => cdlg.close() }, '×'),
      h('h2', {}, T.cmp_title), h('div.cmp-wrap', {}, table), h('p.small', {}, T.cmp_note));
    cdlg.showModal(); cdlg.scrollTop = 0;
  }

  // ---------- старт ----------
  async function loadLive() {
    if (!sb) return;
    try {
      const [{ data: sess }, rows, ser] = await Promise.all([
        sb.auth.getSession(),
        sb.from('pomogashki').select('id, collection_id, status').eq('series', 'S1'),
        sb.from('series').select('code, exclusive_open, epic_open, sales_open'),
      ]);
      if (rows.error) throw rows.error;
      st.session = sess.session;
      for (const r of rows.data || []) if (r.collection_id) st.live.set(r.collection_id, r);
      st.online = st.live.size > 2; // до загрузки серий в базе только два оригинала
      if (!ser.error) st.seriesRows = Object.fromEntries((ser.data || []).map((r) => [r.code, r]));
      if (st.session) {
        const uid = st.session.user.id;
        const [{ data: prof }, { data: own }] = await Promise.all([
          sb.from('profiles').select('free_base_claimed').eq('id', uid).maybeSingle(),
          sb.from('ownership').select('pomogashka_id'),
        ]);
        st.freeClaimed = !!(prof && prof.free_base_claimed);
        for (const o of own || []) st.mine.add(o.pomogashka_id);
      }
    } catch (_) { st.online = false; }
  }

  (async () => {
    const [items, stories] = await Promise.all([fetch(`${ROOT}store/catalog.json${V}`).then((r) => r.json()),
      fetch(`${ROOT}store/stories.json${V}`).then((r) => r.json()).catch(() => ({})), loadLive()]);
    st.items = items; st.stories = stories || {};
    headerAcc(); banner(); render(); cmpBar(); afterPay();
    const want = decodeURIComponent(location.hash.slice(1));
    const it = want && st.items.find((x) => x.skin === want);
    if (it) { st.series = it.series; st.opened[it.series] = true; render(); openCard(it); }
  })();
})();
