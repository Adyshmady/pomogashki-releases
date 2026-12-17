// Вход, регистрация и личный кабинет (Supabase Auth). Ключ ниже — публичный (publishable),
// доступ к данным ограничен правилами RLS в базе.
(() => {
  const S = window.SITE, T = window.T;
  const HASH = location.hash; // читаем до того, как Supabase очистит адрес
  const sb = supabase.createClient('https://fymylwjwwxvjqliqufkl.supabase.co', 'sb_publishable_JneJiNPcstQNsGfWHTkj6Q_-J_vx991');
  const box = document.getElementById('auth');
  const url = (page) => new URL(`${S.root}${S.home}${page}/`, location.href).href;
  const NICK = /^[A-Za-z0-9_.\-А-Яа-яЁё]{3,20}$/;
  const V = `?v=${S.v}`;

  // крошечный помощник для разметки: h('p.small', {}, 'текст')
  function h(tag, attrs = {}, ...kids) {
    const [name, ...cls] = tag.split('.');
    const el = document.createElement(name || 'div');
    if (cls.length) el.className = cls.join(' ');
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else if (v !== false && v != null) el.setAttribute(k, v);
    }
    for (const kid of kids.flat()) if (kid != null) el.append(kid);
    return el;
  }
  const field = (label, input, hint) => h('label.field', {}, h('span', {}, label), input, hint || null);
  const msg = () => h('p.msg', { role: 'status' });
  const say = (el, text, kind = '') => { el.textContent = text || ''; el.dataset.kind = kind; };
  const busy = (btn, on) => { btn.disabled = on; btn.classList.toggle('busy', on); };

  // ---------- вход / регистрация ----------
  function loginView(mode = 'in') {
    box.replaceChildren();
    const tabs = h('div.tabs', { role: 'tablist' },
      ['in', 'up'].map((m) => h('button.tab', { type: 'button', role: 'tab', 'aria-selected': String(m === mode), onclick: () => loginView(m) }, T['tab_' + m])));

    const email = h('input', { type: 'email', name: 'email', autocomplete: 'email', required: true });
    const pass = h('input', { type: 'password', name: 'password', minlength: 8, required: true, autocomplete: mode === 'up' ? 'new-password' : 'current-password' });
    const out = msg();
    const submit = h('button.btn.primary', { type: 'submit' }, T[mode === 'up' ? 'btn_up' : 'btn_in']);

    let nick, nickNote, nickOk = false;
    if (mode === 'up') {
      nickNote = h('small.note', {}, T.nick_hint);
      nick = h('input', { type: 'text', name: 'nickname', autocomplete: 'nickname', required: true, maxlength: 20, spellcheck: 'false' });
      let timer, seq = 0;
      nick.addEventListener('input', () => {
        nickOk = false; clearTimeout(timer);
        const v = nick.value.trim();
        if (!v) return say(nickNote, T.nick_hint);
        if (!NICK.test(v)) return say(nickNote, T.nick_bad, 'bad');
        const my = ++seq;
        timer = setTimeout(async () => {
          const { data, error } = await sb.rpc('nickname_available', { nick: v });
          if (my !== seq) return;
          if (error) return say(nickNote, T.err_generic, 'bad');
          nickOk = !!data; say(nickNote, data ? T.nick_free : T.nick_taken, data ? 'ok' : 'bad');
        }, 350);
      });
    }

    const form = h('form.form', { novalidate: true, onsubmit: async (e) => {
      e.preventDefault(); say(out, '');
      if (mode === 'up' && !nickOk) { nick.focus(); return say(out, NICK.test(nick.value.trim()) ? T.nick_taken : T.nick_bad, 'bad'); }
      if (!email.checkValidity()) { email.focus(); return say(out, T.err_generic, 'bad'); }
      if (pass.value.length < 8) { pass.focus(); return say(out, T.pass_hint, 'bad'); }
      busy(submit, true);
      try {
        if (mode === 'up') {
          const { data, error } = await sb.auth.signUp({ email: email.value.trim(), password: pass.value,
            options: { data: { nickname: nick.value.trim(), lang: S.lang }, emailRedirectTo: url('account') } });
          if (error) return say(out, /registered|exists/i.test(error.message) ? T.err_exists : T.err_generic, 'bad');
          if (data.user && data.user.identities && data.user.identities.length === 0) return say(out, T.err_exists, 'bad');
          if (data.session) return location.replace(url('account'));
          form.replaceWith(h('p.done', {}, T.check_mail));
        } else {
          const { error } = await sb.auth.signInWithPassword({ email: email.value.trim(), password: pass.value });
          if (error) return say(out, error.code === 'email_not_confirmed' ? T.check_mail : (error.code === 'invalid_credentials' ? T.err_login : T.err_generic), 'bad');
          location.replace(url('account'));
        }
      } finally { busy(submit, false); }
    } },
      mode === 'up' ? field(T.nick, nick, nickNote) : null,
      field(T.email, email),
      field(T.pass, pass, mode === 'up' ? h('small.note', {}, T.pass_hint) : null),
      submit, out);

    const forgot = mode === 'in' ? h('button.link', { type: 'button', onclick: async () => {
      if (!email.checkValidity() || !email.value) { email.focus(); return say(out, T.email, 'bad'); }
      await sb.auth.resetPasswordForEmail(email.value.trim(), { redirectTo: url('account') });
      say(out, T.reset_sent, 'ok');
    } }, T.forgot) : null;

    const google = h('button.btn.google', { type: 'button', onclick: () =>
      sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: url('account') } }) },
      h('span.g', { 'aria-hidden': 'true' }, 'G'), T.google);

    box.append(...[h('h1', {}, T[mode === 'up' ? 'tab_up' : 'title_login']), tabs, google, h('p.or', {}, h('span', {}, T.or)), form, forgot].filter(Boolean));
    (mode === 'up' ? nick : email).focus({ preventScroll: true });
  }

  // ---------- личный кабинет ----------
  // ---------- личный кабинет: меню справа и разделы ----------
  const MENU = [
    ['home', '⌂'], ['my', '★'], ['world', '◍'], ['store', '◈'], ['certs', '✓'], ['devices', '▭'], ['settings', '⚙'],
  ];
  const SOON = {};

  async function accountView(session, recovery, confirmed) {
    const uid = session.user.id;
    const [{ data: prof }, { data: owned }, devRes] = await Promise.all([
      sb.from('profiles').select('nickname, lang').eq('id', uid).maybeSingle(),
      sb.from('ownership').select('how, since, pomogashki(id, birth_id, collection_id, name, skin_id, tier)').order('since'),
      sb.from('devices').select('id, name, last_seen').order('created_at'),
    ]);
    const st = { session, prof: prof || {}, owned: (owned || []).filter((r) => r.pomogashki), devs: devRes.data || [] };
    box.replaceChildren();
    box.classList.add('acc');
    const content = h('div.acc-main');
    const nav = h('nav.acc-nav', { 'aria-label': T.title_account },
      MENU.map(([id, ic]) => h('a.acc-link', { href: `#/${id}`, 'data-id': id },
        h('span.ic', { 'aria-hidden': 'true' }, ic), h('span', {}, T['m_' + id]), SOON[id] ? h('small.soon-dot', {}, T.soon) : null)));
    box.append(nav, content);

    const show = () => {
      let id = (location.hash.match(/^#\/(\w+)/) || [])[1];
      if (!MENU.some(([m]) => m === id) && id !== 'link') id = 'home';
      if (!st.prof.nickname) id = 'home';
      else if (id !== 'link' && localStorage.getItem('pomo-link')) { location.hash = '#/link/' + localStorage.getItem('pomo-link'); return; }
      nav.querySelectorAll('.acc-link').forEach((a) => a.toggleAttribute('aria-current', a.dataset.id === id));
      const cur = nav.querySelector('[aria-current]'); if (cur && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: cur.offsetLeft - 8, behavior: 'smooth' });
      content.replaceChildren(...VIEWS[id](st));
      if (id === 'settings' && recovery) { const pp = content.querySelector('#password'); if (pp) { pp.classList.add('hl'); pp.querySelector('input').focus(); } recovery = false; }
    };
    window.addEventListener('hashchange', show);
    if (recovery) history.replaceState(null, '', '#/settings');
    if (confirmed) content.dataset.confirmed = '1';
    show();
  }

  const hello = (st) => h('h1', {}, T.hello, ' ', h('span.nick', {}, st.prof.nickname || st.session.user.email.split('@')[0]));
  const card = (r) => {
    const p = r.pomogashki, mini = h('div.mini', { 'data-skin': p.skin_id });
    drawMini(mini, p.skin_id);
    return h('article.char', { 'data-skin': p.skin_id }, mini, h('div.plate', {}, h('b', {}, p.name), h('span', {}, `${T.birth} ${p.birth_id}`)));
  };
  const soonBox = (text, cta) => h('div.soon-box', {}, h('span.tag', {}, T.soon), h('p', {}, text), cta || null);

  const VIEWS = {
    // вход в приложении: приложение открывает /account/#/link/КОД, человек подтверждает
    link: () => {
      const code = ((location.hash.match(/^#\/link\/([A-Z0-9-]{9})/i) || [])[1] || '').toUpperCase();
      localStorage.removeItem('pomo-link');
      const out = h('div.panel.link-box', {}, h('p', {}, T.loading));
      (async () => {
        const fail = (msg, extra) => out.replaceChildren(h('p.err', { role: 'alert' }, msg), extra || '');
        if (!code) return fail(T.link_expired);
        const { data, error } = await sb.rpc('app_link_info', { p_code: code });
        if (error || !data || data.status === 'expired') return fail(T.link_expired);
        if (data.status === 'approved') return out.replaceChildren(h('p.done', { role: 'status' }, T.link_ok));
        const btn = h('button.btn.primary', { type: 'button' }, T.link_btn);
        btn.onclick = async () => {
          busy(btn, true);
          const { error: e } = await sb.rpc('app_link_confirm', { p_code: code });
          if (!e) return out.replaceChildren(h('p.done', { role: 'status' }, T.link_ok));
          busy(btn, false);
          if (/device_limit/.test(e.message)) return fail(T.link_limit, h('a.btn.ghost', { href: '#/devices', onclick: () => localStorage.setItem('pomo-link', code) }, T.m_devices));
          fail(/expired/.test(e.message) ? T.link_expired : T.err_generic);
        };
        out.replaceChildren(h('p.small', {}, `${T.link_code}: `, h('b.code', {}, code)),
          h('p', {}, T.link_q.replace('{name}', data.device_name)), data.known ? h('p.small', {}, T.link_known) : '', btn);
      })();
      return [h('h1', {}, T.link_title), out];
    },
    home: (st) => {
      const out = [hello(st)];
      if (document.querySelector('.acc-main[data-confirmed]')) out.push(h('p.done.welcome', { role: 'status' }, T.confirmed));
      if (!st.prof.nickname) { out.push(nickForm()); return out; }
      out.push(h('p.lead-s', {}, T.home_p));
      out.push(h('div.stats', {},
        h('a.stat', { href: '#/my' }, h('b', {}, String(st.owned.length)), h('span', {}, T.stat_pomo)),
        h('a.stat', { href: '#/devices' }, h('b', {}, `${st.devs.length}/${Math.max(3, st.owned.length)}`), h('span', {}, T.stat_pc)),
        h('a.stat', { href: '#/certs' }, h('b', {}, '—'), h('span', {}, T.m_certs))));
      if (st.owned.length) out.push(h('div.my-list.compact', {}, st.owned.slice(0, 3).map(card)));
      return out;
    },
    my: (st) => [h('h1', {}, T.m_my), st.owned.length ? h('div.my-list', {}, st.owned.map(card)) : h('p.empty', {}, T.none)],
    world: (st) => {
      const box = h('div.world');
      const pets = st.owned.map((r) => ({ id: r.pomogashki.id || r.pomogashki.birth_id, name: r.pomogashki.name, birth_id: r.pomogashki.birth_id, skin_id: r.pomogashki.skin_id, tier: r.pomogashki.tier }));
      const guest = !pets.length;
      if (guest) pets.push({ id: 'guest', name: S.lang === 'en' ? 'Mika' : 'Мика', birth_id: '26-12-13-A002', skin_id: 'mika' });
      window.PomoWorld.render(box, { root: S.root, v: S.v, T, pets, guest, storeUrl: `${S.root}${S.home}store/` });
      return [box];
    },
    store: () => [h('h1', {}, T.m_store), h('div.panel.hl', {}, h('p', {}, T.store_p), h('a.btn.primary', { href: `${S.root}${S.home}store/` }, T.store_go))],
    certs: (st) => [h('h1', {}, T.m_certs), soonBox(T.certs_p),
      st.owned.length ? h('ul.cert-list', {}, st.owned.map((r) => h('li', {}, h('b', {}, r.pomogashki.name),
        h('span', {}, r.pomogashki.birth_id), h('span', {}, r.pomogashki.collection_id || '—'), h('small', {}, T.cert_pending)))) : null],
    devices: (st) => {
      const devs = h('ul.devs');
      const render = () => {
        devs.replaceChildren();
        if (!st.devs.length) return devs.append(h('li.empty', {}, T.devices_none));
        for (const d of st.devs) {
          const seen = d.last_seen ? new Date(d.last_seen).toLocaleDateString(S.lang, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
          devs.append(h('li', {}, h('span', {}, h('b', {}, d.name || 'PC'), seen ? h('small', {}, ' · ' + seen) : null),
            h('button.btn.ghost', { type: 'button', onclick: async (e) => {
              busy(e.currentTarget, true); await sb.from('devices').delete().eq('id', d.id);
              st.devs = st.devs.filter((x) => x.id !== d.id); render();
            } }, T.remove)));
        }
      };
      render();
      return [h('h1', {}, T.devices), h('p.small', {}, T.devices_hint), devs];
    },
    settings: (st) => {
      const out = [h('h1', {}, T.m_settings)];
      out.push(h('section.panel', {}, h('h2', {}, T.nick), h('p.small', {}, `${T.nick_now} ${st.prof.nickname || '—'}`), nickForm(true)));
      const np = h('input', { type: 'password', minlength: 8, autocomplete: 'new-password', required: true });
      const pout = msg(); const pbtn = h('button.btn.ghost', { type: 'submit' }, T.set_pass);
      out.push(h('section.panel', { id: 'password' }, h('h2', {}, T.set_pass),
        h('form.form.row', { onsubmit: async (e) => {
          e.preventDefault();
          if (np.value.length < 8) return say(pout, T.pass_hint, 'bad');
          busy(pbtn, true); const { error } = await sb.auth.updateUser({ password: np.value }); busy(pbtn, false);
          if (error) return say(pout, T.err_generic, 'bad');
          np.value = ''; say(pout, T.pass_changed, 'ok');
        } }, field(T.new_pass, np, h('small.note', {}, T.pass_hint)), pbtn, pout)));
      out.push(h('section.panel', {}, h('h2', {}, T.lang),
        h('p', {}, h('a.btn.ghost', { href: `${S.root}${S.home === '' ? 'en/' : ''}account/` }, S.lang === 'ru' ? 'English' : 'Русский'))));
      out.push(h('section.panel', {}, h('p.small', {}, session_email(st)),
        h('button.btn.ghost', { type: 'button', onclick: async () => { await sb.auth.signOut(); location.replace(url('login')); } }, T.logout)));
      return out;
    },
  };
  const session_email = (st) => st.session.user.email;

  function nickForm(change) {
    const inp = h('input', { type: 'text', maxlength: 20, required: true, autocomplete: 'nickname', spellcheck: 'false' });
    const out = msg();
    const btn = h('button.btn.primary', { type: 'submit' }, T.save);
    const form = h('form.form.row', { onsubmit: async (e) => {
      e.preventDefault();
      const v = inp.value.trim();
      if (!NICK.test(v)) return say(out, T.nick_bad, 'bad');
      busy(btn, true);
      const { data: free } = await sb.rpc('nickname_available', { nick: v });
      if (!free) { busy(btn, false); return say(out, T.nick_taken, 'bad'); }
      const { data: s } = await sb.auth.getSession();
      const { error } = await sb.from('profiles').update({ nickname: v }).eq('id', s.session.user.id);
      busy(btn, false);
      if (error) return say(out, error.code === '23505' ? T.nick_taken : T.err_generic, 'bad');
      say(out, T.saved, 'ok');
      setTimeout(() => location.reload(), 600);
    } }, field(T.nick, inp, h('small.note', {}, T.nick_hint)), btn, out);
    return change ? form : h('section.panel.hl', {}, h('p', {}, T.set_nick), form);
  }

  // слои превью — как на главной
  const PREVIEW = ['drink', 'body', 'eyesOpen', 'mouthHappy', 'desk', 'mouse', 'pawLeftUp', 'pawRightUp'];
  async function drawMini(el, id) {
    try {
      const base = /^(mik|plm)-s\d+-/.test(id) ? `${S.root}store/skins/${id}/` : `${S.root}skins/${id}/`;
      const m = await fetch(`${base}skin.json${V}`).then((r) => r.json());
      for (const k of PREVIEW) if (m.layers[k]) el.append(h('img', { alt: '', src: `${base}${m.layers[k]}${V}` }));
    } catch (_) { /* нет такого скина на сайте — оставляем пустую плашку */ }
  }

  // ---------- старт ----------
  let recovery = /type=recovery/.test(HASH);
  const confirmed = /type=(signup|email)/.test(HASH);
  sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') recovery = true; });
  { const m = HASH.match(/^#\/link\/([A-Z0-9-]{9})/i); if (m) localStorage.setItem('pomo-link', m[1].toUpperCase()); }
  sb.auth.getSession().then(({ data: { session } }) => {
    if (S.page === 'login') return session ? location.replace(url('account')) : loginView();
    if (!session) return location.replace(url('login'));
    { const back = localStorage.getItem('pomo-return'); if (back && !localStorage.getItem('pomo-link')) { localStorage.removeItem('pomo-return'); return location.replace(back); } }
    if (/access_token|error=|type=/.test(location.hash)) history.replaceState(null, '', location.pathname);
    accountView(session, recovery, confirmed);
  });
})();
