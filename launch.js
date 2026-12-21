/* Онлайн-тести · запуск тесту (сесія), список запусків, архів і видалення */
async function launchDialog(tid, from) {     // from — сесія, з якої «↻ Запустити ще раз»
  const D = (await tdef(tid).once('value')).val();
  if (!D || !(D.order || []).length) return toast('У тесті немає питань');
  D.qs = D.qs || {};
  const hasDraw = D.order.some(id => D.qs[id] && D.qs[id].t === 'pool') || +((D.set || {}).pick || 0) > 0;
  if (hasDraw) await BANK.load();
  const bad = D.order.map((id, i) => problems(D.qs[id]).length ? i + 1 : 0).filter(Boolean);
  const cls = Object.keys(TA.classes).map(k => ({ k, name: TA.classes[k].name || k, n: Object.keys(TA.classes[k].roster || {}).length })).sort((a, b) => a.name.localeCompare(b.name, 'uk', { numeric: true }));
  const csel = el('select', {}, cls.length ? cls.map(c => el('option', { value: c.k }, c.name + ' (' + c.n + ' уч.)')) : el('option', { value: '' }, 'Класів немає — створіть клас у Клас-коді'));
  const PER = D.per && D.per.map && TA.classes[D.per.cls] ? D.per : null;     // «кожному своє»: лише той клас, для якого зібрано помилки
  if (PER) { csel.value = PER.cls; csel.disabled = true }
  const mode = el('select', {}, el('option', { value: 'live' }, 'Наживо — я на уроці, бачу все в кабінеті'), el('option', { value: 'window' }, 'Вікно часу — учні проходять самостійно в заданий проміжок'), el('option', { value: 'train' }, '🎯 Тренування — без оцінки, з перевіркою кожної відповіді'), el('option', { value: 'quiz' }, '🏆 Вікторина — питання по одному на час, бали за швидкість, таблиця лідерів'));
  /* поля «Вікна часу» */
  const t0 = new Date(); t0.setSeconds(0, 0);
  const t1 = new Date(t0.getTime() + 7 * 864e5); t1.setHours(23, 59, 0, 0);
  const opens = el('input', { type: 'datetime-local', value: toLocalInput(t0.getTime()) });
  const closes = el('input', { type: 'datetime-local', value: toLocalInput(t1.getTime()) });
  const noClose = el('input', { type: 'checkbox' }); noClose.onchange = () => { closes.disabled = noClose.checked };
  const attSel = el('select', {}, [1, 2, 3, 4, 5].map(n => el('option', { value: n }, String(n))), el('option', { value: 10 }, 'без обмеження'));
  const keepSel = el('select', {}, el('option', { value: 'best' }, 'найкраща'), el('option', { value: 'last' }, 'остання'), el('option', { value: 'avg' }, 'середня'));
  const tg = el('input', { type: 'checkbox', checked: true });
  const gapI = el('input', { type: 'number', min: '0', max: '1440', value: '0', style: { width: '110px' } });
  const gapRow = el('label', { title: 'Скільки хвилин учень має зачекати після здачі, перш ніж почати наступну спробу' }, 'Пауза між спробами, хв (0 — без паузи)', gapI);
  const keepRow = el('label', {}, 'Що йде в журнал', keepSel);
  attSel.onchange = () => { keepRow.style.display = gapRow.style.display = +attSel.value > 1 ? '' : 'none' }; keepRow.style.display = gapRow.style.display = 'none';
  const winBox = el('div', { class: 'fieldset', style: { display: 'none' } }, el('legend', {}, 'Вікно часу'),
    el('div', { class: 'grid2' }, el('label', {}, 'Відкрити', opens), el('label', {}, 'Закрити', closes)),
    el('label', { class: 'chk' }, noClose, 'Без кінцевої дати (закрию вручну)'),
    el('div', { class: 'grid2' }, el('label', {}, 'Кількість спроб', attSel), keepRow), gapRow,
    el('label', { class: 'chk' }, tg, 'Сповіщення в Telegram про кожного, хто здав'),
    el('p', { class: 'mu small' }, 'Ліміт часу з налаштувань діє на кожну спробу. Оцінює Apps Script, тож кабінет може бути закритим.'));
  /* поля тренування */
  const trClose = el('input', { type: 'datetime-local', value: toLocalInput(t1.getTime()), disabled: true });
  const trNo = el('input', { type: 'checkbox', checked: true }); trNo.onchange = () => { trClose.disabled = trNo.checked };
  const triesSel = el('select', {}, el('option', { value: 1 }, 'після 1-ї невдалої перевірки'), el('option', { value: 2, selected: true }, 'після 2-х невдалих перевірок'), el('option', { value: 3 }, 'після 3-х невдалих перевірок'), el('option', { value: 0 }, 'ніколи — перевіряти, доки не вийде'));
  const trBox = el('div', { class: 'fieldset', style: { display: 'none' } }, el('legend', {}, '🎯 Тренування'),
    el('p', { class: 'mu small', style: { marginTop: 0 } }, 'Оцінка не ставиться, у журнал і Telegram нічого не йде. Після кожного питання учень натискає «Перевірити» й одразу бачить результат і пояснення. Спроб скільки завгодно. Посилання можна розмістити на сайті-хабі.'),
    el('label', {}, 'Показувати правильну відповідь', triesSel),
    el('label', { class: 'chk' }, trNo, 'Без кінцевої дати'), el('label', {}, 'Закрити', trClose),
    el('p', { class: 'banner warn small' }, '⚠ У тренуванні правильні відповіді доступні на пристрої учня. Не проводьте потім контрольну на тих самих питаннях — зробіть копію тесту з іншими питаннями або числами.'));
  /* поля вікторини */
  const qzD = el('select', { style: { width: 'auto' } }, [10, 15, 20, 30, 45, 60, 90].map(n => el('option', { value: n, selected: n === 20 }, n + ' с')));
  const qzRec = el('input', { type: 'checkbox' });
  const hasEssay = D.order.some(id => D.qs[id] && D.qs[id].t === 'essay');
  const qzBox = el('div', { class: 'fieldset', style: { display: 'none' } }, el('legend', {}, '🏆 Вікторина'),
    el('p', { class: 'mu small', style: { marginTop: 0 } }, 'Ви відкриваєте питання по одному, усі відповідають одночасно. За правильну відповідь — від 500 до 1000 очок: що швидше, то більше. Після кожного питання — правильна відповідь і таблиця лідерів, наприкінці — п’єдестал. Кнопка «⛶ Проектор» показує все на весь екран.'),
    el('label', {}, 'Час на кожне питання', qzD), el('p', { class: 'mu small' }, 'Якщо в питанні задано власний «Ліміт часу», діє він.'),
    el('label', { class: 'chk' }, qzRec, 'Записати оцінку в журнал (за відсотком правильних відповідей, не за очками)'),
    hasEssay ? el('p', { class: 'banner warn small' }, 'Розгорнуті відповіді у вікторині пропускаються.') : '');
  mode.onchange = () => { winBox.style.display = mode.value === 'window' ? '' : 'none'; trBox.style.display = mode.value === 'train' ? '' : 'none'; qzBox.style.display = mode.value === 'quiz' ? '' : 'none' };
  let S = Object.assign({}, DEF_SET, D.set || {});
  const sumEl = el('div', { class: 'mu small' });
  const sumUpd = () => { sumEl.textContent = (S.pace === 'teacher' ? 'Темп за вчителем' : 'Вільний темп') + ' · ' + (S.limit ? Math.round(S.limit / 60) + ' хв' : 'без ліміту часу') + ' · виходи: ' + ({ off: 'не фіксуються', log: 'фіксуються', warn: 'попередження', lock: 'блокування після ' + S.fxN, submit: 'автоздача після ' + S.fxN })[S.fx] + ' · учень бачить: ' + ({ none: 'нічого', score: 'бал і оцінку', marks: '+ правильні/ні', keys: '+ відповіді' })[S.show] + (S.show !== 'none' ? (S.when === 'pub' ? ' (після публікації)' : ' (одразу)') : '') };
  sumUpd();
  const pinCb = el('input', { type: 'checkbox' }), pinInfo = el('span', { class: 'mu small' });
  let pinTok = 0;
  const pinUpd = async () => { const my = ++pinTok; pinInfo.textContent = ''; pinInfo.className = 'mu small'; pinInfo.hidden = true; if (!pinCb.checked || !csel.value) return; const c = await PINS.count(csel.value); if (my !== pinTok || !pinCb.checked) return; pinInfo.hidden = false; pinInfo.textContent = c.have < c.total ? '⚠ PIN мають ' + c.have + ' з ' + c.total + ' учнів класу. Решта не зможе ввійти — створіть PIN у розділі «PIN учнів».' : '✓ PIN мають усі учні класу (' + c.total + ').'; pinInfo.className = c.have < c.total ? 'banner warn small' : 'mu small' };
  pinCb.onchange = pinUpd; csel.addEventListener('change', pinUpd);
  const err = el('div', { class: 'err' });
  const go = el('button', {}, '▶ Створити запуск');
  /* готові набори налаштувань (5.14) */
  const presetBox = el('div', { class: 'presets' });
  const PRESETS = {
    exam: ['📝 Контрольна', 'перемішування, блокування після 3 виходів, PIN, 1 спроба, лише бал і оцінка'],
    self: ['✍ Самостійна', 'виходи лише фіксуються, одразу видно, що правильно; у «Вікні часу» 2 спроби'],
    train: ['🎯 Тренування', 'без оцінки, перевірка кожної відповіді, без кінцевої дати']
  };
  function applyPreset(k) {
    if (k === 'train') { mode.value = 'train'; triesSel.value = '2'; trNo.checked = true; trClose.disabled = true; pinCb.checked = false }
    else {
      if (mode.value === 'train' || mode.value === 'quiz') mode.value = 'live';
      if (k === 'exam') { Object.assign(S, { shufQ: true, shufO: true, fx: 'lock', fxN: 3, show: 'score', when: mode.value === 'window' ? 'close' : 'now', instant: false }); pinCb.checked = true; attSel.value = '1' }
      if (k === 'self') { Object.assign(S, { fx: 'log', show: 'marks', when: 'now' }); pinCb.checked = false; attSel.value = '2'; keepSel.value = 'best' }
    }
    attSel.onchange(); mode.onchange(); pinUpd(); sumUpd();
    [...presetBox.children].forEach(b => b.classList.toggle('on', b.dataset.k === k));
  }
  Object.keys(PRESETS).forEach(k => presetBox.append(el('button', { class: 'g preset', 'data-k': k, title: PRESETS[k][1], onclick: () => applyPreset(k) }, el('b', {}, PRESETS[k][0]), el('span', { class: 'mu small' }, PRESETS[k][1]))));
  const body = el('div', {},
    from ? el('div', { class: 'banner small' }, '↻ Налаштування — як у запуску ' + (from.clsName || '') + (from.created ? ' від ' + fmtDT(from.created) : '') + '. Оберіть клас.') : '',
    el('div', { class: 'mu small', style: { marginBottom: '4px' } }, 'Готові набори (далі все можна змінити):'), presetBox,
    bad.length ? el('div', { class: 'banner warn' }, '⚠ Є що виправити в питаннях: ' + bad.join(', ') + '. Можна запускати, але перевірте ці питання.') : '',
    el('label', {}, 'Клас', csel),
    PER ? el('div', { class: 'banner small' }, '👤 Кожному своє: ' + Object.keys(PER.map).length + ' учнів отримають лише свої питання. Інші учні й гості увійти не зможуть.') : '',
    el('label', {}, 'Режим', mode), winBox, trBox, qzBox,
    el('label', { class: 'chk', title: 'Учень вводить свій постійний PIN-код — ніхто не зайде під чужим ім’ям. Гості без PIN не зможуть увійти.' }, pinCb, '🔑 Вимагати PIN учня при вході (контрольна)'), pinInfo,
    el('div', { class: 'fieldset' }, el('legend', {}, 'Налаштування'), sumEl, el('button', { class: 'g small', style: { marginTop: '8px' }, onclick: async () => { const s = await settingsModal({ set: S }, null, true); if (s) { S = s; sumUpd() } } }, '⚙ Змінити для цього запуску')),
    hasDraw ? el('p', { class: 'mu small' }, '🎲 У тесті є випадкова вибірка: кожен учень отримає свій набір питань. Темп «за вчителем» для такого тесту недоступний — буде вільний.') : '',
    el('p', { class: 'mu small' }, 'Після створення учні зможуть зайти за кодом і чекатимуть у лобі, доки ви не натиснете «Старт».'), err);
  /* «↻ Запустити ще раз»: ті самі налаштування, що в попередньому запуску */
  if (from) {
    const fs = from.set || {}, RUN = ['att', 'keep', 'tg', 'gap', 'pin', 'quiz', 'tries', 'poll'];
    S = Object.assign({}, DEF_SET, D.set || {}); for (const k in fs) if (RUN.indexOf(k) < 0) S[k] = fs[k];
    mode.value = fs.quiz ? 'quiz' : from.mode || 'live';
    const span = from.closesAt && from.opensAt ? from.closesAt - from.opensAt : 0;
    if (from.mode === 'window') {
      opens.value = toLocalInput(Date.now()); noClose.checked = !from.closesAt; closes.disabled = noClose.checked;
      if (span > 0) closes.value = toLocalInput(Date.now() + span);
      attSel.value = String(fs.att >= 10 ? 10 : fs.att || 1); keepSel.value = fs.keep || 'best'; tg.checked = fs.tg !== false; gapI.value = fs.gap ? Math.round(fs.gap / 60000) : 0;
    }
    if (from.mode === 'train') { triesSel.value = String(fs.tries || 0); trNo.checked = !from.closesAt; trClose.disabled = trNo.checked; if (span > 0) trClose.value = toLocalInput(Date.now() + span) }
    if (fs.quiz) { qzD.value = String(fs.quiz.d || 20); qzRec.checked = !!fs.quiz.rec }
    pinCb.checked = !!fs.pin;
    const other = cls.find(c => c.k !== from.cls);
    if (!PER && other) csel.value = other.k;
    attSel.onchange(); mode.onchange(); pinUpd(); sumUpd();
  }
  const m = modal('Запуск: ' + (D.title || ''), body, { cls: 'mid', foot: [el('button', { class: 'g', onclick: () => m.close() }, 'Скасувати'), go] });
  go.onclick = async () => {
    err.textContent = '';
    if (!csel.value) { err.textContent = 'Оберіть клас'; return }
    go.disabled = true; go.textContent = 'Створюю…';
    try {
      // зображення ще не опубліковані на сайті?
      const urls = []; D.order.forEach(id => { const q = D.qs[id]; if (q.img) urls.push(q.img); if (q.pic) urls.push(q.pic); (q.opts || []).concat(q.cards || []).forEach(o => o.img && urls.push(o.img)) });
      const miss = await IMG.missing(urls);
      if (miss.length && !(await ask('Зображення ще публікуються', el('p', {}, miss.length + ' зображень ще недоступні на сайті (GitHub Pages оновлюється 1–2 хв). Учні можуть їх не побачити. Запустити все одно?'), 'Запустити'))) { go.disabled = false; go.textContent = '▶ Створити запуск'; return }
      let W = null;
      if (mode.value === 'window') {
        W = { opensAt: fromLocalInput(opens.value) || Date.now(), closesAt: noClose.checked ? 0 : fromLocalInput(closes.value), att: +attSel.value, keep: keepSel.value, tg: tg.checked, gap: Math.max(0, Math.round(+gapI.value || 0)) * 60000 };
        if (W.closesAt && W.closesAt <= Math.max(W.opensAt, Date.now())) { err.textContent = 'Дата закриття має бути пізніше за відкриття й за поточний час'; go.disabled = false; go.textContent = '▶ Створити запуск'; return }
        if (!SCRIPT_URL) { err.textContent = 'Для «Вікна часу» потрібна адреса Apps Script у config.js'; go.disabled = false; go.textContent = '▶ Створити запуск'; return }
      }
      if (mode.value === 'train') {
        W = { opensAt: Date.now(), closesAt: trNo.checked ? 0 : fromLocalInput(trClose.value), tries: +triesSel.value };
        if (W.closesAt && W.closesAt <= Date.now()) { err.textContent = 'Дата закриття має бути в майбутньому'; go.disabled = false; go.textContent = '▶ Створити запуск'; return }
      }
      if (mode.value === 'quiz') W = { quiz: { d: +qzD.value, rec: qzRec.checked } };
      const sid = await createSession(tid, Object.assign({}, D, { per: PER }), csel.value, mode.value === 'quiz' ? 'live' : mode.value, Object.assign({}, S, { pin: pinCb.checked || null }), W);
      m.close(); location.hash = '#run/' + sid;
    } catch (e) { err.textContent = 'Не вдалося: ' + AE(e); go.disabled = false; go.textContent = '▶ Створити запуск' }
  };
}

