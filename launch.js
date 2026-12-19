/* Онлайн-тести · запуск тесту (сесія), список запусків, архів і видалення */
async function launchDialog(tid) {
  const D = (await tdef(tid).once('value')).val();
  if (!D || !(D.order || []).length) return toast('У тесті немає питань');
  const bad = D.order.map((id, i) => problems(D.qs[id]).length ? i + 1 : 0).filter(Boolean);
  const cls = Object.keys(TA.classes).map(k => ({ k, name: TA.classes[k].name || k, n: Object.keys(TA.classes[k].roster || {}).length })).sort((a, b) => a.name.localeCompare(b.name, 'uk', { numeric: true }));
  const csel = el('select', {}, cls.length ? cls.map(c => el('option', { value: c.k }, c.name + ' (' + c.n + ' уч.)')) : el('option', { value: '' }, 'Класів немає — створіть клас у Клас-коді'));
  const mode = el('select', {}, el('option', { value: 'live' }, 'Наживо — я на уроці, бачу все в кабінеті'), el('option', { value: 'window', disabled: true }, 'Вікно часу — з’явиться на етапі 2'));
  let S = Object.assign({}, DEF_SET, D.set || {});
  const sumEl = el('div', { class: 'mu small' });
  const sumUpd = () => { sumEl.textContent = (S.pace === 'teacher' ? 'Темп за вчителем' : 'Вільний темп') + ' · ' + (S.limit ? Math.round(S.limit / 60) + ' хв' : 'без ліміту часу') + ' · виходи: ' + ({ off: 'не фіксуються', log: 'фіксуються', warn: 'попередження', lock: 'блокування після ' + S.fxN, submit: 'автоздача після ' + S.fxN })[S.fx] + ' · учень бачить: ' + ({ none: 'нічого', score: 'бал і оцінку', marks: '+ правильні/ні', keys: '+ відповіді' })[S.show] + (S.show !== 'none' ? (S.when === 'pub' ? ' (після публікації)' : ' (одразу)') : '') };
  sumUpd();
  const err = el('div', { class: 'err' });
  const go = el('button', {}, '▶ Створити запуск');
  const body = el('div', {},
    bad.length ? el('div', { class: 'banner warn' }, '⚠ Є що виправити в питаннях: ' + bad.join(', ') + '. Можна запускати, але перевірте ці питання.') : '',
    el('label', {}, 'Клас', csel), el('label', {}, 'Режим', mode),
    el('div', { class: 'fieldset' }, el('legend', {}, 'Налаштування'), sumEl, el('button', { class: 'g small', style: { marginTop: '8px' }, onclick: async () => { const s = await settingsModal({ set: S }, null, true); if (s) { S = s; sumUpd() } } }, '⚙ Змінити для цього запуску')),
    el('p', { class: 'mu small' }, 'Після створення учні зможуть зайти за кодом і чекатимуть у лобі, доки ви не натиснете «Старт».'), err);
  const m = modal('Запуск: ' + (D.title || ''), body, { cls: 'mid', foot: [el('button', { class: 'g', onclick: () => m.close() }, 'Скасувати'), go] });
  go.onclick = async () => {
    err.textContent = '';
    if (!csel.value) { err.textContent = 'Оберіть клас'; return }
    go.disabled = true; go.textContent = 'Створюю…';
    try {
      // зображення ще не опубліковані на сайті?
      const urls = []; D.order.forEach(id => { const q = D.qs[id]; if (q.img) urls.push(q.img); (q.opts || []).forEach(o => o.img && urls.push(o.img)) });
      const miss = await IMG.missing(urls);
      if (miss.length && !(await ask('Зображення ще публікуються', el('p', {}, miss.length + ' зображень ще недоступні на сайті (GitHub Pages оновлюється 1–2 хв). Учні можуть їх не побачити. Запустити все одно?'), 'Запустити'))) { go.disabled = false; go.textContent = '▶ Створити запуск'; return }
      const sid = await createSession(tid, D, csel.value, mode.value, S);
      m.close(); location.hash = '#run/' + sid;
    } catch (e) { err.textContent = 'Не вдалося: ' + AE(e); go.disabled = false; go.textContent = '▶ Створити запуск' }
  };
}

