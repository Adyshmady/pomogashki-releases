// Проверка подлинности: код письма (MAIL-…), код сертификата (POMO-…) или номер рождения. Код можно передать в адресе: /verify/#КОД
(() => {
  const S = window.SITE, T = window.T;
  const sb = supabase.createClient('https://fymylwjwwxvjqliqufkl.supabase.co', 'sb_publishable_JneJiNPcstQNsGfWHTkj6Q_-J_vx991');
  const $ = (id) => document.getElementById(id), out = $('v-out'), input = $('v-code');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const date = (d, time) => new Date(d).toLocaleString(S.lang, { day: 'numeric', month: 'long', year: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}) });
  const THUMB = { mika: 'mik-s1-dev-01', pelmeshek: 'plm-s1-dev-01', niko: 'nik-s1-dev-01' };
  T.how.forEach((t) => $('v-how').append(el('li', '', t)));

  function facts(rows) {
    const dl = el('dl', 'facts');
    for (const [k, v] of rows) if (v) dl.append(el('dt', '', k), el('dd', '', v));
    return dl;
  }
  function extra(x) {
    const NS = 'http://www.w3.org/2000/svg', box = el('div', 'v-extra'), svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path'), text = el('div');
    svg.setAttribute('viewBox', '-0.8 -0.8 1.6 1.6'); svg.setAttribute('aria-hidden', 'true'); path.setAttribute('d', x.path); svg.append(path);
    text.append(el('h3', '', x.title), ...x.lines.map((l) => el('p', '', l)));
    box.append(svg, text); return box;
  }
  function holo(r) {
    const h = el('div', 'holo v-holo'), { dial = '', time = '', teeth = '' } = r.extra || {};
    Object.assign(h.dataset, { text: S.holo, dial, time, teeth });
    h.setAttribute('aria-hidden', 'true'); return h;
  }
  function thumb(r) {
    const i = el('img', 'v-pet'); i.alt = r.name; i.src = `${S.root}store/thumbs/${THUMB[r.skin_id] || r.skin_id}.webp?v=${S.v}`; i.onerror = () => i.remove(); return i;
  }

  function show(r) {
    const old = r.kind === 'cert' && !r.valid;
    const card = el('section', 'v-card'); card.dataset.state = r.kind === 'none' ? 'bad' : old || r.kind === 'birth' ? 'warn' : 'ok';
    const title = { mail: r.mine ? T.mail_mine : T.mail_ok, cert: old ? T.cert_old : r.mine ? T.cert_mine : T.cert_ok, birth: T.birth_ok, none: T.none }[r.kind];
    const note = { mail: T.mail_p, cert: old ? T.cert_old_p : T.cert_p, birth: T.birth_p, none: T.none_p }[r.kind];
    const main = el('div', 'v-main'); main.append(el('h2', '', title), el('p', '', note));
    if (r.kind === 'mail') main.append(facts([[T.to, r.to], [T.at, date(r.at, true)], [T.type, T.types[r.type] || T.types.other]]));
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

  let turn = 0;
  async function check(raw) {
    // тире из писем бывают длинными, а буквы O, I и L в кодах не встречаются: это 0 и 1
    let q = raw.trim().toUpperCase().replace(/[‐-―−\s]+/g, '-');
    const m = q.replace(/-/g, '').match(/^(MAIL|POMO)([0-9A-Z]{12})$/);
    if (m) q = [m[1], ...m[2].replace(/O/g, '0').replace(/[IL]/g, '1').match(/.{4}/g)].join('-');
    if (!q) return input.focus();
    input.value = q; history.replaceState(null, '', '#' + encodeURIComponent(q));
    const my = ++turn;
    out.replaceChildren(el('p', 'small', T.loading));
    const { data, error } = await sb.rpc('verify_code', { p_code: q });
    if (my !== turn) return;
    if (error || !data) return out.replaceChildren(el('p', 'msg', T.err));
    show(data);
  }
  $('v-form').addEventListener('submit', (e) => { e.preventDefault(); check(input.value); });
  const fromHash = () => { let c = ''; try { c = decodeURIComponent(location.hash.slice(1)); } catch (_) { /* испорченный адрес */ } if (c && c !== input.value) check(c); };
  addEventListener('hashchange', fromHash); fromHash();
})();