async function createSession(tid, D, cid, mode, S, W) {
  let code = '';
  for (let i = 0; i < 12; i++) { const c = genCode(); if (!(await T('codes/' + c).once('value')).exists()) { code = c; break } }
  if (!code) throw new Error('Не вдалося підібрати вільний код, спробуйте ще раз');
  const sid = T('sessions').push().key;
  const X = await BANK.expand(D);
  const QZM = mode === 'live' && W && W.quiz;
  const qs = {}, keys = {}, hints = {}, order = X.order.filter(id => X.qs[id] && !(QZM && X.qs[id].t === 'essay'));
  order.forEach(id => { const { pub, key, hint } = splitQ(X.qs[id]); qs[id] = pub; keys[id] = key; if (hint) hints[id] = { t: hint } });
  const set = Object.assign({}, S); if (X.draw.length) set.pace = 'free'; if (set.pace === 'teacher') set.shufQ = false;
  let per = null;
  if (D.per && D.per.cls === cid) { per = {}; for (const sk in D.per.map) { const l = [].concat(D.per.map[sk] || []).filter(id => order.indexOf(id) >= 0); if (l.length) per[sk] = l } set.pace = 'free' }
  if (mode === 'live') set.att = 1;
  if (QZM && (X.draw.length || (D.per && D.per.map))) throw new Error('вікторина можлива лише тоді, коли всі учні отримують ті самі питання (без випадкової вибірки й персональних наборів)');
  if (QZM) { set.quiz = W.quiz; set.pace = 'teacher'; set.shufQ = false; set.shufO = false; set.instant = false; set.show = 'none'; set.limit = 0; set.back = true; if (set.fx === 'lock' || set.fx === 'submit') set.fx = 'log' } else delete set.quiz;
  const pollOnly = order.length && order.every(id => qs[id].t === 'poll');     // лише опитування: без оцінки, журналу й Telegram
  if (pollOnly) { set.poll = true; set.show = 'none'; set.tg = false } else delete set.poll;
  if (mode === 'train') { set.att = 10; set.tries = W.tries; set.pace = 'free'; set.instant = false; set.show = 'keys'; set.when = 'now'; set.tg = false; delete set.gap; delete set.keep; if (set.fx === 'lock' || set.fx === 'submit') set.fx = 'log' }
  if (mode === 'window') { set.att = W.att; set.keep = W.keep; set.tg = W.tg; if (W.gap > 0 && W.att > 1) set.gap = W.gap; else delete set.gap; set.pace = 'free'; set.instant = false; if (set.fx === 'lock') set.fx = 'warn' }
  const clsName = (TA.classes[cid] && TA.classes[cid].name) || '';
  const u = {};
  u['tests/sessions/' + sid] = { o: TA.uid, tid, code, title: D.title || 'Тест', topic: D.topic || '', cls: cid, clsName, mode, state: mode === 'live' ? 'lobby' : 'run', set, qs, order, draw: X.draw.length ? X.draw : null, per, created: SV(), endAt: 0, cq: 0 };
  if (mode === 'train') Object.assign(u['tests/sessions/' + sid], { opensAt: W.opensAt, closesAt: W.closesAt, tk: keys });   // ключі доступні учням: миттєва перевірка
  if (Object.keys(hints).length) u['tests/hints/' + sid] = { o: TA.uid, q: hints };
  if (mode === 'window') { u['tests/sessions/' + sid].opensAt = W.opensAt; u['tests/sessions/' + sid].closesAt = W.closesAt; u['tests/win/' + sid] = { o: TA.uid, c: W.closesAt } }
  u['tests/skeys/' + sid] = { o: TA.uid, k: keys };
  u['tests/codes/' + code] = { s: sid, o: TA.uid };
  u['tests/my/' + TA.uid + '/' + sid] = { title: D.title || 'Тест', topic: D.topic || '', cls: clsName, cid, mode, state: mode === 'live' ? 'lobby' : 'run', code, created: SV(), tid, n: GR.qset({ order, draw: X.draw }, 'n').length, opensAt: W && W.opensAt != null ? W.opensAt : null, closesAt: W && W.closesAt != null ? W.closesAt : null };
  if (mode === 'train') u['tests/my/' + TA.uid + '/' + sid].tries = W.tries;
  if (set.poll) u['tests/my/' + TA.uid + '/' + sid].poll = true;
  if (QZM) Object.assign(u['tests/my/' + TA.uid + '/' + sid], { quiz: true, rec: !!W.quiz.rec });
  await db.ref().update(u);
  return sid;
}

