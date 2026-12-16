// Магазин Помогашек: витрина серий, фильтры, карточка помогашки и «забрать бесплатную Base».
// Витрина берётся из store/catalog.json (работает даже без сервера), а кто свободен и кто чей — из Supabase.
(() => {
  const S = window.SITE, T = window.T, EN = S.lang === 'en';
  const V = `?v=${S.v}`, ROOT = S.root;
  const sb = window.supabase ? supabase.createClient('https://fymylwjwwxvjqliqufkl.supabase.co', 'sb_publishable_JneJiNPcstQNsGfWHTkj6Q_-J_vx991') : null;
  const $ = (id) => document.getElementById(id);
  const tr = (s) => (T.tr && T.tr[s]) || s;
  const fmt = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TIERS = ['base', 'pro', 'elite', 'exclusive', 'epic'];
  const SERIES = ['MIK-S1', 'PLM-S1'];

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
  const st = {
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
      h('span.pocket', {}, h('img.sticker', { src: `${ROOT}store/thumbs/${it.skin}.webp${V}`, alt: '', loading: 'lazy', style: `--t:${tilt(it.cid)}deg` }),
        badge ? h('span.badge', {}, badge) : null),
      h('span.cap', {}, h('b', {}, it.tier === 'dev' ? '#0' : '#' + it.n.split('/')[0]), h('span', {}, nameOf(it))));
  }
  const epicSlot = (i) => h('div.slot', { 'data-state': 'hold', 'data-tier': 'epic' },
    h('span.pocket', {}, h('img.sticker.sil', { src: `${ROOT}series/${st.series === 'MIK-S1' ? 'mika-s1' : 'pelmeshki-s1'}/epic-silhouette.png${V}`, alt: '' }), h('span.qm', { 'aria-hidden': 'true' }, '?'),
      h('span.badge', {}, '🔒 ' + T.hold_tag)), h('span.cap', {}, h('b', {}, `#${String(i + 1).padStart(2, '0')}`), h('span', {}, '???')));

  function pageEl(pg, idx) {
    const el = h('div.page', { 'data-kind': pg.kind });
    const foot = h('span.pno', {}, String(idx + 1));
    const ser = st.series;
    if (pg.kind === 'intro') {
      const dev = st.items.find((it) => it.series === ser && it.tier === 'dev');
      const sold = takenIn(ser), total = totalIn(ser);
      el.append(h('p.kicker', {}, T.album_of), h('h2.ph', {}, T['ser_' + ser]), h('p.small', {}, T['serd_' + ser], ' ', T.album_intro),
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
  function openAlbum() {
    const book = $('book');
    book.classList.add('opening');
    setTimeout(() => { book.classList.remove('opening'); st.opened[st.series] = true; st.page = 0; renderBook(); }, RM ? 0 : 650);
  }
  function goSeries(ser) {
    st.series = ser; localStorage.setItem('store-series', ser); st.page = 0; st.opened[ser] = false;
    render(); $('album-wrap').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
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
  }

  // ---------- список: все, кто есть, и кого уже забрали ----------
  const form = $('st-filters');
  function fillSelects() {
    const opts = (key, vals) => {
      const sel = form[key], cur = sel.value;
      sel.replaceChildren(h('option', { value: '' }, T.any), ...vals.map((v) => h('option', { value: v }, tr(v))));
      sel.value = vals.includes(cur) ? cur : '';
    };
    const inSer = st.items.filter((it) => it.series === st.series);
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
    if (q) list = list.filter((it) => [it.name, it.name_en, it.cid, it.bid, it.title, it.title_en].some((x) => (x || '').toLowerCase().includes(q)));
    const st8 = { free: T.free_state, sold: T.sold_tag, hold: T.hold_tag, mine: T.mine_tag, dev: T.p_dev };
    $('st-table').replaceChildren(...list.map((it) => {
      const s = stateOf(it);
      return h('button.row-it', { type: 'button', 'data-state': s, onclick: () => openCard(it) },
        h('img', { src: `${ROOT}store/thumbs/${it.skin}.webp${V}`, alt: '', loading: 'lazy' }),
        h('span.r-name', {}, h('b', {}, nameOf(it)), h('small', {}, it.cid)),
        h('span.r-tier', { 'data-tier': it.tier }, T['t_' + it.tier]),
        h('span.r-chars', {}, `${tr(it.age)} · ${tr(it.temp)} · ${(it.talents || []).map(tr).join(', ')}`),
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
    const albums = h('ul.m-albums', {}, SERIES.map((ser) => h('li', {}, h('button', { type: 'button', 'aria-current': st.series === ser ? 'true' : null, onclick: () => goSeries(ser) },
      h('img', { src: `${ROOT}store/thumbs/${(st.items.find((it) => it.series === ser && it.tier === 'dev') || {}).skin}.webp${V}`, alt: '' }),
      h('span', {}, h('b', {}, T['ser_' + ser]), h('small', {}, fmt(T.taken_n, { n: takenIn(ser), t: totalIn(ser) })))))));
    const nxt = SERIES[(SERIES.indexOf(st.series) + 1) % SERIES.length];
    m.append(h('h3', {}, T.view_h), views, h('h3', {}, T.sections_h), secs, h('h3', {}, T.legend_h), legend,
      h('h3', {}, T.albums_h), albums, h('button.btn.ghost.m-next', { type: 'button', onclick: () => goSeries(nxt) }, T.next_album, ' →'));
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
  dlg.addEventListener('close', () => { stopLive(); });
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
      const kids = [img('body'), img('mouthHappy'), eo, ec, ea, img('drink'), img('desk'), img('mouse'), ...paws].filter(Boolean);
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
      return box.append(h('button.btn.primary', { type: 'button', disabled: true }, fmt(T.buy_soon, { price })),
        note(it.tier === 'base' ? T.base_paid_note : T.buy_note));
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

  function openCard(it) {
    stopLive();
    const pet = h('div.d-pet', { 'data-tier': it.tier });
    const act = h('div.d-act');
    const title = titleOf(it);
    const facts = [
      [T.talents, it.talents.map(tr).join(', ')],
      ...(EN ? [] : [[T.quirks, it.quirks.join(' · ')], [T.food, it.food], [T.drink, it.drink], [T.allergy, it.allergy || T.none]]),
    ].filter(([, v]) => v);
    dlg.replaceChildren(
      h('button.d-x', { type: 'button', 'aria-label': T.close, onclick: () => dlg.close() }, '×'),
      h('div.d-grid', {},
        h('div.d-left', {}, pet,
          h('dl.ids', {}, h('dt', {}, T.birth), h('dd', {}, it.bid), h('dt', {}, T.cid), h('dd', {}, it.cid),
            h('dt', {}, T.intel), h('dd', {}, T['intel_' + it.intel])),
          h('p.small.cert', {}, '✓ ', T.cert_note)),
        h('div.d-right', {},
          h('span.d-tier', { 'data-tier': it.tier }, `${T['t_' + it.tier]} · ${T['ser_' + it.series]}`),
          h('h2', { id: 'dlg-name' }, nameOf(it)),
          title ? h('p.d-title', {}, title) : null,
          h('p.chips', {}, h('i', {}, tr(it.age)), h('i', {}, tr(it.temp))),
          h('h3', {}, T.char_h), scales(it),
          h('dl.facts', {}, facts.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
          !EN && Object.keys(it.look).length ? h('details.look', {}, h('summary', {}, T.look_h),
            h('dl.facts', {}, Object.entries(it.look).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]))) : null,
          act)));
    action(it, act);
    dlg.showModal();
    dlg.scrollTop = 0;
    livePet(pet, it);
    history.replaceState(null, '', `#${encodeURIComponent(it.skin)}`);
    dlg.addEventListener('close', () => history.replaceState(null, '', location.pathname + location.search), { once: true });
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
    const [items] = await Promise.all([fetch(`${ROOT}store/catalog.json${V}`).then((r) => r.json()), loadLive()]);
    st.items = items;
    headerAcc(); banner(); render();
    const want = decodeURIComponent(location.hash.slice(1));
    const it = want && st.items.find((x) => x.skin === want);
    if (it) { st.series = it.series; st.opened[it.series] = true; render(); openCard(it); }
  })();
})();
