// Проверка подлинности: код письма (MAIL-…), код сертификата (POMO-…) или номер рождения. Код можно передать в адресе: /verify/#КОД
(() => {
  const S = window.SITE, T = window.T;
  const sb = supabase.createClient('https://fymylwjwwxvjqliqufkl.supabase.co', 'sb_publishable_JneJiNPcstQNsGfWHTkj6Q_-J_vx991');
  const $ = (id) => document.getElementById(id), out = $('v-out'), input = $('v-code');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const date = (d, time) => new Date(d).toLocaleString(S.lang, { day: 'numeric', month: 'long', year: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}) });
  const THUMB = { mika: 'mik-s1-dev-01', pelmeshek: 'plm-s1-dev-01', niko: 'nik-s1-dev-01' };
  T.how.forEach((t) => $('v-how').append(el('li', '', t)));

  // Кнопки в письме открывают /verify/?copy=code#КОД или ?copy=link#КОД: письма сами копировать не умеют.
  // Chrome и Edge дают скопировать сразу, в остальных браузерах нужно нажать кнопку здесь.
  const wanted = new URLSearchParams(location.search).get('copy'), copies = $('v-copies');
  const buttons = { code: () => input.value, link: () => location.origin + location.pathname + '#' + encodeURIComponent(input.value) };
  async function copyNow(kind, byHand) {
    const text = buttons[kind]();
    try { await navigator.clipboard.writeText(text); } catch (_) {
      if (!byHand) return;
      const t = el('textarea'); t.value = text; document.body.append(t); t.select();
      const ok = document.execCommand('copy'); t.remove(); if (!ok) return;
    }
    for (const b of copies.children) { const on = b.dataset.kind === kind; b.textContent = T[(on ? 'copied_' : 'copy_') + b.dataset.kind]; b.classList.toggle('copied', on); }
  }
  for (const kind of Object.keys(buttons)) {
    const b = el('button', '', T['copy_' + kind]); b.type = 'button'; b.dataset.kind = kind; b.onclick = () => copyNow(kind, true); copies.append(b);
  }
  const setCode = (c) => { input.value = c; copies.hidden = !buttons[wanted] || !c; };
  if (buttons[wanted]) {
    const first = () => { if (input.value) copyNow(wanted); };
    setTimeout(() => (document.hasFocus() ? first() : addEventListener('focus', first, { once: true })));
  }

  function facts(rows) {
    const dl = el('dl', 'facts');
    for (const [k, v] of rows) if (v) dl.append(el('dt', '', k), el('dd', '', v));
    return dl;
  }
  function extra(x) {
    const NS = 'http://www.w3.org/2000/svg', box = el('div', 'v-extra'), svg = document.createElementNS(NS, 'svg'), text = el('div');
    svg.setAttribute('viewBox', '-0.8 -0.8 1.6 1.6'); svg.setAttribute('aria-hidden', 'true'); 
    for (const [d, w] of [[x.path], [x.thin, 0.007], [window.PomoMarks.tide(x.moon).map(([a, b, c, d]) => `M${a.toFixed(4)} ${(-b).toFixed(4)}L${c.toFixed(4)} ${(-d).toFixed(4)}`).join(''), 0.012]]) {
      if (!d) continue;
      const path = document.createElementNS(NS, 'path'); path.setAttribute('d', d); if (w) path.style.strokeWidth = w; svg.append(path);
    }
    const l = window.PomoMarks.moon(x.moon);
    if (l) {
      const c = document.createElementNS(NS, 'circle'), d = document.createElementNS(NS, 'polygon');
      c.setAttribute('cx', l.x); c.setAttribute('cy', -l.y); c.setAttribute('r', l.r); c.style.strokeWidth = 0.008;
      d.setAttribute('points', l.dark.map(([a, b]) => `${a.toFixed(4)},${(-b).toFixed(4)}`).join(' ')); d.style.cssText = 'fill:var(--ink);stroke:none';
      svg.append(d, c);
    }
    text.append(el('h3', '', x.title), ...x.lines.map((l) => el('p', '', l)));
    box.append(svg, text); return box;
  }
  function holo(r) {
    const h = el('div', 'holo v-holo'), { dial = '', time = '', moon = '', teeth = '' } = r.extra || {};
    Object.assign(h.dataset, { text: S.holo, dial, time, moon, teeth });
    h.setAttribute('aria-hidden', 'true'); return h;
  }
  function thumb(r) {
    const i = el('img', 'v-pet'); i.alt = r.name; i.src = `${S.root}store/thumbs/${THUMB[r.skin_id] || r.skin_id}.webp?v=${S.v}`; i.onerror = () => i.remove(); return i;
  }

  function show(r, me) {
    const other = r.kind === 'mail' && me && !r.mine; // вошёл, но письмо отправлено другому аккаунту
    const old = r.kind === 'cert' && !r.valid;
    const card = el('section', 'v-card'); card.dataset.state = r.kind === 'none' ? 'bad' : old || other || r.kind === 'birth' ? 'warn' : 'ok';
    const title = { mail: r.mine ? T.mail_mine : other ? T.mail_other : T.mail_ok, cert: old ? T.cert_old : r.mine ? T.cert_mine : T.cert_ok, birth: T.birth_ok, none: T.none }[r.kind];
    const note = { mail: r.mine ? T.mail_mine_p : other ? T.mail_other_p : T.mail_p, cert: old ? T.cert_old_p : T.cert_p, birth: T.birth_p, none: T.none_p }[r.kind];
    const main = el('div', 'v-main'); main.append(el('h2', '', title), el('p', '', note));
    if (r.kind === 'mail') main.append(facts([[T.to, r.to], [T.at, date(r.at, true)], [T.type, T.types[r.type] || T.types.other]]));
    if (r.kind === 'mail' && !me) {
      const tip = el('p', 'v-tip', T.mail_guest + ' '), a = el('a', '', T.mail_login);
      a.href = `${S.root}${S.home}login/`; a.target = '_blank'; tip.append(a); main.append(tip);
    }
    if (r.kind === 'cert' || r.kind === 'birth') {
      const pet = el('div', 'v-petrow'), info = el('div');
      info.append(el('b', '', r.name), facts([[T.birth, r.birth_id], [T.cid, r.collection_id], [T.issued, r.at && date(r.at)]]));
      pet.append(thumb(r), info); main.append(pet);
    }
    let foil = null;
    if ((r.kind === 'mail' || r.kind === 'cert') && !old) { foil = holo(r); card.append(foil); }
    card.append(main);
    if (r.extra) card.append(extra(r.extra));
    out.replaceChildren(card);
    if (foil) window.PomoHolo.start(foil);
  }

  // адрес по буквам; чужие буквы отмечены
  function letters(label, addr, real) {
    const box = el('div', 'v-addr'), row = el('div', 'v-letters');
    row.setAttribute('role', 'img'); row.setAttribute('aria-label', addr);
    [...addr].forEach((ch, i) => row.append(el('span', ch !== real[i] ? 'wrong' : '', ch)));
    box.append(el('p', '', label), row); return box;
  }
  // проверка самого сайта: голограмму можно скопировать, адрес нельзя
  function showSite() {
    turn++; setCode('');
    const REAL = 'pomogashki.com', real = location.hostname === REAL, card = el('section', 'v-card'), main = el('div', 'v-main');
    card.dataset.state = real ? 'ok' : 'bad';
    main.append(el('h2', '', real ? T.site_ok : T.site_bad), el('p', '', real ? T.site_ok_p : T.site_bad_p), ...(real ? [] : [letters(T.site_now, location.hostname, REAL)]), letters(T.site_real, REAL, REAL));
    const foil = real ? holo({}) : null;
    if (foil) card.append(foil);
    card.append(main); out.replaceChildren(card);
    if (foil) window.PomoHolo.start(foil);
  }

  let turn = 0, who; // who: чей аккаунт открыт, null без входа
  async function check(raw) {
    // тире из писем бывают длинными, а буквы O, I и L в кодах не встречаются: это 0 и 1
    let q = raw.trim().toUpperCase().replace(/[‐-―−\s]+/g, '-');
    const m = q.replace(/-/g, '').match(/^(MAIL|POMO)([0-9A-Z]{12})$/);
    if (m) q = [m[1], ...m[2].replace(/O/g, '0').replace(/[IL]/g, '1').match(/.{4}/g)].join('-');
    if (!q) return input.focus();
    setCode(q); history.replaceState(null, '', '#' + encodeURIComponent(q));
    const my = ++turn;
    out.replaceChildren(el('p', 'small', T.loading));
    who = (await sb.auth.getSession()).data.session?.user.id || null;
    const { data, error } = await sb.rpc('verify_code', { p_code: q });
    if (my !== turn) return;
    if (error || !data) return out.replaceChildren(el('p', 'msg', T.err));
    show(data, who);
  }
  $('v-form').addEventListener('submit', (e) => { e.preventDefault(); check(input.value); });
  const fromHash = () => { let c = ''; try { c = decodeURIComponent(location.hash.slice(1)); } catch (_) { /* испорченный адрес */ } if (c === 'SITE') showSite(); else if (c && c !== input.value) check(c); };
  addEventListener('hashchange', fromHash); fromHash();
  // вошли или вышли в соседней вкладке: проверяем тот же код заново
  sb.auth.onAuthStateChange((_, s) => { if (who !== undefined && input.value && (s?.user.id || null) !== who) { setTimeout(() => check(input.value)); } });
})();