/* ---------- список запусків ---------- */
function runsView() {
  const list = el('div', { class: 'list' }), archBox = el('div', { class: 'list', style: { display: 'none' } });
  let MY = {};
  const tA = el('button', { class: 'on' }, 'Запуски'), tB = el('button', {}, '🗄 Архів');
  const tab = a => { tA.classList.toggle('on', !a); tB.classList.toggle('on', a); list.style.display = a ? 'none' : ''; archBox.style.display = a ? '' : 'none' };
  tA.onclick = () => tab(false); tB.onclick = () => tab(true);
  mainEl.append(el('div', { class: 'thead' }, el('h1', {}, 'Запуски'), el('div', { class: 'grow' }),
    el('button', { class: 'g small', title: 'Перенести давні закриті запуски на Google Диск', onclick: () => BK.archiveDialog(MY) }, '🗄 Архівувати старі'),
    el('button', { class: 'g small', title: 'Відновити запуск із файлу (⬇ JSON) або з тижневої резервної копії', onclick: BK.restoreFile }, '⬆ Відновити з файлу')),
    el('div', { class: 'tabs', style: { margin: '0 0 12px' } }, tA, tB), list, archBox);
  BK.archiveView(archBox, n => { tB.textContent = '🗄 Архів' + (n ? ' (' + n + ')' : '') });
  const ST = { lobby: ['🟡', 'лобі'], run: ['🟢', 'триває'], pause: ['⏸', 'пауза'], done: ['⏹', 'завершено'] };
  const ref = T('my/' + TA.uid), fn = s => {
    const v = MY = s.val() || {}; list.textContent = '';
    const ids = Object.keys(v).sort((a, b) => (v[b].created || 0) - (v[a].created || 0));
    if (!ids.length) list.append(el('div', { class: 'panel empty' }, 'Запусків ще немає. Відкрийте тест і натисніть «▶ Запустити».'));
    ids.forEach(id => {
      const r = v[id], st = ST[r.state] || ['', r.state];
      list.append(el('div', { class: 'litem' },
        el('div', { class: 'lt' }, el('b', {}, r.title), el('span', { class: 'mu small' }, [r.cls, r.created ? fmtDate(r.created) + ' ' + fmtHM(r.created) : '', r.mode === 'live' ? (r.quiz ? '🏆 вікторина' : 'наживо') : r.mode === 'train' ? '🎯 тренування' + (r.closesAt ? ' до ' + fmtDT(r.closesAt) : '') : 'вікно: ' + (r.opensAt ? fmtDT(r.opensAt) : '') + ' – ' + (r.closesAt ? fmtDT(r.closesAt) : 'без кінця'), 'код ' + r.code].filter(Boolean).join(' · '))),
        el('span', { class: 'chip' }, st[0] + ' ' + st[1]),
        el('button', { class: 'small', onclick: () => location.hash = '#run/' + id }, 'Відкрити'),
        el('button', { class: 'ib', title: 'Запустити ще раз (інший клас, ті самі налаштування)', 'aria-label': 'Запустити ще раз', onclick: () => relaunch(id) }, '↻'),
        el('button', { class: 'ib', title: 'Архів JSON', 'aria-label': 'Завантажити архів', onclick: () => archiveSession(id) }, '⬇'),
        el('button', { class: 'ib', title: 'Видалити', 'aria-label': 'Видалити запуск', onclick: () => deleteSession(id, r) }, '🗑')));
    });
  };
  ref.on('value', fn); TA.cleanup.push(() => ref.off('value', fn));
}
/* «↻ Запустити ще раз»: той самий тест (у теперішньому вигляді) з налаштуваннями цього запуску */
async function relaunch(sid) {
  const R = (await T('sessions/' + sid).once('value').catch(() => null))?.val();
  if (!R) return toast('Запуск не знайдено', 'err');
  if (!R.tid || !(await tdef(R.tid).once('value')).exists()) return toast('Тест цього запуску вже видалено — запустити ще раз не вийде', 'err');
  launchDialog(R.tid, R);
}
const SESS_PARTS = ['sessions', 'skeys', 'att', 'ctl', 'claims', 'res', 'fb', 'fbl', 'man', 'win', 'alias', 'pinp', 'hints', 'hreq', 'qzr'];
async function archiveSession(sid) {
  const out = { format: 'online-tests-session', v: 1, exported: Date.now(), sid };
  for (const p of SESS_PARTS) out[p] = (await T(p + '/' + sid).once('value').catch(() => null))?.val() || null;
  out.my = (await T('my/' + TA.uid + '/' + sid).once('value').catch(() => null))?.val() || null;
  const nm = ((out.sessions && out.sessions.title) || 'test') + '_' + ((out.sessions && out.sessions.clsName) || '') + '_' + fmtDate(Date.now());
  const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' })), download: nm.replace(/[^\p{L}\p{N} _.-]+/gu, '').replace(/\s+/g, '_') + '.json' });
  document.body.append(a); a.click(); a.remove();
  return true;
}
async function deleteSession(sid, r) {
  let saved = false;
  const cb = el('input', { type: 'checkbox' }), del = el('button', { class: 'danger', disabled: true }, '🗑 Видалити назавжди');
  cb.onchange = () => { del.disabled = !cb.checked && !saved };
  const m = modal('Видалити запуск?', el('div', {},
    el('p', {}, 'Разом із запуском «' + (r && r.title || '') + '» назавжди зникнуть відповіді всіх учнів і код доступу.'),
    el('button', { class: 'g', onclick: async () => { await archiveSession(sid); saved = true; del.disabled = false } }, '⬇ Зберегти архів (JSON)'),
    el('label', { class: 'chk', style: { marginTop: '12px' } }, cb, 'Архів збережено (або він мені не потрібен)')), { foot: [el('button', { class: 'g', onclick: () => m.close() }, 'Скасувати'), del] });
  del.onclick = async () => {
    const s = (await T('sessions/' + sid).once('value')).val();
    const u = {}; SESS_PARTS.forEach(p => u['tests/' + p + '/' + sid] = null); u['tests/my/' + TA.uid + '/' + sid] = null;
    if (s && s.code) u['tests/codes/' + s.code] = null;
    try { await db.ref().update(u); m.close(); toast('Запуск видалено'); if (location.hash.startsWith('#run/')) location.hash = '#runs' } catch (e) { toast(AE(e), 'err') }
  };
}
