/* Онлайн-тести · живий моніторинг запуску «Наживо»: оцінювання в кабінеті (варіант B), таблиця «учень × питання», деталі учня */
async function monitorView(sid) {
  let S = (await T('sessions/' + sid).once('value').catch(() => null))?.val();
  if (!S) { mainEl.append(el('div', { class: 'panel empty' }, 'Запуск не знайдено. ', el('a', { href: '#runs' }, 'До запусків'))); return }
  if (S.o !== TA.uid) { mainEl.append(el('div', { class: 'panel empty' }, 'Це не ваш запуск.')); return }
  const SKV = (await T('skeys/' + sid).once('value')).val() || {}, K = SKV.k || {}, KF = SKV.fix || {};   // ключі й історія їх виправлень
  let ATT = {}, CTL = {}, CL = {}, AL = {}, HRQ = {}, RES = {}, MAN = {}, ROS = {}, FBP = {}, open = null, sortBy = 'name', filt = 'all', demo = false, ready = false, pending = false, built = false;
  const subs = [];
  const on = (ref, fn) => { const h = s => { fn(s.val()); schedule() }; ref.on('value', h, e => toast(AE(e), 'err')); subs.push(() => ref.off('value', h)) };
  TA.cleanup.push(() => { subs.forEach(f => f()); clearInterval(tk); if (typeof QZ !== 'undefined') QZ.stop() });
  const base = location.href.split(/[?#]/)[0].replace(/teacher\.html$/, '');
  const link = base + '?t=' + S.code;
  const pctOf = r => r ? r.pct : 0;

  /* ---------- розмітка ---------- */
  const titleEl = el('h1', {}, S.title);
  const stateChip = el('span', { class: 'chip' });
  const ctlBox = el('div', { class: 'row' }), paceBox = el('div', { class: 'row' }), kpis = el('div', { class: 'kpis' });
  const timerEl = el('span', { class: 'codebig', style: { background: 'var(--none-bg)', color: 'var(--ink)' } });
  const cb = el('button', { class: 'g small', onclick: () => copyText(S.code, cb) }, '📋 Код'), lb = el('button', { class: 'g small', onclick: () => copyText(link, lb) }, '🔗 Посилання');
  const sortSel = el('select', { style: { width: 'auto' } }, el('option', { value: 'name' }, 'За прізвищем'), el('option', { value: 'prog' }, 'За прогресом'), el('option', { value: 'score' }, 'За балом'), el('option', { value: 'fx' }, 'За виходами'));
  sortSel.onchange = () => { sortBy = sortSel.value; draw() };
  const filtSel = el('select', { style: { width: 'auto' } }, el('option', { value: 'all' }, 'Усі учні'), el('option', { value: 'fx' }, 'Лише з виходами'), el('option', { value: 'notdone' }, 'Ще не здали'), el('option', { value: 'pend' }, 'Чекають перевірки'));
  filtSel.onchange = () => { filt = filtSel.value; draw() };
  const demoB = el('button', { class: 'g small', title: 'Сховати прізвища, бали й виходи для показу в Zoom', onclick: () => { demo = !demo; demoB.classList.toggle('on', demo); wrap.classList.toggle('demo', demo); draw() } }, '🎥 Демонстрація');
  const table = el('table', { class: 'mt' }), wrap = el('div', { class: 'mtable-w' }, table);
  const distBox = el('div', { class: 'panel', style: { display: 'none' } });
  const QZON = !!(S.set || {}).quiz, QREC = QZON && !!S.set.quiz.rec;           // вікторина; rec — записувати оцінку в журнал
  const qzBox = el('div', { class: 'panel qzpanel', style: { display: QZON ? '' : 'none' } });
  let tab = 'mon', statsKey = '';
  const statsBox = el('div', { style: { display: 'none' } });
  const tabsEl = el('div', { class: 'tabs', style: { margin: '4px 0 12px' } },
    el('button', { class: 'on', onclick: e => setTab('mon', e.target) }, '📡 Моніторинг'), (S.set || {}).poll ? '' : el('button', { onclick: e => setTab('stats', e.target) }, '📊 Статистика'),
    S.order.some(id => S.qs[id] && S.qs[id].t === 'poll') ? el('button', { onclick: e => setTab('poll', e.target) }, '🗳 Опитування') : '');
  function setTab(t, b) {
    tab = t; [...tabsEl.children].forEach(x => x.classList.toggle('on', x === b));
    const mon = t === 'mon'; wrap.style.display = mon ? '' : 'none'; statsBox.style.display = mon ? 'none' : '';
    mainEl.querySelectorAll('.monrow').forEach(x => x.style.display = mon ? '' : 'none');
    statsKey = ''; draw();
  }
  mainEl.append(
    el('div', { class: 'thead' }, el('button', { class: 'g small', onclick: () => location.hash = '#runs' }, '← Запуски'), titleEl, stateChip),
    el('div', { class: 'panel' },
      el('div', { class: 'mon-top' },
        el('div', {}, el('div', { class: 'mu small' }, S.clsName + (S.mode === 'train' ? ' · 🎯 тренування' + ((S.set || {}).tries ? ' · відповідь після ' + S.set.tries + ' невдалих перевірок' : '') : S.mode === 'window' ? ' · вікно часу · спроб: ' + ((S.set || {}).att >= 10 ? '∞' : ((S.set || {}).att || 1)) : ' · наживо') + (S.topic ? ' · ' + S.topic : '')), el('div', { class: 'codebig', title: 'Код для учнів' }, S.code)),
        el('div', { class: 'row' }, cb, lb, el('button', { class: 'g small', onclick: () => qrModal(S.title, link, S.code) }, '📱 QR'), el('button', { class: 'g small', title: 'Той самий тест з тими самими налаштуваннями — для іншого класу', onclick: () => relaunch(sid) }, '↻ Запустити ще раз')),
        el('div', { class: 'grow' }), timerEl),
      el('div', { class: 'row', style: { marginTop: '12px' } }, ctlBox, el('div', { class: 'grow' }), kpis),
      paceBox),
    distBox, qzBox, tabsEl, statsBox,
    el('div', { class: 'row monrow', style: { margin: '6px 0 10px' } }, sortSel, filtSel, demoB, el('div', { class: 'grow' }),
      el('span', { class: 'mu small' }, el('span', { class: 'chip st-ok' }, '✓'), ' ', el('span', { class: 'chip st-part' }, '½'), ' ', el('span', { class: 'chip st-bad' }, '✗'), ' ', el('span', { class: 'chip st-pend' }, '?'), ' ', el('span', { class: 'chip' }, '—'))),
    wrap);

  /* ---------- дані ---------- */
  on(T('sessions/' + sid), v => { if (v) S = v });
  on(T('att/' + sid), v => { ATT = v || {} });
  on(T('ctl/' + sid), v => { CTL = v || {} });
  on(T('claims/' + sid), v => { CL = v || {} });
  on(T('alias/' + sid), v => { AL = v || {} });
  if (S.order.some(id => S.qs[id] && S.qs[id].hq)) on(T('hreq/' + sid), v => { HRQ = v || {}; for (const k in lastW) delete lastW[k] });
  on(T('res/' + sid), v => { RES = v || {} });
  on(T('man/' + sid), v => { MAN = v || {} });
  on(db.ref('classes/' + TA.uid + '/' + S.cls + '/roster'), v => { ROS = v || {} });

  /* поточна (остання) спроба кожного пристрою */
  const latest = uid => { const a = ATT[uid] || {}; const ns = Object.keys(a).map(Number).filter(n => n > 0).sort((x, y) => y - x); return ns.length ? { n: ns[0], a: a[ns[0]] } : null };
  const fxList = a => Object.values(a.fx || {}).sort((x, y) => x.a - y.a);
  const fxTotal = a => fxList(a).reduce((s, x) => s + Math.max(0, x.b - x.a), 0) + (a.fo ? Math.max(0, now() - a.fo.a) : 0);
  const isOnline = a => a.on !== false && a.hb && now() - a.hb < 45000;
  const deadlineOf = (uid, a) => {
    const ex = (CTL[uid] || {}).extra || 0;
    if (winLike(S)) { let d = Infinity; if ((S.set || {}).limit && a && a.t0) d = Math.min(d, a.t0 + S.set.limit * 1000); if (S.closesAt) d = Math.min(d, S.closesAt); return d === Infinity ? 0 : d + ex }
    return S.endAt ? S.endAt + ex : 0;
  };

  /* ---------- оцінювання в кабінеті (варіант B) ---------- */
  const lastW = {};            // що вже записали: щоб не писати те саме повторно
  const sig = r => r.sc + '|' + Object.keys(r.q).map(k => r.q[k].st + r.q[k].f).join(',');
  function gradeAll() {
    const set = S.set || {}, u = {};
    for (const uid in ATT) for (const n in ATT[uid]) {
      const a = ATT[uid][n]; if (!a || a.mv) continue;
      const man = (MAN[uid] || {})[n] || null;
      const r = GR.attempt(S.qs, GR.qset(S, a.seed, a.sk), K, a.ans || {}, man, { partial: set.partial !== false, seed: a.seed, hints: HRQ[uid] || null, until: a.sub || now() });
      const key = uid + '/' + n, s = sig(r);
      const old = (RES[uid] || {})[n];
      if (lastW[key] !== s && !(old && sig(old) === s)) { u['tests/res/' + sid + '/' + key] = Object.assign({}, r, { srv: (old && old.srv) || null, tg: (old && old.tg) || null }); lastW[key] = s }
      // миттєва перевірка після кожної відповіді
      if (set.instant && a.st !== 'done') {
        const live = {}; Object.keys(a.ans || {}).forEach(id => { if (r.q[id] && r.q[id].st !== 'none') live[id] = r.q[id].st });
        const ls = JSON.stringify(live); if (FBP[key + 'L'] !== ls) { u['tests/fbl/' + sid + '/' + key] = live; FBP[key + 'L'] = ls }
      }
      // підсумок для учня
      if (a.st === 'done' && set.show !== 'none' && !winLike(S)) {
        const f = { lvl: set.show, sc: r.sc, mx: r.mx, pct: r.pct, gr: r.gr, cnt: r.cnt, pend: r.pend };
        if (set.show === 'marks' || set.show === 'keys') { f.q = {}; for (const id in r.q) f.q[id] = r.q[id].st }
        if (set.show === 'keys') { f.k = {}; f.ex = {}; for (const id in K) { const k = Object.assign({}, K[id]); if (k.ex) { f.ex[id] = k.ex; delete k.ex } delete k.crit; f.k[id] = k } }
        const fs = JSON.stringify(f);
        if (FBP[key] !== fs) { for (const kk in f) u['tests/fb/' + sid + '/' + key + '/' + kk] = f[kk]; FBP[key] = fs }
      }
    }
    if (Object.keys(u).length) db.ref().update(u).catch(e => console.warn('grade write', e));
  }

  /* ---------- перенесення відповідей на новий пристрій (після «розблокувати ім’я») ---------- */
  const merged = {};
  function autoMerge() {
    const bySk = {};
    for (const uid in ATT) { const L = latest(uid); if (L && !L.a.mv) (bySk[L.a.sk] = bySk[L.a.sk] || []).push({ uid, ...L }) }
    for (const sk in bySk) {
      const g = bySk[sk]; if (g.length < 2) continue;
      const cur = g.find(x => CL[sk] === x.uid); if (!cur) continue;
      g.filter(x => x !== cur).forEach(old => {
        const k = old.uid + '>' + cur.uid; if (merged[k]) return; merged[k] = 1;
        const u = {};
        if (old.a.st !== 'done' && !Object.keys(cur.a.ans || {}).length) {
          const base = 'tests/att/' + sid + '/' + cur.uid + '/' + cur.n + '/';
          ['ans', 'fx', 'fl', 'seed', 't0', 'cur', 'ub'].forEach(f => { if (old.a[f] != null) u[base + f] = old.a[f] });
          toast('Відповіді ' + fullName(old.a) + ' перенесено на новий пристрій', 'ok');
        }
        u['tests/att/' + sid + '/' + old.uid + '/' + old.n + '/mv'] = cur.uid;
        if (old.a.st !== 'done') u['tests/att/' + sid + '/' + old.uid + '/' + old.n + '/st'] = 'done';
        db.ref().update(u).catch(e => toast(AE(e), 'err'));
      });
    }
  }

  /* ---------- сповіщення в кабінеті ---------- */
  const prev = {};
  function notify() {
    if (!ready) { for (const uid in ATT) { const L = latest(uid); if (L) prev[uid] = { st: L.a.st, fx: Object.keys(L.a.fx || {}).length, lk: !!L.a.lk, fo: !!L.a.fo } } ready = true; return }
    for (const uid in ATT) {
      const L = latest(uid); if (!L || L.a.mv) continue;
      const a = L.a, p = prev[uid] || {}, nm = demo ? 'Учень' : fullName(a);
      if (a.st === 'done' && p.st && p.st !== 'done') toast('✓ ' + nm + ' здав(ла) тест', 'ok');
      if (!p.st && a.st) toast('👋 ' + nm + ' приєднався(лась)', '', 2500);
      const nfx = Object.keys(a.fx || {}).length;
      if (nfx > (p.fx || 0)) { const last = fxList(a).pop(); toast('👁 ' + nm + ': вихід зі сторінки на ' + fmtDur(last.b - last.a) + ' (всього ' + nfx + ')', 'warn') }
      if (a.lk && !p.lk) toast('🔒 ' + nm + ' — тест заблоковано після виходів. Розблокуйте в деталях учня.', 'err', 8000);
      prev[uid] = { st: a.st, fx: nfx, lk: !!a.lk, fo: !!a.fo };
    }
  }

  /* ---------- дії ---------- */
  const setMy = st => T('my/' + TA.uid + '/' + sid + '/state').set(st).catch(() => { });
  let closing = false;
  // вузол tests/win є лише у «Вікна часу»; для тренування запис у нього база відхилила б разом з усім оновленням
  const closeUpd = t => { const u = { ['tests/sessions/' + sid + '/closesAt']: t, ['tests/my/' + TA.uid + '/' + sid + '/closesAt']: t }; if (S.mode === 'window') u['tests/win/' + sid + '/c'] = t; return u };
  const act = {
    start: async () => { const lim = (S.set || {}).limit || 0; await T('sessions/' + sid).update({ state: 'run', startAt: SV(), endAt: lim ? now() + lim * 1000 : 0 }); setMy('run') },
    pause: async () => { await T('sessions/' + sid).update({ state: 'pause', pausedAt: now() }); setMy('pause') },
    resume: async () => { const d = S.pausedAt ? now() - S.pausedAt : 0; await T('sessions/' + sid).update({ state: 'run', pausedAt: null, endAt: S.endAt ? S.endAt + d : 0 }); setMy('run') },
    plus5: () => { if (S.endAt) T('sessions/' + sid + '/endAt').set(S.endAt + 300000) },
    finish: async (noAsk) => {
      if (noAsk !== true && !(await ask('Завершити тест для всіх?', 'Учні, які ще не здали, здадуть тест автоматично з тими відповідями, що встигли дати.', 'Завершити', true))) return;
      const u = { ['tests/sessions/' + sid + '/state']: 'done', ['tests/sessions/' + sid + '/endedAt']: SV(), ['tests/my/' + TA.uid + '/' + sid + '/state']: 'done', ['tests/my/' + TA.uid + '/' + sid + '/endedAt']: SV() };
      for (const uid in ATT) { const L = latest(uid); if (L && L.a.st !== 'done') { u['tests/att/' + sid + '/' + uid + '/' + L.n + '/st'] = 'done'; u['tests/att/' + sid + '/' + uid + '/' + L.n + '/why'] = 'teacher'; u['tests/att/' + sid + '/' + uid + '/' + L.n + '/sub'] = SV() } }
      await db.ref().update(u);
      if (SCRIPT_URL && (!QZON || QREC)) setTimeout(act.journal, 2500);   // дочекатися оцінок усіх здач
    },
    /* вікторина */
    qGo: async i => {
      const id = S.order[i], d = QZ.dur(S, id), u = { cq: i, qid: id, qph: 'q', qt0: SV(), qd: d, ['qz/' + id]: { t0: SV(), d } };
      if (S.state === 'lobby') Object.assign(u, { state: 'run', startAt: SV(), endAt: 0 });
      await T('sessions/' + sid).update(u); setMy('run');
    },
    qStop: async () => {
      const id = S.qid; if (!id || S.qph !== 'q') return;
      const u = { qph: 'r' };
      if (S.qs[id] && S.qs[id].t !== 'poll') { const k = Object.assign({}, K[id] || {}); delete k.crit; u['reveal/' + id] = k }
      await T('sessions/' + sid).update(u);
    },
    qEnd: async () => { await T('sessions/' + sid).update({ qph: 'end' }); await act.finish(true) },
    journal: async () => {
      const t = toast('📤 Записую в таблицю…', '', 60000);
      try { const r = await callScript('testJournal', { sid }, true); t.remove(); toast(r.ok ? '✓ Журнал у таблиці оновлено (спроб: ' + r.rows + ')' : '⚠ ' + r.error, r.ok ? 'ok' : 'err', 6000) }
      catch (e) { t.remove(); toast('⚠ Не вдалося звернутися до Apps Script: ' + e.message, 'err', 8000) }
    },
    /* закрити «Вікно часу» чи тренування: учні на сторінці здають самі (до 8 с), решту спроб здає кабінет, і стан одразу «завершено».
       Вузол win лишаємо: Apps Script за кілька хвилин дооцінить і допише журнал, а потім прибере його сам */
    closeNow: async () => {
      if (closing) return;
      if (!(await ask('Закрити тест зараз?', 'Нові спроби почати буде не можна. Учні, які зараз проходять, здадуть те, що встигли. Відкрити цей запуск знову не вийде.', 'Закрити', true))) return;
      if (closing || S.state === 'done') return;
      closing = true; draw();
      try {
        const t = S.closesAt ? Math.min(S.closesAt, now()) : now();
        await db.ref().update(closeUpd(t));
        const open = () => { const o = []; for (const uid in ATT) for (const n in ATT[uid]) { const a = ATT[uid][n]; if (a && a.st !== 'done' && !a.mv) o.push(uid + '/' + n) } return o };
        const till = Date.now() + 8000;
        const online = () => open().some(k => { const [uid, n] = k.split('/'); return isOnline(ATT[uid][n]) });   // хто пішов зі сторінки, на того не чекаємо
        while (online() && Date.now() < till) await new Promise(r => setTimeout(r, 300));
        const left = open(), u = { ['tests/sessions/' + sid + '/state']: 'done', ['tests/sessions/' + sid + '/endedAt']: SV(), ['tests/my/' + TA.uid + '/' + sid + '/state']: 'done', ['tests/my/' + TA.uid + '/' + sid + '/endedAt']: SV() };
        left.forEach(k => { const b = 'tests/att/' + sid + '/' + k + '/'; u[b + 'st'] = 'done'; u[b + 'why'] = 'teacher'; u[b + 'sub'] = SV(); u[b + 'fo'] = null });
        await db.ref().update(u);
        toast('⏹ ' + (S.mode === 'train' ? 'Тренування' : 'Тест') + ' закрито' + (left.length ? '. Здано автоматично: ' + left.length : ''), 'ok');
      } catch (e) { toast('⚠ Не вдалося закрити: ' + AE(e), 'err', 8000) }
      closing = false; draw();
    },
    editClose: () => {
      const inp = el('input', { type: 'datetime-local', value: toLocalInput(S.closesAt || Date.now() + 864e5) });
      let m = null;
      m = modal('Кінець вікна часу', el('label', {}, 'Закрити тест', inp), { foot: [el('button', { class: 'g', onclick: () => m.close() }, 'Скасувати'), el('button', { onclick: async () => { const v = fromLocalInput(inp.value); if (!v || v <= now()) { toast('Оберіть час у майбутньому', 'err'); return } try { await db.ref().update(closeUpd(v)); m.close(); toast('Новий кінець: ' + fmtDT(v), 'ok') } catch (e) { toast('⚠ ' + AE(e), 'err') } } }, 'Зберегти')] });
    },
    publish: async () => { await T('sessions/' + sid + '/pub').set(true); toast('Результати опубліковано: учні бачать їх на своїй сторінці', 'ok') },
    go: k => { const i = Math.max(0, Math.min(S.order.length - 1, k)); T('sessions/' + sid + '/cq').set(i) },
    reveal: () => { const id = S.order[S.cq || 0]; const k = Object.assign({}, K[id]); delete k.crit; T('sessions/' + sid + '/reveal/' + id).set(k) }
  };

  /* ---------- малювання ---------- */
  function schedule() {
    if (!built || pending) return; pending = true;
    // у фоновій вкладці requestAnimationFrame не спрацьовує — тоді таймер, щоб учні не чекали на оцінку
    // (і страховка, якщо вкладку сховали вже після запиту кадру)
    const run = () => { if (!pending) return; pending = false; autoMerge(); gradeAll(); notify(); draw() };
    if (!document.hidden) requestAnimationFrame(run);
    setTimeout(run, document.hidden ? 200 : 1000);
  }
  function rowsData() {
    const rows = [], seenSk = new Set();
    for (const uid in ATT) {
      const L = latest(uid); if (!L || L.a.mv) continue;
      const a = L.a, r = (RES[uid] || {})[L.n] || null;
      seenSk.add(a.sk);
      rows.push({ uid, n: L.n, a, r, my: GR.qset(S, a.seed, a.sk), nAns: Object.keys(a.ans || {}).length, fxN: Object.keys(a.fx || {}).length, fxT: fxTotal(a), ln: a.ln, fn: a.fn });
    }
    const missing = Object.keys(ROS).filter(k => !seenSk.has(k) && (!S.per || S.per[k])).map(k => ({ miss: true, sk: k, ln: ROS[k].ln, fn: ROS[k].fn }));
    return { rows, missing };
  }
  function draw() {
    const set = S.set || {}, { rows, missing } = rowsData(), N = S.order.length;
    // стан і кнопки
    const W = winLike(S), TRN = S.mode === 'train', wOpen = W && S.state !== 'done' && (!S.opensAt || now() >= S.opensAt) && (!S.closesAt || now() < S.closesAt);
    const SN = W && closing ? ['⏳ Закривається', 'st-part'] : W ? (S.state === 'done' || (S.closesAt && now() >= S.closesAt) ? [TRN ? '⏹ Тренування закрито' : '⏹ Вікно закрито', ''] : wOpen ? [TRN ? '🎯 Тренування відкрите' : '🟢 Вікно відкрите', 'st-ok'] : ['🕒 Ще не відкрито', 'st-part'])
      : { lobby: ['🟡 Лобі: учні заходять', ''], run: ['🟢 Тест триває', 'st-ok'], pause: ['⏸ Пауза', 'st-part'], done: ['⏹ Завершено', ''] }[S.state] || [S.state, ''];
    stateChip.textContent = SN[0]; stateChip.className = 'chip ' + SN[1];
    ctlBox.textContent = '';
    if (W) {
      ctlBox.append(el('span', { class: 'mu' }, '📅 ' + (S.opensAt ? fmtDT(S.opensAt) : '—') + ' → ' + (S.closesAt ? fmtDT(S.closesAt) : 'без кінцевої дати')));
      if (closing) ctlBox.append(el('span', { class: 'chip st-part' }, '⏳ Закриваю тест, учні здають відповіді…'));
      else if (S.state !== 'done') ctlBox.append(el('button', { class: 'g small', onclick: act.editClose }, '✎ Змінити кінець'), el('button', { class: 'danger small', onclick: act.closeNow }, S.closesAt && now() >= S.closesAt ? '⏹ Завершити' : '⏹ Закрити зараз'));
    }
    if (!W && S.state === 'lobby' && !QZON) ctlBox.append(el('button', { class: 'ok', onclick: act.start }, '▶ Старт (' + rows.length + ' у лобі)'));
    if (!W && S.state === 'run' && !QZON) ctlBox.append(el('button', { class: 'g', onclick: act.pause }, '⏸ Пауза'), el('button', { class: 'g', disabled: !S.endAt, title: S.endAt ? '' : 'Тест без ліміту часу', onclick: act.plus5 }, '＋5 хв усім'));
    if (!W && S.state === 'pause') ctlBox.append(el('button', { class: 'ok', onclick: act.resume }, '▶ Продовжити'));
    if (!W && S.state !== 'done') ctlBox.append(el('button', { class: 'danger', onclick: act.finish }, '⏹ Завершити для всіх'));
    if (SCRIPT_URL && !TRN && (!QZON || QREC) && (W || S.state === 'done')) ctlBox.append(el('button', { class: 'g small', title: 'Записати або оновити рядки на аркуші «Журнал онлайн тестування» (після ручних оцінок теж)', onclick: act.journal }, '📤 Журнал у таблиці'));
    if (set.show !== 'none' && set.when === 'pub') ctlBox.append(S.pub ? el('span', { class: 'chip st-ok' }, '✓ Результати опубліковано') : el('button', { onclick: act.publish, disabled: !rows.some(r => r.a.st === 'done') }, '📣 Опублікувати результати'));
    // темп за вчителем
    paceBox.textContent = ''; distBox.style.display = 'none';
    if (QZON) QZ.draw(qzBox, { S, rows, K, act, sid, link, distribution });
    if (set.pace === 'teacher' && S.state !== 'done' && !QZON) {
      const i = S.cq || 0, id = S.order[i];
      paceBox.style.marginTop = '12px';
      paceBox.append(el('b', {}, 'Питання ' + (i + 1) + ' з ' + N + ':'), el('span', { class: 'mu', style: { maxWidth: '420px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, qTitle(S.qs[id]).slice(0, 90)),
        el('button', { class: 'g small', disabled: i === 0, onclick: () => act.go(i - 1) }, '← Попереднє'),
        el('button', { class: 'small', disabled: i >= N - 1, onclick: () => act.go(i + 1) }, 'Наступне →'),
        (S.reveal || {})[id] ? el('span', { class: 'chip st-ok' }, 'відповідь показано') : el('button', { class: 'g small', onclick: act.reveal }, '👁 Показати відповідь класу'));
      distBox.style.display = ''; distBox.textContent = ''; distBox.append(el('b', {}, 'Відповіді класу на поточне питання'), distribution(id, rows, (uid, n) => openDrawer(uid, n)));
    }
    // показники
    const done = rows.filter(r => r.a.st === 'done').length, runN = rows.filter(r => r.a.st === 'run').length, wait = rows.filter(r => r.a.st === 'wait').length;
    kpis.textContent = '';
    [['не зайшли', missing.length], ['у лобі', wait], ['проходять', runN], ['здали', done]].forEach(([t, v]) => kpis.append(el('span', { class: 'kpi' }, el('b', {}, String(v)), t)));
    const cnt = statsData(S, ATT, RES, ROS).st; if (cnt.length) kpis.append(el('span', { class: 'kpi', title: 'За зарахованою спробою кожного учня' }, el('b', {}, fmtNum(cnt.reduce((s, x) => s + x.r.pct, 0) / cnt.length) + '%'), 'середній'));
    // таймер
    const dl = S.state === 'run' && S.endAt ? S.endAt - now() : S.state === 'pause' && S.endAt ? S.endAt - S.pausedAt : 0;
    timerEl.textContent = W ? (wOpen && S.closesAt ? '⏱ до закриття ' + (S.closesAt - now() > 864e5 ? Math.floor((S.closesAt - now()) / 864e5) + ' дн' : fmtClock(S.closesAt - now())) : '')
      : S.endAt && S.state !== 'done' && S.state !== 'lobby' ? '⏱ ' + fmtClock(dl) : S.state === 'lobby' ? (set.limit ? '⏱ ' + Math.round(set.limit / 60) + ':00' : '⏱ без ліміту') : '';
    timerEl.style.display = timerEl.textContent ? '' : 'none';
    // фільтр і сортування
    let list = rows.filter(r => filt === 'all' || (filt === 'fx' && r.fxN) || (filt === 'notdone' && r.a.st !== 'done') || (filt === 'pend' && r.r && r.r.pend));
    const cmp = { name: byName, prog: (x, y) => y.nAns - x.nAns || byName(x, y), score: (x, y) => pctOf(y.r) - pctOf(x.r) || byName(x, y), fx: (x, y) => y.fxN - x.fxN || y.fxT - x.fxT || byName(x, y) }[sortBy];
    list.sort(cmp);
    navUids = list.map(r => r.uid);
    // таблиця
    table.textContent = '';
    const hr = el('tr', {}, el('th', { class: 'sticky' }, 'Учень'));
    S.order.forEach((id, i) => hr.append(el('th', { title: (QTYPES[S.qs[id].t] || {}).n + ': ' + qTitle(S.qs[id]).slice(0, 120), style: { cursor: 'pointer' }, onclick: () => qStats(id, i, rows) }, 'П' + (i + 1))));
    ['Прогрес', 'Бал', 'Оцінка', 'Час', 'Виходи'].forEach(t => hr.append(el('th', {}, t)));
    const tb = el('tbody');
    list.forEach(rw => {
      const a = rw.a, r = rw.r, uid = rw.uid, lk = !!(a.lk || (CTL[uid] || {}).lock), onl = isOnline(a);
      const myOrder = set.pace === 'teacher' || set.shufQ === false ? rw.my : shuffled(rw.my, a.seed + '|Q');
      const curId = a.st === 'run' ? myOrder[a.cur || 0] : null;
      const stl = lk ? ['lock', '🔒 заблоковано'] : a.st === 'done' ? ['done', '✓ здано' + (a.why === 'time' ? ' (час)' : a.why === 'fx' ? ' (виходи)' : a.why === 'teacher' ? ' (вчитель)' : '')] : a.st === 'wait' ? ['', 'у лобі'] : ['run', 'зараз на П' + (S.order.indexOf(curId) + 1)];
      const tr = el('tr', { class: open === uid ? 'sel' : '', onclick: () => openDrawer(uid) },
        el('td', { class: 'sticky sname' }, el('span', { class: 'dot' + (a.st === 'done' ? '' : onl ? ' on' : ' lost'), title: a.st === 'done' ? '' : onl ? 'на зв’язку' : 'немає зв’язку' }),
          el('b', {}, demo ? '•••••' : fullName(a)), a.guest ? el('span', { class: 'tag' }, 'гість') : '', rw.n > 1 ? el('span', { class: 'tag' }, 'спроба ' + rw.n) : '',
          Object.values(AL).some(x => x && x.u === uid) ? el('span', { class: 'tag', title: 'Продовжував з іншого пристрою за PIN' }, '🔑') : '',
          a.st !== 'done' && !onl ? el('span', { class: 'tag off', title: 'Немає зв’язку з пристроєм учня. Відповіді збережено на пристрої й надійдуть, щойно зв’язок відновиться.' }, '📡 офлайн') : '',
          el('span', { class: 'stl ' + stl[0] }, stl[1])));
      S.order.forEach(id => {
        if (rw.my.indexOf(id) < 0) { tr.append(el('td', { class: 'c' }, el('span', { class: 'cell na', title: 'Це питання учневі не дісталося' }, '·'))); return }
        if (S.qs[id].t === 'poll') { const has = (a.ans || {})[id]; tr.append(el('td', { class: 'c' }, el('span', { class: 'cell poll' + (has ? ' a' : ''), title: has ? 'Опитування: ' + QV.ansText(S.qs[id], has.v) : 'Опитування: ще немає відповіді' }, has ? (demo ? '•' : '📊') : '—'))); return }
        const st = r && r.q[id] ? r.q[id].st : ((a.ans || {})[id] ? 'pend' : 'none');
        tr.append(el('td', { class: 'c' }, el('span', { class: 'cell st-' + st + (id === curId ? ' cur' : ''), title: ST_LBL[st] }, demo && st !== 'none' ? '•' : ST_SYM[st])));
      });
      tr.append(el('td', {}, el('span', { class: 'minibar' }, el('i', { style: { width: (rw.my.length ? rw.nAns / rw.my.length * 100 : 0) + '%' } })), rw.nAns + '/' + rw.my.length),
        el('td', { class: 'scol mono' }, r ? fmtNum(r.sc) + '/' + fmtNum(r.mx) : '—'),
        el('td', { class: 'scol mono', style: { fontWeight: 800 } }, r && a.st === 'done' ? (r.pend ? r.gr + '*' : String(r.gr)) : r ? el('span', { class: 'mu' }, String(r.gr)) : '—'),
        el('td', { class: 'mono small' }, a.t0 ? fmtDur((a.sub || now()) - (S.startAt && S.startAt > a.t0 ? S.startAt : a.t0)) : '—'),
        el('td', { class: 'fxcol mono' + (a.fo ? ' fxcell out' : rw.fxN ? ' fxcell' : ''), title: a.fo ? 'Зараз поза сторінкою з ' + fmtHMS(a.fo.a) : '' }, rw.fxN || a.fo ? (rw.fxN + (a.fo ? '+1' : '')) + ' · ' + fmtDur(rw.fxT) : '—'));
      tb.append(tr);
    });
    if (missing.length && (filt === 'all' || filt === 'notdone')) {
      const names = missing.sort(byName).map(m => demo ? '•••' : fullName(m)).join(', ');
      tb.append(el('tr', { style: { cursor: 'default' } }, el('td', { class: 'sticky sname', style: { verticalAlign: 'top' } }, el('span', { class: 'dot' }), el('b', {}, 'Не зайшли: ' + missing.length)),
        el('td', { colspan: N + 5, class: 'mu small', style: { textAlign: 'left', whiteSpace: 'normal' } }, names)));
    }
    // підсумковий рядок: % правильних на кожне питання
    const fr = el('tr', {}, el('td', { class: 'sticky' }, '% правильних'));
    S.order.forEach(id => {
      if (S.qs[id].t === 'poll') { const n = rows.filter(x => (x.a.ans || {})[id]).length; fr.append(el('td', { title: 'Опитування: відповіли ' + n }, n ? '📊 ' + n : '—')); return }
      const got = rows.filter(x => x.r && x.r.q[id] && x.r.q[id].st !== 'none');
      const ok = got.filter(x => x.r.q[id].st === 'ok').length, part = got.filter(x => x.r.q[id].st === 'part').length;
      fr.append(el('td', { title: got.length ? 'Відповіли ' + got.length + ': ✓' + ok + ' ½' + part : 'Ще ніхто не відповів' }, got.length ? Math.round((ok + part / 2) / got.length * 100) + '' : '—'));
    });
    fr.append(el('td', {}), el('td', {}), el('td', {}), el('td', {}), el('td', {}));
    table.append(el('thead', {}, hr), tb, el('tfoot', {}, fr));
    if (!rows.length && !missing.length) tb.append(el('tr', {}, el('td', { colspan: N + 6, class: 'empty' }, 'Поки ніхто не зайшов. Покажіть учням код ', el('b', { class: 'mono' }, S.code), ' або QR-код.')));
    if (tab === 'stats') {
      const k = JSON.stringify(RES).length + '|' + JSON.stringify(MAN).length + '|' + Object.keys(ATT).map(u => Object.keys(ATT[u] || {}).map(n => (ATT[u][n] || {}).st).join()).join();
      if (k !== statsKey) { statsKey = k; const sc = scrollY; statsBox.textContent = ''; statsBox.append(statsPanel(S, K, ATT, RES, ROS, { sid, kf: KF, qStats: (id, i) => qStats(id, i, rowsData().rows), openDrawer })); scrollTo(0, sc) }
    }
    if (tab === 'poll') {
      const k = 'P' + POLL.sig(S, ATT);
      if (k !== statsKey) { statsKey = k; const sc = scrollY, full = document.fullscreenElement && statsBox.contains(document.fullscreenElement); if (!full) { statsBox.textContent = ''; statsBox.append(POLL.panel(S, ATT)); scrollTo(0, sc) } else { const nb = POLL.panel(S, ATT); const old = statsBox.querySelector('.pollpanel'); old.textContent = ''; [...nb.childNodes].forEach(x => old.append(x)) } }
    }
    if (open && !(drawer && drawer.contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))) drawDrawer();
  }

  /* розподіл відповідей на питання */
  let namesHidden = false, navUids = [];
  function distribution(id, rows, goStu) {
    const q = S.qs[id], k = K[id] || {}, box = el('div', { class: 'dist' + (namesHidden ? ' hidenames' : '') });
    const had = rows.filter(r => !r.my || r.my.includes(id));
    const got = had.filter(r => (r.a.ans || {})[id]).map(r => ({ r, v: r.a.ans[id].v, st: r.r && r.r.q[id] ? r.r.q[id].st : 'pend' }));
    const answers = got.map(x => x.v);
    const nm = x => el('button', { type: 'button', class: 'nmchip st-' + x.st, title: 'Відкрити картку учня', onclick: () => goStu && goStu(x.r.uid, x.r.n) }, demo ? '•••' : fullName(x.r.a));
    const names = list => list.length ? el('div', { class: 'nmlist' }, list.map(nm)) : '';
    const bar = (label, n, key, total, color) => el('div', { class: 'distrow' + (key ? ' key' : '') }, el('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, label),
      el('span', { class: 'b' }, el('i', { style: Object.assign({ width: (total ? n / total * 100 : 0) + '%' }, color ? { background: color } : {}) })), el('b', { class: 'mono' }, String(n)));
    const pick = (o, i, C) => { const who = got.filter(x => Array.isArray(x.v) ? x.v.includes(o.id) : x.v === o.id); box.append(bar((C.includes(o.id) ? '✓ ' : '') + (o.t || '🖼 ' + (i + 1)), who.length, C.includes(o.id), answers.length), names(who)) };
    if (['one', 'multi', 'img', 'tf'].includes(q.t)) {
      const opts = q.t === 'tf' ? [{ id: true, t: q.lbl === 'tf' ? 'Правда' : 'Так' }, { id: false, t: q.lbl === 'tf' ? 'Хибність' : 'Ні' }] : q.opts;
      const C = q.t === 'tf' ? [!!k.v] : [].concat(k.c || []);
      opts.forEach((o, i) => pick(o, i, C));
    } else if (IX.choices(q, k)) {
      const { opts, C } = IX.choices(q, k);
      opts.forEach((o, i) => pick(o, i, C));
    } else if (q.t === 'area' && q.mode === 'pin') {
      box.append(IX.heat(q, k, answers));
      [['ok', '✓ Правильне місце'], ['part', '½ Частково'], ['bad', '✗ Не туди']].forEach(([st, t]) => { const w = got.filter(x => x.st === st); if (w.length) box.append(el('div', { class: 'mu small', style: { marginTop: '8px' } }, t + ': ' + w.length), names(w)) });
    } else if (IX.items(q, k, {})) {
      const base = IX.items(q, k, {});
      box.append(el('div', { class: 'mu small', style: { marginBottom: '4px' } }, 'Скільки учнів виконали кожен елемент правильно (під смугою — хто помилився):'));
      base.forEach((x, i) => {
        const bad = got.filter(g => !IX.items(q, k, g.v)[i].ok);
        box.append(bar(x.n, got.length - bad.length, false, got.length, 'var(--ok)'), bad.length ? el('div', { class: 'nmlist' }, el('span', { class: 'mu small' }, '✗ '), bad.map(nm)) : '');
      });
    } else if (q.t === 'calc' || q.t === 'essay') {
      [['ok', '✓ Правильно'], ['part', '½ Частково'], ['bad', '✗ Неправильно'], ['pend', '… Чекає перевірки']].forEach(([st, t]) => {
        const w = got.filter(x => x.st === st); if (!w.length) return;
        box.append(bar(t, w.length, st === 'ok', got.length), el('div', { class: 'nmlist' }, w.map(x => el('span', { class: 'nmwrap' }, nm(x), q.t === 'calc' ? el('span', { class: 'mono small mu' }, ' ' + QV.ansText(q, x.v)) : ''))));
      });
    } else {
      const grp = {}; got.forEach(x => { const t = QV.ansText(q, x.v); (grp[t] = grp[t] || []).push(x) });
      const keys = Object.keys(grp).sort((a, b) => grp[b].length - grp[a].length);
      keys.slice(0, 15).forEach(t => box.append(bar((grp[t][0].st === 'ok' ? '✓ ' : '') + t, grp[t].length, grp[t][0].st === 'ok', got.length), names(grp[t])));
      if (keys.length > 15) box.append(el('div', { class: 'mu small' }, 'Ще ' + (keys.length - 15) + ' різних відповідей — дивіться в картках учнів.'));
    }
    const none = had.filter(r => !(r.a.ans || {})[id]).map(r => ({ r, st: 'none' }));
    if (none.length) box.append(el('div', { class: 'mu small', style: { marginTop: '10px' } }, '— Не відповіли: ' + none.length), names(none));
    box.append(el('div', { class: 'mu small', style: { marginTop: '8px' } }, 'Відповіли: ' + answers.length + (had.length < rows.length ? ' · питання дісталося ' + had.length + ' з ' + rows.length : '')));
    return box;
  }
  function qStats(id, i, rows) {
    const q = S.qs[id];
    if (q.t === 'poll') { modal('Питання ' + (i + 1) + ' · 📊 ' + POLL.KINDS[q.pk], el('div', {}, mdEl(q.text, 'qtext'), POLL.chart(q, POLL.collect(S, ATT, id), !demo && !namesHidden)), { cls: 'mid' }); return }
    const fixB = el('button', { class: 'g small', title: 'Змінити правильну відповідь у цьому запуску й перерахувати бали всіх учнів', onclick: () => { m.close(); KEYFIX.open({ sid, S, id, i, K, onSaved: keyFixed }) } }, '✎ Виправити ключ');
    const dist = distribution(id, rows, (uid, n) => { m.close(); setTimeout(() => openDrawer(uid, n), 0) });
    const hideB = el('button', { class: 'g small', title: 'Сховати імена учнів, щоб показати вікно класу на проекторі', onclick: () => { namesHidden = !namesHidden; dist.classList.toggle('hidenames', namesHidden); hideB.textContent = namesHidden ? '👁 Показати імена' : '👁 Сховати імена' } }, namesHidden ? '👁 Показати імена' : '👁 Сховати імена');
    const m = modal('Питання ' + (i + 1) + ' · ' + QTYPES[q.t].n, el('div', {},
      KF[id] ? el('div', { class: 'banner warn small' }, '✎ Ключ цього питання змінено ' + fmtDT(KF[id].at) + '. Бали перераховано.') : '',
      q.t === 'calc' ? mdEl(q.text, 'qtext') : q.text ? mdEl(q.text, 'qtext') : el('div', { class: 'qtext' }, qTitle(q)), q.img ? el('img', { src: q.img, class: 'qimg', alt: '' }) : '',
      el('div', { class: 'row', style: { margin: '8px 0' } }, el('span', { class: 'key grow' }, 'Правильно: ' + (QV.keyText(q, K[id] || {}) || '—')), hideB, fixB),
      dist), { cls: 'mid' });
  }
  /* після виправлення ключа: перерахунок у кабінеті + оновлення журналу в таблиці */
  function keyFixed(id) {
    KF[id] = { at: now() }; statsKey = '';
    for (const k in lastW) delete lastW[k];
    gradeAll(); draw();
    const anyDone = Object.values(ATT).some(o => Object.values(o || {}).some(a => a && a.st === 'done'));
    if (anyDone && typeof SCRIPT_URL !== 'undefined' && SCRIPT_URL && (S.mode === 'window' || S.state === 'done') && S.mode !== 'train' && (!QZON || QREC)) act.journal();
  }

  /* ---------- деталі учня ---------- */
  let drawer = null;
  let openN = null;
  function openDrawer(uid, n) { open = uid; openN = n || null; if (!drawer) { drawer = el('aside', { class: 'drawer', role: 'dialog', 'aria-label': 'Деталі учня' }); document.body.append(drawer); TA.cleanup.push(() => drawer && drawer.remove()) } drawDrawer(); draw() }
  function printCard() {
    if (!drawer) return;
    document.body.classList.add('prdrawer');
    const off = () => { document.body.classList.remove('prdrawer'); removeEventListener('afterprint', off) };
    addEventListener('afterprint', off); setTimeout(() => { window.print(); setTimeout(off, 1500) }, 50);
  }
  function closeDrawer() { open = null; if (drawer) { drawer.remove(); drawer = null } draw() }
  const escK = e => { if (e.key === 'Escape' && drawer && !document.querySelector('.mback')) closeDrawer() };
  addEventListener('keydown', escK); TA.cleanup.push(() => removeEventListener('keydown', escK));
  function drawDrawer() {
    if (!drawer || !open) return;
    const L = openN && ATT[open] && ATT[open][openN] ? { n: openN, a: ATT[open][openN] } : latest(open); if (!L) return closeDrawer();
    const a = L.a, uid = open, n = L.n, r = (RES[uid] || {})[n], ctl = CTL[uid] || {}, lk = !!(a.lk || ctl.lock);
    const aBase = 'att/' + sid + '/' + uid + '/' + n;
    const sc = drawer.querySelector('.dbody') ? drawer.querySelector('.dbody').scrollTop : 0;
    drawer.textContent = '';
    const body = el('div', { class: 'dbody' });
    const pos = navUids.indexOf(uid), goN = d => { const u = navUids[pos + d]; if (u) { open = u; openN = null; drawDrawer(); draw() } };
    drawer.append(el('header', {}, el('h3', {}, fullName(a)),
      el('button', { class: 'ib', title: 'Попередній учень', 'aria-label': 'Попередній учень', disabled: pos <= 0, onclick: () => goN(-1) }, '‹'),
      el('button', { class: 'ib', title: 'Наступний учень', 'aria-label': 'Наступний учень', disabled: pos < 0 || pos >= navUids.length - 1, onclick: () => goN(1) }, '›'),
      el('button', { class: 'ib', title: 'Друк або збереження в PDF', 'aria-label': 'Друк', onclick: printCard }, '🖨'),
      el('button', { class: 'ib', 'aria-label': 'Закрити', onclick: closeDrawer }, '✕')), body);
    const t0 = S.startAt && S.startAt > a.t0 ? S.startAt : a.t0, t1 = a.sub || now();
    const allN = Object.keys(ATT[uid] || {}).map(Number).filter(x => x > 0 && !ATT[uid][x].mv).sort((x, y) => x - y);
    if (allN.length > 1) body.append(el('div', { class: 'row', style: { marginBottom: '8px' } }, el('span', { class: 'mu small' }, 'Спроба:'),
      allN.map(x => { const rr = (RES[uid] || {})[x]; return el('button', { class: 'g small' + (x === n ? ' on' : ''), onclick: () => { openN = x; drawDrawer() } }, x + (rr ? ' · ' + rr.gr : '')) })));
    body.append(el('div', { class: 'mu small' }, [a.cls, a.guest ? 'гість' + (a.note ? ' (' + a.note + ')' : '') : '', a.dev, 'спроба ' + n, a.t0 ? 'початок ' + fmtDT(a.t0) : '', a.sub ? 'здано ' + fmtHM(a.sub) : ''].filter(Boolean).join(' · ')),
      el('div', { class: 'kpis', style: { margin: '10px 0' } },
        el('span', { class: 'kpi' }, el('b', {}, r ? fmtNum(r.sc) + '/' + fmtNum(r.mx) : '—'), 'балів'),
        el('span', { class: 'kpi' }, el('b', {}, r ? r.gr + (r.pend ? '*' : '') : '—'), 'оцінка'),
        el('span', { class: 'kpi' }, el('b', {}, a.t0 ? fmtDur(t1 - t0) : '—'), 'час'),
        el('span', { class: 'kpi' }, el('b', {}, String(Object.keys(a.fx || {}).length)), 'виходів')),
      r ? el('div', { class: 'cnts' }, ['ok', 'part', 'bad', 'none', 'pend'].map(k => el('span', { class: 'chip st-' + k }, ST_SYM[k] + ' ' + r.cnt[k]))) : '');
    // дії
    const acts = el('div', { class: 'row', style: { margin: '12px 0' } });
    if (a.st !== 'done') {
      acts.append(el('button', { class: 'g small', disabled: !deadlineOf(uid, a), onclick: () => T('ctl/' + sid + '/' + uid + '/extra').set((ctl.extra || 0) + 300000) }, '＋5 хв'));
      acts.append(lk ? el('button', { class: 'ok small', onclick: () => { T('ctl/' + sid + '/' + uid + '/lock').set(null); T(aBase).update({ lk: null, ub: Object.keys(a.fx || {}).length }) } }, '🔓 Розблокувати')
        : el('button', { class: 'g small', onclick: () => T('ctl/' + sid + '/' + uid + '/lock').set(true) }, '🔒 Заблокувати'));
      acts.append(el('button', { class: 'g small', onclick: async () => { if (await ask('Завершити спробу?', 'Тест учня буде здано з поточними відповідями.', 'Завершити', true)) T(aBase).update({ st: 'done', why: 'teacher', sub: SV() }) } }, '⏹ Завершити спробу'));
    } else if (S.state !== 'done' && S.mode !== 'train' && (!winLike(S) || !S.closesAt || now() < S.closesAt)) {
      acts.append(el('button', { class: 'g small', onclick: async () => { if (await ask('Дозволити ще одну спробу?', 'Учень побачить кнопку «Почати спробу ' + (n + 1) + '». Попередня спроба збережеться.', 'Дозволити')) T('ctl/' + sid + '/' + uid + '/allow/' + (n + 1)).set(true) } }, '↻ Дозволити ще спробу'));
    }
    acts.append(el('button', { class: 'g small', title: 'Учень зможе увійти під своїм іменем з іншого пристрою. Відповіді перенесуться, поки цей кабінет відкритий.', onclick: async () => { if (await ask('Розблокувати ім’я?', 'Учень зможе увійти під цим іменем з іншого пристрою (наприклад, після збою). Відповіді перенесуться автоматично, поки цей кабінет відкритий.', 'Розблокувати')) { await T('claims/' + sid + '/' + a.sk).remove(); toast('Ім’я розблоковано') } } }, '🔑 Розблокувати ім’я'));
    if (a.sk) acts.append(el('button', { class: 'g small', title: 'Постійний PIN учня: для тестів з PIN і для входу з іншого пристрою', onclick: () => PINS.forStudent(S.cls, a.sk, fullName(a)) }, '🔑 PIN'));
    if (a.guest && S.cls) acts.append(el('button', { class: 'g small', onclick: async () => { const k = slug(a.fn + ' ' + a.ln); await db.ref('classes/' + TA.uid + '/' + S.cls + '/roster/' + k).set({ ln: a.ln, fn: a.fn }); toast(fullName(a) + ' додано до списку класу ' + S.clsName, 'ok') } }, '＋ До списку класу'));
    body.append(acts);
    const viaPin = Object.values(AL).filter(x => x && x.u === uid).map(x => x.at).sort();
    if (viaPin.length) body.append(el('div', { class: 'banner small' }, '🔑 Входив з іншого пристрою за PIN: ' + viaPin.map(fmtDT).join(', ')));
    if (lk) body.append(el('div', { class: 'banner err' }, a.lk ? '🔒 Тест заблоковано автоматично після ' + Object.keys(a.fx || {}).length + ' виходів.' : '🔒 Тест заблоковано вами.'));
    // стрічка часу: на якому питанні був учень + виходи зі сторінки
    const fx = fxList(a);
    const myOrd = (() => { const m = GR.qset(S, a.seed, a.sk); const ss = S.set || {}; return ss.pace === 'teacher' || ss.shufQ === false ? m : shuffled(m, a.seed + '|Q') })();
    const canon = pos1 => { const qid = myOrd[pos1 - 1]; const k = S.order.indexOf(qid); return k < 0 ? pos1 : k + 1 };
    const nv = Object.values(a.nv || {}).filter(x => x && x.a).sort((x, y) => x.a - y.a);
    if (nv.length || fx.length || a.fo) {
      const span = Math.max(1, t1 - t0), tl = el('div', { class: 'tl2', role: 'img', 'aria-label': 'Стрічка часу учня' });
      nv.forEach((x, k) => {
        const s0 = Math.max(t0, x.a), s1 = Math.min(t1, k + 1 < nv.length ? nv[k + 1].a : t1); if (s1 <= s0) return;
        const c = canon(x.q);
        tl.append(el('i', { class: 'seg', title: 'П' + c + ' · ' + fmtHMS(s0) + '–' + fmtHMS(s1) + ' (' + fmtDur(s1 - s0) + ')', style: { left: (s0 - t0) / span * 100 + '%', width: Math.max(.3, (s1 - s0) / span * 100) + '%', background: 'hsl(' + (c * 47 % 360) + ' 62% 58%)' } }, (s1 - s0) / span > .06 ? 'П' + c : ''));
      });
      fx.concat(a.fo ? [{ a: a.fo.a, b: now(), q: a.fo.q }] : []).forEach(x => tl.append(el('b', { class: 'out', title: 'Поза сторінкою ' + fmtHMS(x.a) + '–' + fmtHMS(x.b), style: { left: Math.max(0, (x.a - t0) / span * 100) + '%', width: Math.max(.4, (x.b - x.a) / span * 100) + '%' } })));
      const mins = span / 60000, stepM = mins <= 12 ? 1 : mins <= 30 ? 5 : mins <= 90 ? 10 : 30, ticks = el('div', { class: 'tlt mono' });
      for (let m = 0; m <= mins; m += stepM) ticks.append(el('span', { style: { left: (m * 60000 / span * 100) + '%' } }, m + ' хв'));
      body.append(el('h3', { style: { marginTop: '14px' } }, 'Стрічка часу'), tl, ticks,
        el('div', { class: 'mu small', style: { marginTop: '18px' } }, nv.length ? 'Кольором — на якому питанні був учень (наведіть, щоб побачити час). ' : '', fx.length || a.fo ? 'Червоне — поза сторінкою.' : ''));
      if (fx.length || a.fo) body.append(el('div', { class: 'mu small' }, 'Виходи: ' + fx.length + (a.fo ? ' (+ зараз)' : '') + ' · ' + fmtDur(fxTotal(a)) + ' — ' + fx.map(x => fmtHMS(x.a) + '–' + fmtHMS(x.b) + ' (' + fmtDur(x.b - x.a) + ', П' + canon(x.q) + ({ blur: ', інше вікно', fs: ', вихід із повного екрана' }[x.why] || '') + ')').join('; ') + (a.fo ? (fx.length ? '; ' : '') + 'зараз поза сторінкою з ' + fmtHMS(a.fo.a) : '')));
    }
    // відповіді
    body.append(el('h3', { style: { marginTop: '14px' } }, 'Відповіді'));
    S.order.forEach((id, i) => {
      if (GR.qset(S, a.seed, a.sk).indexOf(id) < 0) return;
      const q = S.qs[id], v = ((a.ans || {})[id] || {}).v, rq = r && r.q[id] || { st: 'none', s: 0 }, pts = q.pts == null ? 1 : q.pts;
      if (q.t === 'poll') { body.append(el('div', { class: 'dq' }, el('div', { class: 'row' }, el('b', {}, 'П' + (i + 1)), el('span', { class: 'chip' }, '📊 Опитування')), mdEl(q.text, 'qtext'), el('div', {}, 'Відповідь: ', el('span', { class: 'ans' }, QV.ansText(q, v))))); return }
      const manV = ((MAN[uid] || {})[n] || {})[id];
      const inp = el('input', { type: 'number', min: 0, max: pts, step: '0.25', value: manV != null ? Math.round(manV * pts * 100) / 100 : '', placeholder: q.t === 'essay' ? 'бал' : fmtNum(rq.s), style: { width: '80px', minHeight: '34px', padding: '4px 8px' }, 'aria-label': 'Бал вручну' });
      inp.onchange = () => { const x = inp.value === '' ? null : Math.max(0, Math.min(pts, parseFloat(String(inp.value).replace(',', '.')) || 0)) / pts; T('man/' + sid + '/' + uid + '/' + n + '/' + id).set(x == null ? null : Math.round(x * 10000) / 10000) };
      body.append(el('div', { class: 'dq st-' + rq.st },
        el('div', { class: 'row' }, el('b', {}, 'П' + (i + 1)), el('span', { class: 'chip st-' + rq.st }, ST_SYM[rq.st] + ' ' + ST_LBL[rq.st]), el('span', { class: 'grow mono small' }, fmtNum(rq.s) + ' / ' + fmtNum(pts),
          (a.tq || {})[id] != null ? el('span', { class: 'mu', title: 'Час на питанні (без часу поза сторінкою)' }, ' · ⏱ ' + fmtDur((a.tq[id] || 0) * 1000) + (q.lim ? ' з ' + fmtDur(q.lim * 1000) : '')) : '',
          ((a.ans || {})[id] || {}).c > 1 ? el('span', { class: 'mu', title: 'Скільки разів учень змінював відповідь' }, ' · змін: ' + a.ans[id].c) : '',
          rq.h ? el('span', { class: 'tag', title: 'Учень відкрив підказку — бал знижено до ' + (q.hk == null ? 70 : q.hk) + ' %' }, '💡 підказка') : '',
          (a.ck || {})[id] ? el('span', { class: 'mu', title: 'Тренування: скільки разів учень натискав «Перевірити»' }, ' · перевірок: ' + a.ck[id].n + (a.ck[id].rv ? ' · показано відповідь' : a.ck[id].ok && a.ck[id].last !== 'seen' ? ' · ✓' : '')) : ''),
          el('label', { class: 'small', style: { margin: 0, display: 'flex', gap: '6px', alignItems: 'center' }, title: 'Виставити бал вручну (порожньо — автоматично)' }, '✎', inp)),
        q.t === 'calc' ? mdEl(GR.calcText(q, GR.calcVals(q, a.seed)), 'qtext') : q.text ? mdEl(q.text.length > 400 ? q.text.slice(0, 400) + '…' : q.text, 'qtext') : el('div', { class: 'qtext' }, qTitle(q)),
        el('div', {}, 'Відповідь: ', el('span', { class: 'ans' }, QV.ansText(q, v))),
        q.t !== 'essay' || (K[id] || {}).sample ? el('div', { class: 'key' }, 'Правильно: ' + QV.keyText(q, K[id], a.seed), KF[id] ? el('span', { class: 'chip st-part', style: { marginLeft: '6px' } }, 'ключ змінено') : '') : '',
        q.t === 'essay' && (K[id] || {}).crit ? el('div', { class: 'mu small' }, 'Критерії: ' + K[id].crit) : ''));
    });
    body.scrollTop = sc;
  }

  /* ---------- годинник: таймер, дедлайн ---------- */
  const tk = setInterval(() => {
    if (!winLike(S) && S.state === 'run' && S.endAt) {
      const u = {};
      for (const uid in ATT) { const L = latest(uid); if (L && !L.a.mv && L.a.st !== 'done' && now() > deadlineOf(uid) + 5000) { const b = 'tests/att/' + sid + '/' + uid + '/' + L.n + '/'; u[b + 'st'] = 'done'; u[b + 'why'] = 'time'; u[b + 'sub'] = SV() } }
      if (Object.keys(u).length) db.ref().update(u).catch(() => { });
    }
    draw();
  }, 2000);
  built = true; schedule();
}
