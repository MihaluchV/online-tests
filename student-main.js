/* Онлайн-тести · сторінка учня: код → вибір себе → лобі → тест → підсумок */
(() => {
  if (window.__OLD) return;
  const qs = new URLSearchParams(location.search);
  let UID = null, AUID = null, SID = null, S = null, SK = null, ME = null, N = null, A = null, CTL = {}, FB = null, player = null, fw = null;
  const subs = [];                                   // активні підписки Firebase, щоб зняти при виході
  const on = (ref, ev, fn, err) => { ref.on(ev, fn, e => { console.warn(e); err && err(e) }); subs.push(() => ref.off(ev, fn)) };
  const offAll = () => { subs.splice(0).forEach(f => f()) };
  const lsGet = k => { try { return JSON.parse(localStorage.getItem(k)) } catch (e) { return null } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } };

  function shell(...kids) {
    clear();
    $app.append(el('div', { class: 'spage' }, el('div', { class: 'brand' }, el('span', { class: 'logo' }, '✓'), el('b', {}, 'Онлайн-тести')), ...kids));
  }
  function iabBanner() {
    if (!DEV.iab) return '';
    const b = el('button', { class: 'g small', onclick: () => copyText(location.href, b) }, '📋 Скопіювати посилання');
    return el('div', { class: 'banner warn' }, el('b', {}, 'Сторінку відкрито у вбудованому браузері ' + DEV.iab + '. '),
      'Тест тут може перериватися. Відкрийте посилання в Safari або Chrome: меню «⋯» або «⋮» → «Відкрити в браузері». ', b);
  }
  function fail(msg, retry) {
    shell(el('div', { class: 'card center' }, el('div', { class: 'big' }, '⚠'), el('p', {}, msg),
      retry ? el('button', { onclick: retry }, 'Спробувати ще раз') : el('button', { onclick: () => { location.href = location.pathname } }, 'Ввести інший код')));
  }

  /* ---------- 1. код ---------- */
  function codeScreen(prefill, err) {
    const inp = el('input', { class: 'codein', value: prefill || '', maxlength: 6, autocomplete: 'off', autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false', inputmode: 'text', 'aria-label': 'Код тесту', placeholder: 'ABC234' });
    const e = el('div', { class: 'err', role: 'alert' }, err || '');
    const go = () => { const c = cleanCode(inp.value); if (c.length !== 6) { e.textContent = 'Код має 6 символів'; return } history.replaceState(null, '', '?t=' + c); join(c) };
    inp.oninput = () => { const p = inp.selectionStart; inp.value = cleanCode(inp.value); try { inp.setSelectionRange(p, p) } catch (x) { } };
    inp.onkeydown = ev => { if (ev.key === 'Enter') go() };
    shell(iabBanner(), el('div', { class: 'card' }, el('h1', {}, 'Вхід до тесту'), el('p', { class: 'mu' }, 'Введіть код, який дав учитель, або відкрийте посилання чи QR-код.'), inp, e, el('button', { class: 'wide', onclick: go }, 'Продовжити →')));
    setTimeout(() => inp.focus(), 50);
  }

  async function signIn() {
    if (AU.currentUser) return AU.currentUser.uid;
    const c = await AU.signInAnonymously();
    return c.user.uid;
  }

  /* ---------- 2. сесія за кодом ---------- */
  async function join(code) {
    shell(el('div', { class: 'card center mu' }, 'Підключення…'));
    try { UID = AUID = await signIn() } catch (e) { return fail('Не вдалося підключитися: ' + AE(e), () => join(code)) }
    let c;
    try { c = (await T('codes/' + code).once('value')).val() } catch (e) { return fail('Немає зв’язку з сервером. Перевірте інтернет.', () => join(code)) }
    if (!c || !c.s) return codeScreen(code, 'Тест із таким кодом не знайдено. Перевірте код.');
    SID = c.s;
    S = (await T('sessions/' + SID).once('value')).val();
    if (!S) return codeScreen(code, 'Тест не знайдено або його видалено.');
    // уже обирав себе на цьому пристрої?
    const saved = lsGet('ot_' + SID);
    if (saved && saved.sk) {
      const v = (await T('claims/' + SID + '/' + saved.sk).once('value')).val();
      if (v === AUID) { SK = saved.sk; ME = saved.me; return attemptFlow() }
      // раніше входив сюди за PIN з цього пристрою: діє від імені своєї першої «сесії»
      if (v && saved.as === v) {
        const al = (await T('alias/' + SID + '/' + AUID).once('value').catch(() => null))?.val();
        if (al && al.u === v) { UID = v; SK = saved.sk; ME = saved.me; return attemptFlow() }
      }
    }
    if (S.state === 'done') return endedScreen();
    pickScreen();
  }

  /* ---------- 3. хто я ---------- */
  async function pickScreen() {
    const [ros, cl] = await Promise.all([
      db.ref('classes/' + S.o + '/' + S.cls + '/roster').once('value').then(s => s.val() || {}, () => ({})),
      T('claims/' + SID).once('value').then(s => s.val() || {}, () => ({}))]);
    const list = Object.keys(ros).map(k => Object.assign({ k }, ros[k])).sort(byName);
    const err = el('div', { class: 'err', role: 'alert' });
    const filt = el('input', { type: 'search', placeholder: 'Пошук за прізвищем…', 'aria-label': 'Пошук у списку', autocomplete: 'off' });
    const ul = el('div', { class: 'roster' });
    const draw = () => {
      ul.textContent = '';
      const f = filt.value.trim().toLowerCase();
      list.filter(x => !f || fullName(x).toLowerCase().includes(f)).forEach(x => {
        const taken = cl[x.k] && cl[x.k] !== AUID, none = S.per && !S.per[x.k];
        ul.append(el('button', { class: 'rname' + (taken ? ' taken' : '') + (none ? ' none' : ''), disabled: none, onclick: () => claim(x.k, { ln: x.ln, fn: x.fn, cls: S.clsName }, err) },
          el('span', {}, fullName(x)), none ? el('span', { class: 'mu small' }, 'завдань немає') : taken ? el('span', { class: 'mu small' }, 'вже увійшов · 🔑 PIN') : ''));
      });
      if (!ul.children.length) ul.append(el('div', { class: 'mu small' }, list.length ? 'Нікого не знайдено' : 'Список класу порожній. Скористайтеся кнопкою нижче.'));
    };
    filt.oninput = draw; draw();
    shell(iabBanner(), el('div', { class: 'card' },
      el('div', { class: 'eyebrow' }, S.clsName || ''), el('h1', {}, S.title), S.topic ? el('p', { class: 'mu' }, S.topic) : '',
      S.per ? el('p', { class: 'banner small' }, '🛠 Робота над помилками: кожен отримає лише свої питання.') : '',
      el('h2', {}, 'Оберіть себе у списку'), list.length > 12 ? filt : '', ul, err,
      S.per ? '' : el('button', { class: 'g wide', onclick: guestScreen }, '🙋 Мене немає у списку')));
  }
  function guestScreen() {
    const ln = el('input', { placeholder: 'Прізвище', autocomplete: 'family-name', autocapitalize: 'words' }),
      fn = el('input', { placeholder: 'Ім’я', autocomplete: 'given-name', autocapitalize: 'words' }),
      cls = el('input', { placeholder: 'Клас', value: S.clsName || '' }),
      note = el('input', { placeholder: 'Примітка (необов’язково): сімейна форма, екстернат…' }), err = el('div', { class: 'err', role: 'alert' });
    const go = () => {
      const L = ln.value.trim().replace(/\s+/g, ' '), F = fn.value.trim().replace(/\s+/g, ' ');
      if (L.length < 2 || F.length < 2) { err.textContent = 'Введіть прізвище та ім’я'; return }
      claim('g_' + slug(F + ' ' + L), { ln: L, fn: F, cls: cls.value.trim() || S.clsName || '', guest: true, note: note.value.trim().slice(0, 80) }, err);
    };
    shell(el('div', { class: 'card' }, el('h1', {}, 'Вхід без списку'),
      el('p', { class: 'mu' }, 'Для учнів, яких немає у списку класу (сімейна чи екстернатна форма навчання, нові учні). Учитель побачить позначку «гість».'),
      el('p', { class: 'mu small' }, 'Якщо вчитель дав вам PIN-код, введіть прізвище та ім’я так само, як і минулого разу.'),
      el('label', {}, 'Прізвище', ln), el('label', {}, 'Ім’я', fn), el('label', {}, 'Клас', cls), el('label', {}, 'Примітка', note), err,
      el('div', { class: 'row' }, el('button', { class: 'g', onclick: pickScreen }, '← До списку'), el('button', { onclick: go }, 'Увійти'))));
    setTimeout(() => ln.focus(), 50);
  }
  /* PIN учня: постійний код від учителя (вхід на контрольну й вхід з іншого пристрою) */
  const pinCls = sk => sk.indexOf('g_') === 0 ? '_g' : S.cls;
  // перевірка PIN правилами бази: запис доказу дозволено лише з правильним PIN
  const pinProof = (sk, p) => T('pinp/' + SID + '/' + AUID).set({ k: sk, c: pinCls(sk), p }).then(() => true, () => false);
  const withPin = (title, text, sk) => new Promise(done => askPinRaw(title, text, v => pinProof(sk, v), done));
  function askPinRaw(title, text, check, done) {
    const inp = el('input', { type: 'text', inputmode: 'numeric', maxlength: 4, autocomplete: 'off', placeholder: '• • • •', class: 'pinin', 'aria-label': 'PIN-код' });
    const er = el('div', { class: 'err', role: 'alert' });
    let busy = false, m = null, fin = false;
    const go = async () => {
      if (busy) return;
      const v = inp.value.replace(/\D/g, '');
      if (v.length !== 4) { er.textContent = 'PIN має 4 цифри'; return }
      busy = true; er.textContent = '';
      const ok = await check(v);
      busy = false;
      if (ok) { fin = true; m.close(); done(true) } else { er.textContent = 'Неправильний PIN. Перевірте картку від учителя.'; inp.select() }
    };
    inp.oninput = () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 4); if (inp.value.length === 4) go() };
    inp.onkeydown = e => { if (e.key === 'Enter') go() };
    m = modal(title, el('div', {}, el('p', {}, text), inp, er,
      el('p', { class: 'mu small' }, 'PIN видає вчитель. Немає PIN або забули — зверніться до вчителя.')),
      { outside: false, onClose: () => { if (!fin) { fin = true; done(false) } }, foot: [el('button', { class: 'g', onclick: () => m.close() }, 'Скасувати'), el('button', { onclick: go }, 'Увійти')] });
    setTimeout(() => inp.focus(), 60);
  }
  async function claim(sk, me, err) {
    err.textContent = '';
    if (S.per && !S.per[sk]) { err.textContent = 'У цій роботі над помилками для вас завдань немає.'; return }
    const needPin = !!(S.set && S.set.pin);
    if (needPin && !(await withPin('Введіть свій PIN', fullName(me) + ': для цього тесту потрібен ваш PIN-код.', sk))) return;
    let mine = false;
    try { await T('claims/' + SID + '/' + sk).set(AUID); mine = true }
    catch (e) {
      const v = (await T('claims/' + SID + '/' + sk).once('value').catch(() => null));
      mine = !!(v && v.val() === AUID);
      if (!mine) {
        if (S.state === 'done' && !(v && v.val())) { err.textContent = 'Тест уже завершено.'; return }
        if (!(v && v.val())) { err.textContent = needPin ? 'Неправильний PIN.' : 'Не вдалося увійти. Спробуйте ще раз.'; return }
        // ім’я зайняте: якщо це сам учень з іншого пристрою — PIN
        if (!needPin && !(await withPin('Ім’я вже зайняте', 'Під іменем «' + fullName(me) + '» уже увійшли з іншого пристрою. Якщо це ви — введіть свій PIN-код, і ви продовжите з того самого місця.', sk))) {
          err.textContent = 'Під цим іменем уже увійшли з іншого пристрою. Якщо це ви — введіть PIN або попросіть учителя розблокувати ім’я.'; return
        }
        const owner = v.val();
        try { await T('alias/' + SID + '/' + AUID).set({ u: owner, at: SV() }) }
        catch (x) { err.textContent = 'Не вдалося увійти з цього пристрою. Попросіть учителя розблокувати ім’я.'; return }
        UID = owner; SK = sk; ME = me; lsSet('ot_' + SID, { sk, me, as: owner });
        toast('🔑 Вхід за PIN: продовжуєте свій тест', 'ok');
        return attemptFlow();
      }
    }
    UID = AUID; SK = sk; ME = me; lsSet('ot_' + SID, { sk, me });
    attemptFlow();
  }

  /* ---------- 4. спроба ---------- */
  async function attemptFlow() {
    offAll();
    const all = (await T('att/' + SID + '/' + UID).once('value')).val() || {};
    CTL = (await T('ctl/' + SID + '/' + UID).once('value')).val() || {};
    const ns = Object.keys(all).map(Number).filter(n => n > 0).sort((a, b) => a - b);
    const last = ns.length ? ns[ns.length - 1] : 0;
    if (last && all[last].st !== 'done') { N = last; return run() }
    S = (await T('sessions/' + SID).once('value')).val() || S;
    if (S.state === 'done') return endedScreen(last);
    const allowed = S.mode === 'train' ? Infinity : (S.set && S.set.att || 1) + Object.keys(CTL.allow || {}).length;
    if (last && last >= allowed) return endedScreen(last);
    N = last + 1;
    if (winLike(S)) {
      if (S.opensAt && now() < S.opensAt) return waitOpen();
      if (S.closesAt && now() >= S.closesAt) return endedScreen(last, 'closed');
      if (!(await windowIntro(last, last && all[last] ? all[last].sub : 0))) return endedScreen(last);
      try {
        await T('att/' + SID + '/' + UID + '/' + N).set({ sk: SK, ln: ME.ln, fn: ME.fn, cls: ME.cls || '', guest: !!ME.guest, note: ME.note || '', n: N, seed: uid8(), st: 'run', dev: DEV.label, t0: SV(), hb: SV() });
      } catch (e) { console.warn('attempt create', e); return fail('Не вдалося почати спробу: ' + (String(e).includes('PERMISSION') ? 'тест зараз закрито або спроби вичерпано' : AE(e)), attemptFlow) }
      return run();
    }
    if (last) {   // уже була завершена спроба, вчитель дозволив ще одну
      const ok = await new Promise(r => shell(el('div', { class: 'card center' }, el('h1', {}, 'Нова спроба'), el('p', {}, 'Учитель дозволив вам ще одну спробу (' + N + ').'),
        el('button', { onclick: () => r(true) }, 'Почати спробу ' + N), el('button', { class: 'g', onclick: () => r(false) }, 'Переглянути попередню'))));
      if (!ok) return endedScreen(last);
    }
    try {
      await T('att/' + SID + '/' + UID + '/' + N).set({ sk: SK, ln: ME.ln, fn: ME.fn, cls: ME.cls || '', guest: !!ME.guest, note: ME.note || '', n: N, seed: uid8(), st: 'wait', dev: DEV.label, t0: SV(), hb: SV() });
    } catch (e) { return fail('Не вдалося почати спробу: ' + AE(e), attemptFlow) }
    run();
  }

  /* «Вікно часу»: тест ще не відкрився */
  function waitOpen() {
    const left = el('b', { class: 'mono' });
    shell(el('div', { class: 'card center' }, el('div', { class: 'eyebrow' }, S.clsName || ''), el('h1', {}, S.title),
      el('p', {}, 'Тест відкриється ', el('b', {}, fmtDT(S.opensAt)), '.'), el('div', { class: 'lobby', style: { justifyContent: 'center' } }, el('div', { class: 'pulse' }), 'Залишилося: ', left),
      el('p', { class: 'mu small' }, 'Сторінку можна не оновлювати: тест почнеться сам, щойно відкриється.')));
    const t = setInterval(() => { const ms = S.opensAt - now(); if (ms <= 0) { clearInterval(t); attemptFlow() } else left.textContent = fmtClock(ms) }, 500);
    subs.push(() => clearInterval(t));
  }
  /* «Вікно часу»: правила й кнопка «Почати» */
  /* пауза між спробами: коли можна почати наступну (0 — уже можна) */
  const gapUntil = (n, sub) => { const g = +((S.set || {}).gap || 0); return g > 0 && sub && !(CTL.allow || {})[n + 1] ? sub + g : 0 };
  function gapButton(btn, until, label) {
    if (!until || until <= now()) return btn;
    btn.disabled = true;
    const upd = () => { const ms = until - now(); if (ms <= 0) { btn.disabled = false; btn.textContent = label; clearInterval(t); return } btn.textContent = '⏳ ' + label.replace(/^[^\s]+\s/, '') + ' — через ' + fmtClock(ms) };
    const t = setInterval(upd, 1000); subs.push(() => clearInterval(t)); upd();
    return btn;
  }
  function windowIntro(last, lastSub) {
    return new Promise(res => {
      const st = S.set || {}, att = st.att || 1, TRN = S.mode === 'train';
      const rules = TRN ? [
        '🎯 Це тренування: оцінка не ставиться й нікуди не записується.',
        'Питань: ' + GR.qset(S, 'n', SK).length + (st.limit ? ' · час на проходження: ' + Math.round(st.limit / 60) + ' хв' : ''),
        'Після кожної відповіді натисніть «✔ Перевірити» — одразу побачите, чи правильно, і пояснення.',
        st.tries ? 'Після ' + st.tries + ' ' + (st.tries === 1 ? 'невдалої перевірки' : 'невдалих перевірок') + ' покажеться правильна відповідь.' : 'Перевіряти можна, доки не вийде правильно.',
        'Проходити можна скільки завгодно разів' + (last ? ' (уже: ' + last + ')' : '') + '.',
        S.closesAt ? 'Тренування відкрите до ' + fmtDT(S.closesAt) + '.' : ''
      ].filter(Boolean) : [
        'Питань: ' + GR.qset(S, 'n', SK).length + (st.limit ? ' · на спробу: ' + Math.round(st.limit / 60) + ' хв (таймер іде, навіть якщо закрити сторінку)' : ' · без обмеження часу'),
        S.closesAt ? 'Тест відкритий до ' + fmtDT(S.closesAt) + '.' : '',
        'Спроб: ' + (att >= 10 ? 'без обмеження' : att) + (last ? ' · використано: ' + last : '') + (att > 1 ? ' · у журнал іде ' + ({ best: 'найкраща', last: 'остання', avg: 'середня' })[st.keep || 'best'] : '') + (att > 1 && st.gap ? ' · пауза між спробами: ' + Math.round(st.gap / 60000) + ' хв' : ''),
        st.back === false ? 'Повертатися до попередніх питань не можна.' : 'Між питаннями можна переходити вільно.',
        st.fx && st.fx !== 'off' ? 'Виходи зі сторінки тесту (інша вкладка, застосунок, вікно) фіксуються, і вчитель їх бачить.' : '',
        st.fx === 'submit' ? 'Після ' + (st.fxN || 3) + ' виходів тест здається автоматично.' : '',
        'Відповіді зберігаються автоматично після кожної зміни.'
      ].filter(Boolean);
      shell(iabBanner(), el('div', { class: 'card' },
        el('div', { class: 'eyebrow' }, (ME.cls || S.clsName || '') + ' · ' + fullName(ME)), el('h1', {}, S.title), S.topic ? el('p', { class: 'mu' }, S.topic) : '',
        st.desc ? mdEl(st.desc) : '', el('ul', { class: 'rules' }, rules.map(r => el('li', {}, r))),
        TRN ? el('button', { class: 'wide ok', onclick: e => { e.target.disabled = true; res(true) } }, last ? '↻ Тренуватися ще раз' : '▶ Почати тренування')
          : gapButton(el('button', { class: 'wide ok', onclick: e => { e.target.disabled = true; res(true) } }, last ? '▶ Почати спробу ' + (last + 1) : '▶ Почати тест'), last ? gapUntil(last, lastSub) : 0, last ? '▶ Почати спробу ' + (last + 1) : '▶ Почати тест'),
        last ? el('button', { class: 'g wide', onclick: () => res(false) }, 'Переглянути результат попередньої спроби') : '',
        el('button', { class: 'g small', onclick: async () => { if (await ask('Вийти?', 'Ви зможете повернутися за тим самим кодом.', 'Вийти')) { offAll(); location.href = location.pathname } } }, 'Це не я / вийти')));
    });
  }

  /* ---------- 5. лобі + тест ---------- */
  function run() {
    const aRef = T('att/' + SID + '/' + UID + '/' + N);
    let started = false, conn = true, pend = 0, fxCount = 0, builtSeed = null;
    const pendIds = {};
    const setSave = () => { if (player) player.setSaved(!conn ? 'off' : pend ? 'wait' : 'ok') };
    // відповіді, ще не підтверджені сервером, дублюються на пристрої: переживуть перезавантаження без інтернету
    const PK = 'ot_p_' + SID + '_' + UID + '_' + N;
    const lsPend = (id, v) => { const o = lsGet(PK) || {}; if (v === undefined) delete o[id]; else o[id] = v; if (Object.keys(o).length) lsSet(PK, o); else try { localStorage.removeItem(PK) } catch (e) { } };
    const offBar = el('div', { class: 'offbar', role: 'status', hidden: true }, '📡 Немає зв’язку з інтернетом. Відповіді збережено на цьому пристрої й буде надіслано автоматично, щойно зв’язок відновиться. Не закривайте сторінку.');
    document.body.append(offBar); subs.push(() => offBar.remove());
    let offT = null, wasOff = false;
    on(db.ref('.info/connected'), 'value', s => {
      conn = !!s.val(); setSave();
      clearTimeout(offT);
      if (conn) {
        aRef.child('on').onDisconnect().set(false); aRef.child('on').set(true).catch(() => { });
        if (wasOff) { offBar.hidden = true; wasOff = false; toast('✓ Зв’язок відновлено' + (pend ? ', надсилаю відповіді…' : ', відповіді збережено'), 'ok') }
      } else if (started) offT = setTimeout(() => { if (!conn) { offBar.hidden = false; wasOff = true } }, 3000);
    });
    subs.push(() => clearTimeout(offT));
    const hb = setInterval(() => { aRef.child('hb').set(SV()).catch(() => { }) }, 15000);
    subs.push(() => clearInterval(hb));

    const QZON = !!(S && S.set && S.set.quiz);
    const quizOpen = () => S.qph === 'q' && now() < (S.qt0 || 0) + (S.qd || 20) * 1000;
    const deadline = () => {
      if (!S || QZON) return 0;
      if (winLike(S)) {
        let dl = Infinity;
        if (S.set && S.set.limit && A && A.t0) dl = Math.min(dl, A.t0 + S.set.limit * 1000);
        if (S.closesAt) dl = Math.min(dl, S.closesAt);
        return dl === Infinity ? 0 : dl + (CTL.extra || 0);
      }
      return S.endAt ? S.endAt + (CTL.extra || 0) : 0;
    };
    const lockMsg = () => QZON && !(S.state === 'pause' || CTL.lock || (A && A.lk)) ? '' : S.state === 'pause' ? '⏸ Учитель призупинив тест. Зачекайте…' : (CTL.lock || (A && A.lk)) ? '🔒 Тест заблоковано вчителем через вихід зі сторінки. Зачекайте, доки вчитель розблокує.' : '';
    const isLocked = () => S.state === 'pause' || !!CTL.lock || !!(A && A.lk) || (QZON && !quizOpen());

    on(T('sessions/' + SID), 'value', s => {
      const v = s.val(); if (!v) return; S = v;
      if (!started && S.state === 'run' && A) startTest();
      if (started && player) {
        player.setLocked(isLocked(), lockMsg());
        if (S.set && S.set.pace === 'teacher') player.setCur(S.cq || 0);
        if (S.reveal) player.setReveal(S.reveal);
        player.tick();
      }
      if (S.state === 'done') finish('teacher');
      if (!started) lobby();
    });
    on(T('ctl/' + SID + '/' + UID), 'value', s => {
      CTL = s.val() || {};
      if (player) { player.setLocked(isLocked(), lockMsg()); player.tick() }
      if (CTL.end) finish('teacher');
    });
    on(aRef, 'value', s => {
      const v = s.val(); if (!v) return;
      const first = !A; A = v; fxCount = Object.keys(v.fx || {}).length;
      if (A.st === 'done') return finish(A.why || 'user', true);
      if (player && builtSeed && A.seed !== builtSeed) {          // відповіді перенесено з іншого пристрою: інший порядок питань
        if (fw) { fw.stop(); fw = null } player.destroy(); player = null; started = false; return startTest();
      }
      if (player) {                                                // підхопити відповіді, що з'явилися на сервері (перенесення)
        const mine = player.answers();
        for (const id in (A.ans || {})) if (!(id in pendIds) && canon(mine[id]) !== canon(A.ans[id].v)) player.setAnswer(id, A.ans[id].v);
        player.setLocked(isLocked(), lockMsg());
      }
      if (first && !started) { if (S.state === 'run') startTest(); else lobby() }
    });
    on(T('fbl/' + SID + '/' + UID + '/' + N), 'value', s => { if (player) player.setLive(s.val() || {}) });

    function lobby() {
      if (started || !A) return;
      const st = S.set || {};
      const rules = st.quiz ? [
        '🏆 Вікторина: питань ' + S.order.length + ', учитель відкриває їх по одному.',
        'На кожне питання — ' + st.quiz.d + ' с (у деяких може бути інакше). Відповідайте, поки йде таймер.',
        'Правильна відповідь — від 500 до 1000 очок: що швидше, то більше.',
        'Після кожного питання побачите, чи правильно, свої очки й місце.'
      ] : [
        'Питань: ' + GR.qset(S, 'n', SK).length + (st.limit ? ' · час: ' + Math.round(st.limit / 60) + ' хв' : ' · без обмеження часу'),
        st.pace === 'teacher' ? 'Питання відкриває вчитель, по одному для всіх.' : (st.back === false ? 'Повертатися до попередніх питань не можна.' : 'Між питаннями можна переходити вільно.'),
        st.fx && st.fx !== 'off' ? 'Виходи зі сторінки тесту (інша вкладка, застосунок, вікно) фіксуються, і вчитель їх бачить.' : '',
        st.fx === 'lock' ? 'Після ' + (st.fxN || 3) + ' виходів тест блокується до рішення вчителя.' : '',
        st.fx === 'submit' ? 'Після ' + (st.fxN || 3) + ' виходів тест здається автоматично.' : '',
        'Відповіді зберігаються автоматично після кожної зміни.'
      ].filter(Boolean);
      shell(iabBanner(), el('div', { class: 'card' },
        el('div', { class: 'eyebrow' }, (ME.cls || S.clsName || '') + ' · ' + fullName(ME)), el('h1', {}, S.title), S.topic ? el('p', { class: 'mu' }, S.topic) : '',
        st.desc ? mdEl(st.desc) : '',
        el('ul', { class: 'rules' }, rules.map(r => el('li', {}, r))),
        el('div', { class: 'lobby' }, el('div', { class: 'pulse' }), S.state === 'pause' ? 'Тест призупинено. Зачекайте…' : st.quiz ? 'Очікуємо, коли вчитель розпочне вікторину…' : 'Очікуємо, коли вчитель розпочне тест…'),
        el('button', { class: 'g small', onclick: async () => { if (await ask('Вийти?', 'Ви зможете повернутися за тим самим кодом.', 'Вийти')) { offAll(); location.href = location.pathname } } }, 'Це не я / вийти')));
    }

    async function startTest() {
      if (started) return; started = true;
      if (A.st === 'wait') aRef.child('st').set('run').catch(() => { });
      const st = S.set || {};
      if (st.fs && DEV.fsOk && !document.fullscreenElement) {
        await new Promise(r => shell(el('div', { class: 'card center' }, el('h1', {}, 'Повноекранний режим'),
          el('p', {}, 'Для цього тесту потрібен повноекранний режим. Вихід із нього рахується як вихід зі сторінки.'),
          el('button', { class: 'wide', onclick: () => { const d = document.documentElement; const f = d.requestFullscreen || d.webkitRequestFullscreen; try { const p = f && f.call(d); (p && p.then ? p : Promise.resolve()).finally(r) } catch (e) { r() } } }, '⛶ Почати тест'))));
      }
      const mine = GR.qset(S, A.seed, A.sk), order = st.pace === 'teacher' || st.shufQ === false ? mine : shuffled(mine, A.seed + '|Q');
      builtSeed = A.seed;
      clear();
      const qbar = QZON ? el('div', { class: 'qzbar', role: 'status', 'aria-live': 'polite' }) : null;
      const root = el('div', { class: 'proot' }); if (qbar) $app.append(qbar); $app.append(root);
      const ans = {}; for (const id in (A.ans || {})) ans[id] = A.ans[id].v;
      // дозаписати відповіді, які не дійшли до сервера минулого разу (зв’язок зник, сторінку закрили)
      const lp = lsGet(PK) || {};
      for (const id in lp) {
        if (!S.qs[id]) { lsPend(id); continue }
        if (canon(lp[id]) === canon(ans[id] === undefined ? null : ans[id])) { lsPend(id); continue }
        if (lp[id] === null) delete ans[id]; else ans[id] = lp[id];
        const c = ((A.ans || {})[id] && A.ans[id].c || 0) + 1;
        aRef.child('ans/' + id).set(lp[id] === null ? null : { v: lp[id], at: SV(), c }).then(() => lsPend(id), e => { if (String(e).includes('PERMISSION')) lsPend(id) });
      }
      const timers = {}, counts = {};
      // 💡 підказки: які вже відкрито (і їх тексти)
      const hasHints = S.order.some(id => S.qs[id] && S.qs[id].hq);
      const HR = hasHints ? ((await T('hreq/' + SID + '/' + UID).once('value').catch(() => null))?.val() || {}) : {};
      const hintTexts = {};
      await Promise.all(Object.keys(HR).map(id => T('hints/' + SID + '/q/' + id + '/t').once('value').then(x => { if (x.val() != null) hintTexts[id] = x.val() }, () => { })));
      const openHint = async id => {
        if (!HR[id]) { await T('hreq/' + SID + '/' + UID + '/' + id).set(SV()); HR[id] = now() }
        return (await T('hints/' + SID + '/q/' + id + '/t').once('value')).val();
      };
      let nvN = Object.keys(A.nv || {}).length, lastNv = null;
      player = Player(root, {
        title: S.title, who: fullName(ME), qs: S.qs, order, seed: A.seed, answers: ans, flags: A.fl || [], pace: st.pace, curQ: S.cq || 0, back: st.back !== false, startAt: A.cur || 0, spent: A.tq || {},
        onTime(id, sec) { aRef.child('tq/' + id).set(sec).catch(() => { }) },
        hintTexts, openHint: hasHints ? openHint : null,
        train: S.mode === 'train' ? { tries: +(st.tries || 0), keys: S.tk || {}, state: JSON.parse(JSON.stringify(A.ck || {})), onCheck: (id, rec) => aRef.child('ck/' + id).set(rec).catch(() => { }) } : null,
        shuffleOpts: st.shufO !== false, now, deadline,
        onAnswer(id, v) {
          clearTimeout(timers[id]); if (!pendIds[id]) { pend++; pendIds[id] = 1 } setSave();
          timers[id] = setTimeout(() => {
            delete pendIds[id];
            counts[id] = (counts[id] || (A.ans && A.ans[id] && A.ans[id].c) || 0) + 1;
            const val = GR.isEmpty(S.qs[id].t, v) ? null : { v, at: SV(), c: counts[id] };
            lsPend(id, val ? v : null);
            aRef.child('ans/' + id).set(val).then(() => { lsPend(id); pend = Math.max(0, pend - 1); setSave() }, e => { lsPend(id); pend = Math.max(0, pend - 1); setSave(); if (String(e).includes('PERMISSION')) toast('Відповідь не прийнято: час вийшов або тест закрито', 'err') });
          }, typeof v === 'string' ? 700 : 150);
        },
        onNav(i) { aRef.child('cur').set(i).catch(() => { }); if (nvN++ < 400 && lastNv !== i) { lastNv = i; aRef.child('nv').push({ q: i + 1, a: SV() }).catch(() => { }) } },
        onFlag(list) { aRef.child('fl').set(list.length ? list : null).catch(() => { }) },
        onSubmit: why => finish(why), quiz: QZON
      });
      if (QZON) {      // 🏆 вікторина: рядок стану над питанням
        let MYR = null, lastTxt = '';
        on(T('qzr/' + SID + '/u/' + UID), 'value', x => { MYR = x.val() });
        const upd = () => {
          if (!player) return;
          const ph = S.qph || 'w', id = S.qid, q = S.qs[id] || {}, left = (S.qt0 || 0) + (S.qd || 20) * 1000 - now();
          root.style.display = ph === 'w' ? 'none' : '';
          player.setLocked(isLocked(), lockMsg());
          let cls = 'qzbar', parts;
          if (ph === 'w') parts = ['🏆 Приготуйтеся! Учитель ось-ось відкриє перше питання.'];
          else if (ph === 'q' && left > 0) {
            const has = !GR.isEmpty(q.t, player.answers()[id]);
            cls += ' run' + (left < 5000 ? ' crit' : '');
            parts = [el('b', { class: 'qzsec mono' }, String(Math.ceil(left / 1000))), el('span', {}, has ? '✓ Відповідь прийнято — можна змінити, поки йде час' : 'Оберіть відповідь'), el('i', { class: 'qzfill', style: { width: Math.max(0, left / ((S.qd || 20) * 10)) + '%' } })];
          } else if (ph === 'q') parts = ['⏱ Час вийшов! Зачекайте на результат…'];
          else {
            const r = MYR && MYR.q && MYR.q[id];
            if (q.t === 'poll') parts = ['📊 Дякуємо за відповідь!'];
            else if (!r) parts = ['Рахуємо очки…'];
            else { cls += ' st-' + r.st; parts = [el('b', {}, r.st === 'ok' ? '✓ Правильно!' : r.st === 'part' ? '½ Частково' : r.st === 'none' ? '— Без відповіді' : '✗ Неправильно'), el('span', { class: 'mono' }, ' +' + r.p), el('span', {}, ' · разом ' + MYR.p + ' · місце ' + MYR.pl + ' з ' + MYR.of)] }
          }
          const key = cls + '|' + parts.map(x => typeof x === 'string' ? x : x.textContent + (x.style ? x.style.width : '')).join('|');
          if (key === lastTxt) return; lastTxt = key;
          qbar.className = cls; qbar.textContent = ''; parts.forEach(x => qbar.append(x));
        };
        const qt = setInterval(upd, 250); subs.push(() => clearInterval(qt)); upd();
      }
      player.setLocked(isLocked(), lockMsg());
      if (S.reveal) player.setReveal(S.reveal);
      setSave();
      // контроль фокусу
      if (st.fx !== 'off') {
        fw = FocusWatch({
          minMs: st.fxMin == null ? 1500 : st.fxMin, now, wantFs: () => !!st.fs && DEV.fsOk,
          onOut: o => { aRef.child('fo').set({ a: o.a, q: player.cur() + 1, why: o.why }).catch(() => { }) },
          onCancel: () => { aRef.child('fo').remove().catch(() => { }) },
          onBack: seg => {
            aRef.child('fo').remove().catch(() => { });
            aRef.child('fx').push({ a: seg.a, b: seg.b, q: player.cur() + 1, why: seg.why }).catch(() => { });
            fxCount++;
            const lim = st.fxN || 3, since = fxCount - (A.ub || 0);
            if (st.fx === 'submit' && fxCount >= lim) return finish('fx');
            if (st.fx === 'lock' && since >= lim) { aRef.child('lk').set(true).catch(() => { }); return }
            if (st.fx === 'warn' || st.fx === 'lock' || st.fx === 'submit') {
              const left = st.fx === 'log' ? 0 : (st.fx === 'lock' ? lim - since : lim - fxCount);
              let m = null;
              m = modal('Ви виходили зі сторінки тесту', el('div', {}, el('p', {}, 'Вихід на ' + fmtDur(seg.b - seg.a) + ' зафіксовано, учитель його бачить.'),
                st.fx !== 'warn' ? el('p', { class: 'banner warn' }, 'Залишилося виходів: ' + left + '. Потім тест буде ' + (st.fx === 'lock' ? 'заблоковано.' : 'здано автоматично.')) : ''),
                { foot: [el('button', { onclick: () => m && m.close() }, 'Зрозуміло, продовжую')] });
            }
          },
          onFsExit: () => {
            const m = modal('Повноекранний режим вимкнено', el('p', {}, 'Поверніться в повноекранний режим, щоб продовжити.'),
              { esc: false, outside: false, foot: [el('button', { onclick: () => { fw.requestFs().then(() => m.close()) } }, '⛶ Повернутися')] });
          }
        });
      }
    }

    let finishing = false;
    async function finish(why, already) {
      if (finishing) return; finishing = true;
      if (fw) { fw.stop(); fw = null }
      if (player) player.finish();
      if (!already && !conn) {
        offBar.hidden = true;
        shell(el('div', { class: 'card center' }, el('div', { class: 'big' }, '📡'), el('h1', {}, 'Немає зв’язку'),
          el('p', {}, 'Ваші відповіді збережено на цьому пристрої. Тест буде здано автоматично, щойно з’явиться інтернет.'),
          el('p', { class: 'banner warn' }, 'Не закривайте й не оновлюйте цю сторінку, доки не побачите «Тест здано».')));
      }
      if (!already) {
        // дочекатися збереження відкладених відповідей
        if (player) {
          const a = player.answers();
          const upd = {};
          for (const id in a) { const cur = A && A.ans && A.ans[id]; if (!GR.isEmpty(S.qs[id].t, a[id]) && (!cur || JSON.stringify(cur.v) !== JSON.stringify(a[id]))) upd['ans/' + id] = { v: a[id], at: SV(), c: (cur && cur.c || 0) + 1 } }
          if (Object.keys(upd).length) await aRef.update(upd).catch(() => { });
        }
        await aRef.update({ st: 'done', sub: SV(), why: why || 'user', fo: null }).catch(() => { });
        try { localStorage.removeItem(PK) } catch (e) { }
      }
      try { if (document.fullscreenElement) document.exitFullscreen() } catch (e) { }
      offAll();
      if (S.mode === 'window') {
        // оцінку Apps Script записує в fb одразу після підрахунку; Telegram і журнал він робить уже без нас.
        // keepalive — запит доходить, навіть якщо учень одразу закриє сторінку (і є страховка: перевірка Apps Script кожні 5–15 хв)
        callScript('testGrade', { sid: SID, uid: UID, n: N }, false, true).catch(e => console.warn(e));
      }
      endedScreen(N);
    }
  }

  /* 🎯 результат тренування: рахується тут же (ключі тренування доступні), нічого не записується в журнал */
  async function trainResult(n, box) {
    const A0 = (await T('att/' + SID + '/' + UID + '/' + n).once('value').catch(() => null))?.val() || {};
    const HR = (await T('hreq/' + SID + '/' + UID).once('value').catch(() => null))?.val() || null;
    const ord = GR.qset(S, A0.seed, A0.sk), K = S.tk || {}, ck = A0.ck || {};
    const r = GR.attempt(S.qs, ord, K, A0.ans || {}, null, { partial: (S.set || {}).partial !== false, seed: A0.seed, hints: HR, until: A0.sub || now() });
    const first = ord.filter(id => ck[id] && ck[id].ok && ck[id].n === 1 && ck[id].last !== 'seen').length, rv = ord.filter(id => ck[id] && ck[id].rv).length;
    box.append(el('div', { class: 'card score' },
      el('div', { class: 'gr' }, el('span', {}, 'Виконано'), el('b', {}, Math.round(r.pct) + '%')),
      el('div', {}, el('div', { class: 'big2' }, fmtNum(r.sc) + ' з ' + fmtNum(r.mx) + ' балів · ' + fmtNum(r.pct) + ' %'),
        el('div', { class: 'cnts' }, ['ok', 'part', 'bad', 'none'].map(k => el('span', { class: 'chip st-' + k }, ST_SYM[k] + ' ' + (r.cnt[k] || 0)))),
        el('div', { class: 'mu small' }, 'З першої перевірки: ' + first + (rv ? ' · показано відповідь: ' + rv : '') + (r.hn ? ' · підказок: ' + r.hn : '') + (n > 1 ? ' · спроба ' + n : '')))));
    const list = el('div', { class: 'review' });
    ord.forEach((id, i) => {
      const q = S.qs[id]; if (!q) return;
      if (q.t === 'poll') { list.append(el('div', { class: 'rq' }, el('div', { class: 'qtop' }, el('span', { class: 'qno' }, 'Питання ', el('b', {}, String(i + 1))), el('span', { class: 'chip' }, '📊 Опитування')), mdEl(q.text, 'qtext'), el('div', { class: 'mu' }, 'Ваша відповідь: ', el('b', {}, QV.ansText(q, A0.ans && A0.ans[id] && A0.ans[id].v))))); return }
      const x = r.q[id] || { st: 'none' }, stt = x.st;
      const card = el('div', { class: 'rq st-' + stt }, el('div', { class: 'qtop' }, el('span', { class: 'qno' }, 'Питання ', el('b', {}, String(i + 1))), el('span', { class: 'chip st-' + stt }, ST_SYM[stt] + ' ' + ST_LBL[stt]), x.h ? el('span', { class: 'tag' }, '💡 з підказкою') : ''),
        mdEl(q.t === 'calc' ? GR.calcText(q, GR.calcVals(q, A0.seed)) : q.text, 'qtext'), q.img ? el('img', { src: q.img, class: 'qimg', alt: '' }) : '');
      card.append(QV.render(q, { value: A0.ans && A0.ans[id] && A0.ans[id].v, ro: true, seed: A0.seed || 'r', shuffle: false, key: q.t === 'essay' ? null : K[id] }).el);
      if (K[id] && K[id].ex) card.append(el('div', { class: 'expl' }, '💡 ', K[id].ex));
      list.append(card);
    });
    box.append(list);
  }

  /* 🏆 підсумок вікторини: місце, очки, трійка лідерів */
  function quizFinal(box, wait) {
    wait.textContent = 'Підсумки з’являться за мить…';
    let ME = null, TOP = null;
    const draw = () => {
      if (!TOP) return;
      wait.textContent = ''; box.textContent = '';
      if (ME) box.append(el('div', { class: 'card score' }, el('div', { class: 'gr' }, el('span', {}, 'Місце'), el('b', {}, String(ME.pl))),
        el('div', {}, el('div', { class: 'big2' }, ME.p + ' очок'), el('div', { class: 'mu' }, 'з ' + ME.of + ' учасників · правильних: ' + ME.ok + ' з ' + ME.n))));
      const l = (TOP.l || []).slice(0, 3), med = ['🥇', '🥈', '🥉'];
      box.append(el('div', { class: 'card' }, el('h2', { style: { marginTop: 0 } }, '🏆 Переможці'), l.map((x, i) => el('div', { class: 'qzrow' }, el('span', { class: 'qzpl' }, med[i] || String(x.pl)), el('span', { class: 'grow' }, x.n), el('b', { class: 'mono' }, String(x.p))))));
    };
    on(T('qzr/' + SID + '/top'), 'value', x => { TOP = x.val(); draw() });
    on(T('qzr/' + SID + '/u/' + UID), 'value', x => { ME = x.val(); draw() });
  }

  /* ---------- 6. після здачі ---------- */
  function endedScreen(n, why) {
    offAll();
    const st = (S && S.set) || {};
    const closed = why === 'closed' || (S && S.state === 'done');
    const box = el('div', { class: 'card center' }, el('div', { class: 'big ok' }, n ? '✓' : '⏹'), el('h1', {}, n ? 'Тест здано' : closed ? 'Тест закрито' : 'Тест завершено'),
      el('p', { class: 'mu' }, S ? S.title : ''));
    const wait = el('div', { class: 'fbwait mu' }), res = el('div', {}), more = el('div', {});
    shell(box, wait, more, res);
    if (!n) {
      wait.textContent = closed && S && S.closesAt ? 'Тест був відкритий до ' + fmtDT(S.closesAt) + '.' : 'Цей тест уже завершено.';
      if (S && SID && !SK) more.append(el('button', { class: 'g', onclick: pickScreen }, '🔑 Переглянути свої результати (за PIN)'));
      return;
    }
    // ще одна спроба у «Вікні часу» / ще раз у тренуванні
    if (winLike(S) && !closed && (!S.closesAt || now() < S.closesAt)) {
      const allowed = S.mode === 'train' ? Infinity : (st.att || 1) + Object.keys(CTL.allow || {}).length;
      if (n < allowed) {
        const lbl = S.mode === 'train' ? '↻ Тренуватися ще раз' : '↻ Почати спробу ' + (n + 1) + (st.att >= 10 ? '' : ' з ' + allowed);
        const b = el('button', { class: 'wide', onclick: e => { e.target.disabled = true; attemptFlow() } }, lbl);
        more.append(b);
        if (st.gap) T('att/' + SID + '/' + UID + '/' + n + '/sub').once('value').then(s => gapButton(b, gapUntil(n, s.val()), lbl)).catch(() => { });
      }
    }
    if (n > 1) more.append(el('div', { class: 'row', style: { justifyContent: 'center', margin: '10px 0' } }, el('span', { class: 'mu small' }, 'Спроби:'),
      Array.from({ length: n }, (_, i) => el('button', { class: 'g small' + (i + 1 === n ? ' on' : ''), onclick: () => endedScreen(i + 1) }, String(i + 1)))));
    if (S.mode === 'train') { box.querySelector('h1').textContent = 'Тренування завершено'; return trainResult(n, res) }
    if (st.quiz) { box.querySelector('h1').textContent = '🏁 Вікторину завершено'; box.querySelector('.big').textContent = '🏆'; return quizFinal(res, wait) }
    if (st.poll) { box.querySelector('h1').textContent = 'Дякуємо за відповіді!'; wait.textContent = 'Ваші відповіді збережено.'; return }
    const whyNot = () => st.show === 'none' ? 'Відповіді надіслано вчителю.' :
      st.when === 'close' && S.closesAt ? 'Результати з’являться після закриття тесту: ' + fmtDT(S.closesAt) + '.' :
        st.when === 'pub' ? 'Результати з’являться, коли їх опублікує вчитель.' : 'Результати з’являться за мить…';
    wait.textContent = whyNot();
    const sub = () => on(T('fb/' + SID + '/' + UID + '/' + n), 'value', s => showFb(s.val()), () => {
      // ще зарано: правила бази не дають читати результат до дозволеного моменту
      wait.textContent = whyNot();
      if (st.when === 'close' && S.closesAt) { const t = setTimeout(sub, Math.max(5000, S.closesAt - now() + 3000)); subs.push(() => clearTimeout(t)) }
    });
    if (st.when === 'pub') on(T('sessions/' + SID + '/pub'), 'value', s => { if (s.val()) sub() });
    else sub();
    function showFb(f) {
      res.textContent = '';
      if (!f || !f.lvl) return;
      wait.textContent = '';
      res.append(el('div', { class: 'card score' },
        el('div', { class: 'gr' }, el('span', {}, 'Оцінка'), el('b', {}, f.pend ? (f.gr + '*') : f.gr)),
        el('div', {}, el('div', { class: 'big2' }, fmtNum(f.sc) + ' з ' + fmtNum(f.mx) + ' балів'), el('div', { class: 'mu' }, fmtNum(f.pct) + ' %' + (n > 1 || (st.att || 1) > 1 ? ' · спроба ' + n : '')),
          f.cnt ? el('div', { class: 'cnts' }, ['ok', 'part', 'bad', 'none'].map(k => el('span', { class: 'chip st-' + k }, ST_SYM[k] + ' ' + (f.cnt[k] || 0)))) : '',
          f.pend ? el('div', { class: 'mu small' }, '* попередня: частину відповідей ще перевіряє вчитель') : '')));
      if (f.lvl === 'marks' || f.lvl === 'keys') {
        const list = el('div', { class: 'review' });
        T('att/' + SID + '/' + UID + '/' + n).once('value').then(a => {
          const A0 = a.val() || {}, ans = A0.ans || {}, ord = GR.qset(S, A0.seed, A0.sk);
          ord.forEach((id, i) => {
            const q = S.qs[id]; if (!q) return;
            if (q.t === 'poll') { list.append(el('div', { class: 'rq' }, el('div', { class: 'qtop' }, el('span', { class: 'qno' }, 'Питання ', el('b', {}, String(i + 1))), el('span', { class: 'chip' }, '📊 Опитування')), mdEl(q.text, 'qtext'), el('div', { class: 'mu' }, 'Ваша відповідь: ', el('b', {}, QV.ansText(q, ans[id] && ans[id].v))))); return }
            const stt = (f.q || {})[id] || 'none';
            const card = el('div', { class: 'rq st-' + stt }, el('div', { class: 'qtop' }, el('span', { class: 'qno' }, 'Питання ', el('b', {}, String(i + 1))), el('span', { class: 'chip st-' + stt }, ST_SYM[stt] + ' ' + ST_LBL[stt])),
              mdEl(q.t === 'calc' ? GR.calcText(q, GR.calcVals(q, A0.seed)) : q.text, 'qtext'), q.img ? el('img', { src: q.img, class: 'qimg', alt: '' }) : '');
            if (f.lvl === 'keys') card.append(QV.render(q, { value: ans[id] && ans[id].v, ro: true, seed: A0.seed || 'r', shuffle: false, key: (f.k || {})[id] }).el);
            else card.append(el('div', { class: 'mu' }, 'Ваша відповідь: ', el('b', {}, QV.ansText(q, ans[id] && ans[id].v))));
            if (f.lvl === 'keys' && f.ex && f.ex[id]) card.append(el('div', { class: 'expl' }, '💡 ', f.ex[id]));
            list.append(card);
          });
          res.append(list);
        });
      }
    }
  }

  /* ---------- старт ---------- */
  try { fbInit('stu') } catch (e) { return fail('Не вдалося завантажити сторінку. Оновіть її.') }
  const c = cleanCode(qs.get('t') || qs.get('c') || '');
  if (c.length === 6) join(c); else codeScreen();
})();