async function createSession(tid, D, cid, mode, S) {
  let code = '';
  for (let i = 0; i < 12; i++) { const c = genCode(); if (!(await T('codes/' + c).once('value')).exists()) { code = c; break } }
  if (!code) throw new Error('Не вдалося підібрати вільний код, спробуйте ще раз');
  const sid = T('sessions').push().key;
  const qs = {}, keys = {}, order = D.order.filter(id => D.qs[id]);
  order.forEach(id => { const { pub, key } = splitQ(D.qs[id]); qs[id] = pub; keys[id] = key });
  const set = Object.assign({}, S); if (set.pace === 'teacher') set.shufQ = false;
  if (mode === 'live') set.att = 1;
  const clsName = (TA.classes[cid] && TA.classes[cid].name) || '';
  const u = {};
  u['tests/sessions/' + sid] = { o: TA.uid, tid, code, title: D.title || 'Тест', topic: D.topic || '', cls: cid, clsName, mode, state: 'lobby', set, qs, order, created: SV(), endAt: 0, cq: 0 };
  u['tests/skeys/' + sid] = { o: TA.uid, k: keys };
  u['tests/codes/' + code] = { s: sid, o: TA.uid };
  u['tests/my/' + TA.uid + '/' + sid] = { title: D.title || 'Тест', topic: D.topic || '', cls: clsName, mode, state: 'lobby', code, created: SV(), tid, n: order.length };
  await db.ref().update(u);
  return sid;
}

/* ---------- список запусків ---------- */
function runsView() {
  const list = el('div', { class: 'list' });
  mainEl.append(el('div', { class: 'thead' }, el('h1', {}, 'Запуски')), list);
  const ST = { lobby: ['🟡', 'лобі'], run: ['🟢', 'триває'], pause: ['⏸', 'пауза'], done: ['⏹', 'завершено'] };
  const ref = T('my/' + TA.uid), fn = s => {
    const v = s.val() || {}; list.textContent = '';
    const ids = Object.keys(v).sort((a, b) => (v[b].created || 0) - (v[a].created || 0));
    if (!ids.length) list.append(el('div', { class: 'panel empty' }, 'Запусків ще немає. Відкрийте тест і натисніть «▶ Запустити».'));
    ids.forEach(id => {
      const r = v[id], st = ST[r.state] || ['', r.state];
      list.append(el('div', { class: 'litem' },
        el('div', { class: 'lt' }, el('b', {}, r.title), el('span', { class: 'mu small' }, [r.cls, r.created ? fmtDate(r.created) + ' ' + fmtHM(r.created) : '', r.mode === 'live' ? 'наживо' : 'вікно часу', 'код ' + r.code].filter(Boolean).join(' · '))),
        el('span', { class: 'chip' }, st[0] + ' ' + st[1]),
        el('button', { class: 'small', onclick: () => location.hash = '#run/' + id }, 'Відкрити'),
        el('button', { class: 'ib', title: 'Архів JSON', 'aria-label': 'Завантажити архів', onclick: () => archiveSession(id) }, '⬇'),
        el('button', { class: 'ib', title: 'Видалити', 'aria-label': 'Видалити запуск', onclick: () => deleteSession(id, r) }, '🗑')));
    });
  };
  ref.on('value', fn); TA.cleanup.push(() => ref.off('value', fn));
}
const SESS_PARTS = ['sessions', 'skeys', 'att', 'ctl', 'claims', 'res', 'fb', 'man'];
async function archiveSession(sid) {
  const out = { format: 'online-tests-session', v: 1, exported: Date.now() };
  for (const p of SESS_PARTS) out[p] = (await T(p + '/' + sid).once('value').catch(() => null))?.val() || null;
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
