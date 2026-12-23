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

  let linkShown = false;
  async function accountView(session, recovery, confirmed) {
    const uid = session.user.id;
    const [{ data: prof }, { data: owned }, devRes] = await Promise.all([
      sb.from('profiles').select('nickname, lang').eq('id', uid).maybeSingle(),
      sb.from('ownership').select('how, since, pomogashki(id, birth_id, collection_id, name, skin_id, tier)').order('since'),
      sb.from('devices').select('id, name, last_seen, active_pomogashka_id').order('created_at'),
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
      if (!MENU.some(([m]) => m === id) && id !== 'link' && id !== 'pet') id = 'home';
      if (!st.prof.nickname) id = 'home';
      else if (id !== 'link' && localStorage.getItem('pomo-link') && !linkShown) { location.hash = '#/link/' + localStorage.getItem('pomo-link'); return; }
      if (id === 'link') linkShown = true;
      nav.querySelectorAll('.acc-link').forEach((a) => a.toggleAttribute('aria-current', a.dataset.id === (id === 'pet' ? 'my' : id)));
      const cur = nav.querySelector('[aria-current]'); if (cur && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: cur.offsetLeft - 8, behavior: 'smooth' });
      content.replaceChildren(...VIEWS[id](st));
      // компьютер ждёт подтверждения, а человек ушёл в другой раздел: напоминаем сверху на любой странице
      const pending = localStorage.getItem('pomo-link');
      if (pending && id !== 'link') content.prepend(h('div.link-pending', { role: 'status' }, h('span', {}, T.link_pending), h('a.btn.primary', { href: '#/link/' + pending }, T.link_btn)));
      if (id === 'settings' && recovery) { const pp = content.querySelector('#password'); if (pp) { pp.classList.add('hl'); pp.querySelector('input').focus(); } recovery = false; }
    };
    window.addEventListener('hashchange', show);
    if (recovery) history.replaceState(null, '', '#/settings');
    if (confirmed) content.dataset.confirmed = '1';
    show();
  }

  const hello = (st) => h('h1', {}, T.hello, ' ', h('span.nick', {}, st.prof.nickname || st.session.user.email.split('@')[0]));
  const petHref = (p) => `#/pet/${encodeURIComponent(p.birth_id)}`;
  const devsWith = (st, p) => st.devs.filter((d) => d.active_pomogashka_id === p.id);
  const card = (r, st) => {
    const p = r.pomogashki, mini = h('div.mini', { 'data-skin': p.skin_id }), on = devsWith(st, p);
    drawMini(mini, p.skin_id);
    return h('a.char.pet-link', { 'data-skin': p.skin_id, href: petHref(p) }, mini,
      h('div.plate', {}, h('b', {}, p.name), h('span', {}, `${T.birth} ${p.birth_id}`)),
      on.length ? h('span.on-pc', {}, T.pet_on.replace('{pc}', on.map((d) => d.name || 'PC').join(', '))) : null,
      h('span.btn.ghost.pet-open', {}, T.pet_open));
  };

  // ---------- карточка своей помогашки: #/pet/<№ рождения> ----------
  let catalog = null;
  const loadCatalog = () => (catalog = catalog || fetch(`${S.root}store/catalog.json${V}`)
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(() => { catalog = null; return []; }));
  const C = T.card, EN = S.lang === 'en';
  const tr = (x, g) => (C.tr && C.tr[x]) || (EN ? x : PomoGender.word(x, g)); // по-русски слова в роде помогашки

  // Как характер виден на компьютере. Формулы те же, что в программе (renderer.js: focusAt, tiredAfterMin, phraseEveryMin;
  // moods.js: TEMPER_THRESH). Меняешь там — поменяй и здесь.
  const TEMP = { 'Холерик': ['choleric', 0.75, 0.9], 'Сангвиник': ['sanguine', 1, 1], 'Флегматик': ['phlegmatic', 1.25, 1.2], 'Меланхолик': ['melancholic', 1, 1] };
  const lerp = (v, a, b) => a + ((Math.max(1, Math.min(10, v)) - 1) / 9) * (b - a);
  function habits(it) {
    const [, focus, tired] = TEMP[it.temp] || TEMP['Сангвиник'], x = it.scales;
    return [
      ['h_focus', Math.max(5, Math.round(lerp(x.work, 16, 8) * focus))],
      ['h_tired', Math.round(60 * lerp(x.stamina, 0.75, 1.33) * tired)],
      ['h_talk', Math.round(lerp(x.talk, 15, 4))],
    ].map(([k, n]) => h('li', {}, h('b', {}, T.pet_min.replace('{n}', n)), h('span', {}, T[k])));
  }

  // живой просмотр: повторяет клавиатуру и мышку, показывает настроения по кнопкам
  const FACES = { work: ['eyesOpen', 'mouthHappy'], joy: ['eyesSparkle', 'mouthOpen'], chill: ['eyesChill', 'mouthSmile'], sleep: ['eyesClosed', 'mouthSmile'] };
  async function petStage(stage, moods, p) {
    const base = skinBase(p.skin_id);
    let m; try { m = await fetch(`${base}skin.json${V}`).then((r) => r.json()); } catch (_) { return; }
    const L = m.layers, el = {};
    const mouse = m.mouseHand || 'right'; // какой лапкой держит мышку
    const add = (k) => { if (L[k] && !el[k]) { el[k] = h('img', { alt: '', src: `${base}${L[k]}${V}` }); stage.append(el[k]); } };
    ['body', 'swayLockL', 'swayLockR', ...Object.values(FACES).map((f) => f[1]), ...Object.values(FACES).map((f) => f[0]), 'drink', 'desk', 'mouse', 'pawLeftUp', 'pawLeftDown', 'pawRightUp', 'pawRightDown', 'pawMouse'].forEach(add);
    const vis = (k, on) => { if (el[k]) el[k].style.opacity = on ? 1 : 0; };
    const typing = mouse === 'left' ? ['Right'] : ['Left'], S1 = { mood: 'work', blink: false };
    if (!el.pawMouse) typing.splice(0, 1, 'Left', 'Right');
    const face = () => {
      const [eye, mouth] = FACES[S1.mood];
      for (const [e, mo] of Object.values(FACES)) { vis(e, false); vis(mo, false); }
      vis(S1.blink || !el[eye] ? (S1.blink ? 'eyesClosed' : 'eyesOpen') : eye, true);
      vis(el[mouth] ? mouth : 'mouthHappy', true);
    };
    const paw = (side, down) => { vis(`paw${side}Up`, !down); vis(`paw${side}Down`, down); };
    ['Left', 'Right'].forEach((x) => { if (typing.includes(x)) paw(x, false); else { vis(`paw${x}Up`, false); vis(`paw${x}Down`, false); } });
    face();
    const setMood = (k) => { S1.mood = k; face(); moods.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === k))); };
    moods.replaceChildren(...Object.keys(FACES).filter((k) => el[FACES[k][0]]).map((k) => h('button', { type: 'button', 'data-m': k, 'aria-pressed': String(k === 'work'), onclick: () => setMood(k) }, T['mood_' + k])));
    let turn = 0;
    const tap = () => { const side = typing[turn++ % typing.length]; paw(side, true); setTimeout(() => paw(side, false), 110); };
    const onKey = (e) => { if (!stage.isConnected) return removeEventListener('keydown', onKey); if (!e.repeat) tap(); };
    addEventListener('keydown', onKey);
    stage.addEventListener('click', () => { const was = S1.mood; setMood('joy'); setTimeout(() => { if (S1.mood === 'joy') setMood(was === 'joy' ? 'work' : was); }, 1100); });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      if (!stage.isConnected) return clearInterval(timer);
      if (S1.mood === 'sleep') return;
      S1.blink = true; face(); setTimeout(() => { S1.blink = false; face(); }, 140);
    }, 3400);
  }

  // «Использовать»: сажает помогашку на компьютер; несколько компьютеров — спрашиваем какой, ни одного — шаги установки
  function useBox(st, r) {
    const p = r.pomogashki, box = h('div.pet-use'), out = msg();
    const free = p.tier === 'base' && (r.how === 'free' || r.how === 'claimed');
    let open = false;
    const put = async (d, btn) => {
      say(out, ''); busy(btn, true);
      const { data, error } = await sb.rpc('site_set_active', { p_device: d.id, p_pomogashka: p.id });
      busy(btn, false);
      if (error) return say(out, T.use_err, 'bad');
      st.devs = data; open = false; render();
      say(out, T.use_ok.replace('{name}', p.name).replace('{pc}', d.name || 'PC'), 'ok');
    };
    const render = () => {
      const on = devsWith(st, p), one = st.devs.length === 1 ? st.devs[0] : null;
      const status = on.length ? h('p.on-pc', {}, T.pet_on.replace('{pc}', on.map((d) => d.name || 'PC').join(', '))) : null;
      const allOn = st.devs.length && on.length === st.devs.length;
      const main = allOn ? null : h('button.btn.primary', { type: 'button', 'aria-expanded': one ? null : String(open),
        onclick: (e) => { if (one) return put(one, e.currentTarget); open = !open; render(); } }, !on.length ? T.use : free ? T.use_move : T.use_more);
      const list = open && st.devs.length > 1 ? h('ul.use-list', {}, st.devs.map((d) => {
        const now = st.owned.find((x) => x.pomogashki.id === d.active_pomogashka_id);
        return h('li', {}, h('span', {}, h('b', {}, d.name || 'PC'), h('small', {}, now ? T.use_now.replace('{name}', now.pomogashki.name) : T.use_empty)),
          d.active_pomogashka_id === p.id ? h('span.small', {}, '✓') : h('button.btn.ghost', { type: 'button', onclick: (e) => put(d, e.currentTarget) }, T.use_here));
      })) : null;
      const steps = open && !st.devs.length ? h('div.use-steps', {}, h('b', {}, T.inst_title),
        h('ol', {}, h('li', {}, T.inst_1), h('li', {}, T.inst_2), h('li', {}, T.inst_3.replace('{name}', p.name))),
        h('a.btn.ghost', { href: T.inst_dl_url }, T.inst_btn)) : null;
      const moving = free && on.length && st.devs.length > 1 ? h('p.small', {}, T.use_free.replace('{pc}', on[0].name || 'PC')) : null;
      box.replaceChildren(...[status, main, moving, list, steps, out].filter(Boolean));
    };
    render();
    return box;
  }

  function petView(st) {
    const id = decodeURIComponent((location.hash.match(/^#\/pet\/([^/]+)/) || [])[1] || '');
    const r = st.owned.find((x) => x.pomogashki.birth_id === id);
    const back = h('a.pet-back', { href: '#/my' }, '← ', T.m_my);
    if (!r) return [back, h('h1', {}, T.m_my), h('p.empty', {}, T.pet_none)];
    const p = r.pomogashki, tier = p.tier === 'founder' ? 'dev' : p.tier;
    const stage = h('div.d-pet', { 'data-tier': tier, title: T.pet_tap }), moods = h('div.pet-moods', { role: 'group', 'aria-label': T.pet_moods });
    petStage(stage, moods, p);
    const since = r.since ? new Date(r.since).toLocaleDateString(S.lang, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    const name = h('h1', {}, p.name), sub = h('div'), body = h('div.pet-body');
    const dl = (rows) => h('dl.facts', {}, rows.filter(([, v]) => v).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));
    const block = (title, ...kids) => h('section.pet-block', {}, h('h2', {}, title), ...kids);
    const passport = (it) => block(T.pet_pass, dl([[C.birth, p.birth_id], [C.cid, p.collection_id], [C.intel, it && C['intel_' + it.intel]], [T.pet_since, since]]), h('p.small', {}, T.cert_pending));
    body.append(h('p.small', {}, T.loading));
    loadCatalog().then((all) => {
      const it = all.find((x) => x.bid === p.birth_id) || all.find((x) => x.cid === p.collection_id);
      if (!it) return body.replaceChildren(h('p.empty', {}, T.pet_no_traits), passport(null));
      if (EN && it.name_en) name.textContent = it.name_en;
      const title = EN ? it.title_en : it.title, g = PomoGender.genderOf(it.skin, it.name);
      sub.append(...[title ? h('p.d-title', {}, title) : null, h('p.chips', {}, h('i', {}, tr(it.age, g)), h('i', {}, tr(it.temp, g)), it.talents.map((x) => h('i', {}, tr(x, g))))].filter(Boolean));
      const temp = (TEMP[it.temp] || [])[0];
      body.replaceChildren(...[
        block(C.char_h, temp ? h('p', {}, h('b', {}, tr(it.temp, g)), '. ', T['temp_' + temp]) : null,
          h('ul.scales', {}, Object.entries(it.scales).map(([k, v]) => h('li', {}, h('span', {}, C['s_' + k]),
            h('span.sc', { role: 'img', 'aria-label': `${v}/10` }, Array.from({ length: 10 }, (_, i) => h('i', { class: i < v ? 'on' : '' }))), h('b', {}, String(v)))))),
        // у DEV-оригиналов характер в программе задан отдельно, поэтому цифры из паспорта тут не показываем
        tier === 'dev' ? null : block(T.pet_habits, h('ul.habits', {}, habits(it))),
        // причуды, еда и внешность пока только на русском, как в магазине
        EN ? null : block(T.pet_traits, dl([[C.quirks, it.quirks.map((x) => tr(x, g)).join(' · ')], [C.food, it.food], [C.drink, it.drink], [C.allergy, it.allergy || C.none]])),
        EN ? null : block(C.look_h, dl(Object.entries(it.look))),
        passport(it),
      ].filter(Boolean));
    });
    return [back, h('div.pet-top', {},
      h('div', {}, stage, moods),
      h('div.pet-head', {}, h('span.d-tier', { 'data-tier': tier }, C['t_' + tier] || tier), name, sub, useBox(st, r))), body];
  }

  // как поселить свою помогашку на компьютере (пока к аккаунту не подключён ни один ПК)
  const installBox = (st) => (st.owned.length && !st.devs.length ? h('div.panel.install-box', {},
    h('h2', {}, T.inst_title),
    h('ol', {}, h('li', {}, T.inst_1), h('li', {}, T.inst_2), h('li', {}, T.inst_3.replace('{name}', st.owned[0].pomogashki.name))),
    h('a.btn.primary', { href: T.inst_dl_url }, T.inst_btn)) : '');

  const VIEWS = {
    // вход в приложении: приложение открывает /account/#/link/КОД, человек подтверждает
    link: () => {
      const code = ((location.hash.match(/^#\/link\/([A-Z0-9-]{9})/i) || [])[1] || '').toUpperCase();
      // код держим, пока вход не подтверждён или код не устарел: человек может уйти в другой раздел и вернуться
      if (code) localStorage.setItem('pomo-link', code);
      const done = () => localStorage.removeItem('pomo-link');
      const out = h('div.panel.link-box', {}, h('p', {}, T.loading));
      (async () => {
        const fail = (msg, extra) => out.replaceChildren(h('p.err', { role: 'alert' }, msg), extra || '');
        if (!code) { done(); return fail(T.link_expired); }
        const { data, error } = await sb.rpc('app_link_info', { p_code: code });
        if (error || !data || data.status === 'expired') { done(); return fail(T.link_expired); }
        if (data.status === 'approved') { done(); return out.replaceChildren(h('p.done', { role: 'status' }, T.link_ok)); }
        const btn = h('button.btn.primary', { type: 'button' }, T.link_btn);
        btn.onclick = async () => {
          busy(btn, true);
          const { error: e } = await sb.rpc('app_link_confirm', { p_code: code });
          if (!e) { done(); return out.replaceChildren(h('p.done', { role: 'status' }, T.link_ok)); }
          busy(btn, false);
          if (/device_limit/.test(e.message)) return fail(T.link_limit, h('a.btn.ghost', { href: '#/devices', onclick: () => localStorage.setItem('pomo-link', code) }, T.m_devices));
          if (/expired/.test(e.message)) done();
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
      out.push(installBox(st));
      if (st.owned.length) out.push(h('div.my-list.compact', {}, st.owned.slice(0, 3).map((r) => card(r, st))));
      return out;
    },
    my: (st) => [h('h1', {}, T.m_my), installBox(st), st.owned.length ? h('div.my-list', {}, st.owned.map((r) => card(r, st))) : h('p.empty', {}, T.none)],
    pet: petView,
    world: (st) => {
      const box = h('div.world');
      const pets = st.owned.map((r) => ({ id: r.pomogashki.id || r.pomogashki.birth_id, name: r.pomogashki.name, birth_id: r.pomogashki.birth_id, skin_id: r.pomogashki.skin_id, tier: r.pomogashki.tier }));
      const guest = !pets.length;
      if (guest) pets.push({ id: 'guest', name: S.lang === 'en' ? 'Mika' : 'Мика', birth_id: '26-12-13-A002', skin_id: 'mika' });
      window.PomoWorld.render(box, { root: S.root, v: S.v, T, pets, guest, storeUrl: `${S.root}${S.home}store/` });
      return [box];
    },
    store: () => [h('h1', {}, T.m_store), h('div.panel.hl', {}, h('p', {}, T.store_p), h('a.btn.primary', { href: `${S.root}${S.home}store/` }, T.store_go))],
    certs: (st) => {
      const list = h('div', {}, h('p.small', {}, T.loading));
      sb.rpc('my_certificates').then(({ data, error }) => {
        if (error) return list.replaceChildren(h('p.empty', {}, T.err_generic));
        const rows = data.map((c) => [c, st.owned.find((r) => r.pomogashki.id === c.pomogashka_id)]).filter(([, r]) => r);
        list.replaceChildren(h('ul.cert-list', {}, rows.map(([c, { pomogashki: p }]) => {
          const mail = h('button.link', { type: 'button', onclick: async () => {
            mail.disabled = true;
            const { data: ok } = await sb.rpc('cert_resend', { p_code: c.code });
            mail.replaceWith(h('small', { role: 'status' }, ok === 'ok' ? T.cert_sent : ok === 'wait' ? T.cert_wait : T.err_generic));
          } }, T.cert_mail);
          return h('li', {}, h('b', {}, p.name), h('span', {}, p.birth_id), h('span', {}, p.collection_id || '—'),
            h('div.cert-act', {}, h('code', {}, c.code), h('a', { href: `${S.root}${S.home}verify/#${c.code}` }, T.cert_open), mail));
        })));
      });
      return [h('h1', {}, T.m_certs), h('p', {}, T.certs_p), list];
    },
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
      // запасной путь: ввести код из приложения вручную, если вкладка с подтверждением потерялась
      const ci = h('input', { type: 'text', maxlength: 9, placeholder: 'ABCD-EFGH', autocomplete: 'off', spellcheck: 'false', 'aria-label': T.link_code });
      const manual = h('section.panel.link-manual', {}, h('h2', {}, T.link_manual_t), h('p.small', {}, T.link_manual_p),
        h('form.form.row', { onsubmit: (e) => {
          e.preventDefault();
          let c = ci.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
          if (c.length !== 8) return ci.focus();
          location.hash = '#/link/' + c.slice(0, 4) + '-' + c.slice(4);
        } }, ci, h('button.btn.primary', { type: 'submit' }, T.link_manual_btn)));
      // обратный путь: PIN для программы, если браузер открылся не тот (человек уже вошёл здесь)
      const pinOut = h('div.pin-out');
      const pinBtn = h('button.btn.primary', { type: 'button', onclick: async () => {
        busy(pinBtn, true);
        const { data, error } = await sb.rpc('site_pin_create');
        busy(pinBtn, false);
        if (error) return pinOut.replaceChildren(h('p.err', { role: 'alert' }, /too_many/.test(error.message) ? T.pin_many : T.err_generic));
        const left = h('small', {});
        const tick = () => { const s = Math.max(0, Math.round((new Date(data.expires_at) - Date.now()) / 1000)); left.textContent = s ? T.pin_left.replace('{m}', String(Math.floor(s / 60))).replace('{s}', String(s % 60).padStart(2, '0')) : T.pin_gone; if (!s) clearInterval(iv); };
        const iv = setInterval(tick, 1000); tick();
        pinOut.replaceChildren(h('p.pin-big', { 'aria-live': 'polite' }, data.pin), left);
      } }, T.pin_btn);
      const pinBox = h('section.panel.pin-site', {}, h('h2', {}, T.pin_t), h('p.small', {}, T.pin_p), pinBtn, pinOut);
      return [h('h1', {}, T.devices), h('p.small', {}, T.devices_hint), devs, pinBox, manual];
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
  const skinBase = (id) => (/^(mik|plm)-s\d+-/.test(id) ? `${S.root}store/skins/${id}/` : `${S.root}skins/${id}/`);
  async function drawMini(el, id) {
    try {
      const base = skinBase(id);
      const m = await fetch(`${base}skin.json${V}`).then((r) => r.json());
      for (const k of PREVIEW) if (m.layers[k]) el.append(h('img', { alt: '', src: `${base}${m.layers[k]}${V}` }));
    } catch (_) { /* нет такого скина на сайте — оставляем пустую плашку */ }
  }

  // ---------- старт ----------
  let recovery = /type=recovery/.test(HASH);
  let confirmed = /type=(signup|email)/.test(HASH);
  // ссылка из нашего письма: #/confirm/<тип>/<token_hash> (supabase/functions/mailer/mail.js)
  const fromMail = HASH.match(/^#\/confirm\/(signup|recovery|magiclink|invite|email_change|email)\/([\w-]+)/);
  const entry = async () => {
    if (!fromMail) return;
    history.replaceState(null, '', location.pathname);
    const { error } = await sb.auth.verifyOtp({ type: fromMail[1], token_hash: fromMail[2] });
    if (error) return sessionStorage.setItem('pomo-bad-link', '1');
    if (fromMail[1] === 'recovery') recovery = true;
    if (fromMail[1] === 'signup') confirmed = true;
  };
  sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') recovery = true; });
  { const m = HASH.match(/^#\/link\/([A-Z0-9-]{9})/i); if (m) localStorage.setItem('pomo-link', m[1].toUpperCase()); }
  entry().then(() => sb.auth.getSession()).then(({ data: { session } }) => {
    if (S.page === 'login') {
      if (session) return location.replace(url('account'));
      loginView();
      if (sessionStorage.getItem('pomo-bad-link')) { sessionStorage.removeItem('pomo-bad-link'); box.querySelector('h1').after(h('p.msg', { role: 'alert', 'data-kind': 'bad' }, T.bad_link)); }
      return;
    }
    if (!session) return location.replace(url('login'));
    { const back = localStorage.getItem('pomo-return'); if (back && !localStorage.getItem('pomo-link')) { localStorage.removeItem('pomo-return'); return location.replace(back); } }
    if (/access_token|error=|type=/.test(location.hash)) history.replaceState(null, '', location.pathname);
    accountView(session, recovery, confirmed);
  });
})();
