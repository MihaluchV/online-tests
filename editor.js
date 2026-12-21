/* Онлайн-тести · список тестів і редактор (типи 1–9). Тест зберігається в tests/defs/{uid}/{tid} разом із ключами. */
const DEF_SET = {
  pace: 'free', back: true, shufQ: true, shufO: true, limit: 0, att: 1, keep: 'best',
  show: 'score', when: 'now', instant: false, fx: 'log', fxN: 3, fxMin: 1500, fs: false, partial: true, tg: true, desc: ''
};
const newId = p => p + Date.now().toString(36).slice(-4) + uid8().slice(0, 4);

/* ---------- новий порожній об'єкт питання ---------- */
function blankQ(t) {
  const q = { id: newId('q'), t, text: '', pts: 1, k: {} };
  const o = () => ({ id: newId('o'), t: '' });
  if (t === 'one' || t === 'multi' || t === 'img') { q.opts = [o(), o(), o(), o()]; q.k = { c: [] }; if (t === 'multi') q.k.pen = 1 }
  if (t === 'img') { q.opts = [o(), o(), o()]; q.multi = false }
  if (t === 'tf') { q.lbl = 'yn'; q.k = { v: true } }
  if (t === 'short') q.k = { a: [''], cs: false, num: false, tol: 0 };
  if (t === 'match') { q.pairs = [0, 1, 2].map(() => ({ l: { id: newId('l'), t: '' }, r: { id: newId('r'), t: '' } })); q.extra = [] }
  if (t === 'order') q.items = [0, 1, 2, 3].map(() => ({ id: newId('i'), t: '' }));
  if (t === 'gaps') q.src = '';
  if (t === 'essay') q.k = { sample: '', crit: '' };
  if (EX.blank[t]) EX.blank[t](q);
  return q;
}

/* ---------- пропуски: «текст [[відповідь|ще варіант]] і [[*правильний|хибний]]» ---------- */
function parseGaps(src) {
  const parts = [], keys = {}; let last = 0, n = 0;
  String(src || '').replace(/\[\[([^\]]+?)\]\]/g, (m, inner, pos) => {
    if (pos > last) parts.push({ s: src.slice(last, pos) });
    const id = 'g' + (++n), items = inner.split('|').map(x => x.trim()).filter(Boolean);
    const star = items.findIndex(x => x.startsWith('*'));
    if (star >= 0 && items.length > 1) {
      const opts = items.map(x => x.replace(/^\*/, '').trim());
      parts.push({ g: id, sel: opts }); keys[id] = { sel: true, c: opts[star] };
    } else {
      const acc = items.map(x => x.replace(/^\*/, ''));
      parts.push({ g: id, w: Math.max(...acc.map(a => a.length), 3) }); keys[id] = { a: acc };
    }
    last = pos + m.length; return m;
  });
  if (last < String(src || '').length) parts.push({ s: src.slice(last) });
  return { parts, keys, n };
}

/* ---------- розділення: публічна частина (для учня) і ключ ---------- */
function splitQ(q) {
  const pub = { id: q.id, t: q.t, text: q.text || '', pts: q.pts == null ? 1 : +q.pts };
  if (q.img) pub.img = q.img;
  if (q.partial != null) pub.partial = q.partial;
  if (+q.lim > 0) pub.lim = Math.round(+q.lim);
  if (q.bsrc) pub.bsrc = q.bsrc;
  const hint = String(q.hint || '').trim();
  if (hint) { pub.hq = 1; if (q.hk != null && q.hk !== '') pub.hk = Math.max(0, Math.min(100, Math.round(+q.hk))) }
  const k = Object.assign({}, q.k || {});
  if (q.expl) k.ex = q.expl;
  switch (q.t) {
    case 'one': case 'multi': case 'img':
      pub.opts = (q.opts || []).filter(o => (o.t || '').trim() || o.img).map(o => { const x = { id: o.id }; if (o.t) x.t = o.t; if (o.img) x.img = o.img; return x });
      if (q.fix) pub.fix = true; if (q.t === 'img') pub.multi = !!q.multi;
      k.c = [].concat(k.c || []).filter(id => pub.opts.some(o => o.id === id));
      break;
    case 'tf': pub.lbl = q.lbl || 'yn'; k.v = !!k.v; break;
    case 'short': pub.num = !!k.num; k.a = [].concat(k.a || []).map(a => String(a).trim()).filter(Boolean); break;
    case 'match': {
      const pairs = (q.pairs || []).filter(p => (p.l.t || '').trim() && (p.r.t || '').trim());
      pub.left = pairs.map(p => ({ id: p.l.id, t: p.l.t }));
      pub.right = shuffled(pairs.map(p => ({ id: p.r.id, t: p.r.t })).concat((q.extra || []).filter(x => (x.t || '').trim()).map(x => ({ id: x.id, t: x.t }))), Math.random() * 1e9 | 0);
      k.m = {}; pairs.forEach(p => { k.m[p.l.id] = p.r.id });
      break;
    }
    case 'order': {
      const items = (q.items || []).filter(i => (i.t || '').trim());
      pub.items = shuffled(items.map(i => ({ id: i.id, t: i.t })), Math.random() * 1e9 | 0);
      k.o = items.map(i => i.id);
      break;
    }
    case 'gaps': { const g = parseGaps(q.src); pub.parts = g.parts; k.g = g.keys; k.cs = !!(q.k && q.k.cs); break }
    case 'essay': break;
    default: EX.split(q, pub, k);
  }
  return { pub, key: k, hint: hint || null };
}

/* ---------- перевірка питання перед запуском ---------- */
function problems(q) {
  const P = [];
  if (!String(q.text || '').trim() && q.t !== 'gaps' && q.t !== 'pool') P.push('немає тексту питання');
  if (q.t !== 'poll' && !(+q.pts > 0)) P.push('бали мають бути більше 0');
  const filled = (q.opts || []).filter(o => (o.t || '').trim() || o.img);
  switch (q.t) {
    case 'one': case 'multi': case 'img':
      if (filled.length < 2) P.push('потрібно щонайменше 2 варіанти');
      if (q.t === 'img' && (q.opts || []).some(o => (o.t || '').trim() && !o.img)) P.push('у варіанта немає зображення');
      { const c = [].concat(q.k.c || []).filter(id => filled.some(o => o.id === id)); if (!c.length) P.push('не позначено правильну відповідь'); if ((q.t === 'one' || (q.t === 'img' && !q.multi)) && c.length > 1) P.push('позначено кілька правильних, а тип — «один варіант»') }
      { const ts = filled.map(o => (o.t || '').trim().toLowerCase()).filter(Boolean); if (new Set(ts).size !== ts.length) P.push('є однакові варіанти') }
      break;
    case 'short': if (![].concat(q.k.a || []).some(a => String(a).trim())) P.push('немає правильної відповіді'); if (q.k.num && [].concat(q.k.a || []).some(a => String(a).trim() && isNaN(GR.num(a)))) P.push('числова відповідь не є числом'); break;
    case 'match': if ((q.pairs || []).filter(p => (p.l.t || '').trim() && (p.r.t || '').trim()).length < 2) P.push('потрібно щонайменше 2 пари'); if ((q.pairs || []).some(p => !!(p.l.t || '').trim() !== !!(p.r.t || '').trim())) P.push('є неповна пара'); break;
    case 'order': if ((q.items || []).filter(i => (i.t || '').trim()).length < 2) P.push('потрібно щонайменше 2 елементи'); break;
    case 'gaps': { const g = parseGaps(q.src); if (!String(q.src || '').trim()) P.push('немає тексту'); else if (!g.n) P.push('немає жодного пропуску [[…]]') } break;
    default: EX.problems(q, P);
  }
  return P;
}
const qPlain = q => q.t === 'pool' ? 'Випадкові з банку: ' + (q.n || 1) + ' пит.' + ['cls', 'topic', 'type'].map(k => (q.f || {})[k] ? ' · ' + (k === 'type' ? (QTYPES[q.f.type] || {}).n : q.f[k]) : '').join('') + ((q.f || {}).diff ? ' · ' + BANK.DIFF[q.f.diff] : '') : String(q.t === 'gaps' ? (q.src || '').replace(/\[\[([^\]]+)\]\]/g, '___') : (q.text || '')).replace(/[*`#>_]/g, '').replace(/\s+/g, ' ').trim();

/* ======================= список тестів ======================= */
async function testsView() {
  const list = el('div', { class: 'list' }), q = el('input', { type: 'search', placeholder: 'Пошук за назвою або темою…', style: { maxWidth: '320px' } });
  const fsel = el('select', { style: { maxWidth: '220px' } });
  mainEl.append(el('div', { class: 'thead' }, el('h1', {}, 'Тести'),
    el('button', { class: 'g', title: 'Імпорт тесту з JSON або CSV (з попереднім переглядом)', onclick: () => IO.importFile() }, '⬆ Імпорт'), el('button', { class: 'g small', title: 'Шаблон CSV для типів «один», «кілька», «так/ні», «коротка»', onclick: () => IO.template() }, 'Шаблон CSV'), el('button', { onclick: createTest }, '＋ Новий тест')),
    el('div', { class: 'row', style: { marginBottom: '12px' } }, q, fsel), list);
  let all = {};
  const draw = () => {
    list.textContent = '';
    const f = q.value.trim().toLowerCase(), fo = fsel.value;
    const ids = Object.keys(all).filter(id => !all[id].arch || fo === '__arch').filter(id => {
      const t = all[id]; if (fo && fo !== '__arch' && (t.folder || '') !== fo) return false; if (fo === '__arch' && !t.arch) return false;
      return !f || (t.title || '').toLowerCase().includes(f) || (t.topic || '').toLowerCase().includes(f);
    }).sort((a, b) => (all[b].upd || 0) - (all[a].upd || 0));
    if (!ids.length) list.append(el('div', { class: 'empty panel' }, Object.keys(all).length ? 'Нічого не знайдено' : 'Тестів ще немає. Натисніть «＋ Новий тест».'));
    ids.forEach(id => {
      const t = all[id], nq = (t.order || []).length;
      list.append(el('div', { class: 'litem' },
        el('div', { class: 'lt' }, el('b', {}, t.title || 'Без назви', t.fix ? el('span', { class: 'tag', style: { marginLeft: '8px' } }, t.per ? '🛠 кожному своє' : '🛠 помилки') : ''), el('span', { class: 'mu small' }, [t.folder, t.topic, nq + ' пит.', 'змінено ' + (t.upd ? fmtDate(t.upd) : '—')].filter(Boolean).join(' · '))),
        el('button', { class: 'g small', onclick: () => location.hash = '#edit/' + id }, '✎ Редагувати'),
        el('button', { class: 'small', disabled: !nq, onclick: () => launchDialog(id) }, '▶ Запустити'),
        el('button', { class: 'ib', title: 'Ще', 'aria-label': 'Ще дії', onclick: e => moreMenu(id, t) }, '⋯')));
    });
  };
  const moreMenu = (id, t) => {
    const m = modal(t.title || 'Тест', el('div', { class: 'list' },
      el('button', { class: 'g', onclick: async () => { m.close(); await copyTest(id) } }, '📋 Копіювати тест'),
      el('button', { class: 'g', onclick: () => { m.close(); exportTest(id) } }, '⬇ Експорт JSON (повний тест)'),
      el('button', { class: 'g', onclick: () => { m.close(); IO.exportCSV(id) } }, '⬇ Експорт CSV (типи 1–4, для Excel)'),
      el('button', { class: 'g', onclick: async () => { m.close(); await tdef(id + '/arch').set(t.arch ? null : true); toast(t.arch ? 'Тест повернено з архіву' : 'Тест переміщено в архів') } }, t.arch ? '↩ Повернути з архіву' : '🗄 В архів'),
      el('button', { class: 'g', style: { color: 'var(--bad)' }, onclick: async () => { m.close(); if (await ask('Видалити тест?', 'Тест «' + (t.title || '') + '» буде видалено назавжди. Запуски й результати збережуться.', 'Видалити', true)) { await tdef(id).remove(); toast('Тест видалено') } } }, '🗑 Видалити')));
  };
  q.oninput = draw; fsel.onchange = draw;
  const ref = tdef(), fn = s => {
    all = {}; const v = s.val() || {};
    for (const id in v) all[id] = { title: v[id].title, topic: v[id].topic, folder: v[id].folder, upd: v[id].upd, order: v[id].order, arch: v[id].arch, fix: !!v[id].fix, per: !!v[id].per };
    const fol = [...new Set(Object.values(all).map(t => t.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'uk'));
    const cur = fsel.value; fsel.textContent = '';
    fsel.append(el('option', { value: '' }, 'Усі папки'), ...fol.map(f => el('option', { value: f }, f)), fol.length ? '' : el('option', { value: '', disabled: true }, '(папок ще немає: задайте «Папка» в тесті)'), el('option', { value: '__arch' }, '🗄 Архів'));
    fsel.value = cur && [...fsel.options].some(o => o.value === cur) ? cur : '';
    draw();
  };
  ref.on('value', fn); TA.cleanup.push(() => ref.off('value', fn));
}
async function createTest() {
  const id = newId('t');
  await tdef(id).set({ title: 'Новий тест', topic: '', folder: '', created: SV(), upd: SV(), set: DEF_SET, qs: {}, order: [] });
  location.hash = '#edit/' + id;
}
async function copyTest(id) {
  const t = (await tdef(id).once('value')).val(); if (!t) return;
  const nid = newId('t'); t.title = (t.title || '') + ' (копія)'; t.created = SV(); t.upd = SV(); delete t.arch;
  await tdef(nid).set(t); toast('Копію створено'); location.hash = '#edit/' + nid;
}
async function exportTest(id) {
  const t = (await tdef(id).once('value')).val(); if (!t) return;
  const out = { format: 'online-tests', v: 1, title: t.title, topic: t.topic || '', set: t.set || {}, questions: (t.order || []).map(qid => t.qs[qid]).filter(Boolean) };
  const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' })), download: (t.title || 'test').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '_') + '.json' });
  document.body.append(a); a.click(); a.remove();
}
function importTest() { IO.importFile() }

/* ======================= редактор ======================= */
async function editorView(tid) {
  const ref = tdef(tid);
  let D = (await ref.once('value')).val();
  if (!D) { mainEl.append(el('div', { class: 'panel empty' }, 'Тест не знайдено. ', el('a', { href: '#tests' }, 'До списку'))); return }
  D.qs = D.qs || {}; D.order = (D.order || []).filter(id => D.qs[id]); D.set = Object.assign({}, DEF_SET, D.set || {});
  let sel = D.order[0] || null, timers = {};
  /* стан збереження: «Зберігаю…» → «✓ Усі зміни збережено о 20:31»; помилка — червоним із кнопкою повтору */
  const status = el('span', { class: 'savechip', role: 'status', 'aria-live': 'polite' }, '✓ Усі зміни збережено');
  let inFlight = 0, lastErr = null;
  const busy = () => inFlight > 0 || Object.keys(timers).some(k => timers[k]);
  const paint = () => {
    if (lastErr) { status.className = 'savechip err'; status.textContent = '⚠ Не збережено: ' + AE(lastErr) + ' '; status.append(el('button', { onclick: () => { lastErr = null; flush() } }, 'Повторити')); return }
    if (busy()) { status.className = 'savechip wait'; status.textContent = 'Зберігаю…'; return }
    status.className = 'savechip'; status.textContent = '✓ Усі зміни збережено о ' + fmtHM(Date.now());
    void status.offsetWidth; status.classList.add('flash');
  };
  const write = upd => { inFlight++; paint(); return ref.update(Object.assign(upd, { upd: SV() })).then(() => { inFlight--; lastErr = null; paint() }, e => { inFlight--; lastErr = e; paint() }) };
  const saveMeta = (k, v) => { D[k] = v; clearTimeout(timers['m' + k]); timers['m' + k] = setTimeout(() => { timers['m' + k] = null; write({ [k]: v }) }, 500); paint() };
  const saveQ = (q, now) => {
    D.qs[q.id] = q; clearTimeout(timers[q.id]);
    const go = () => { timers[q.id] = null; write({ ['qs/' + q.id]: q }) };
    if (now) go(); else { timers[q.id] = setTimeout(go, 600); paint() }
    drawList();
  };
  const saveOrder = () => { write({ order: D.order }); drawList() };
  const onLeave = e => { if (busy() || lastErr) { e.preventDefault(); e.returnValue = '' } };
  addEventListener('beforeunload', onLeave); TA.cleanup.push(() => removeEventListener('beforeunload', onLeave));
  TA.cleanup.push(() => { for (const k in timers) clearTimeout(timers[k]) });
  /* шапка */
  const title = el('input', { value: D.title || '', 'aria-label': 'Назва тесту', style: { fontSize: '20px', fontWeight: '700' }, oninput: () => saveMeta('title', title.value) });
  const topic = el('input', { value: D.topic || '', placeholder: 'Тема (піде в журнал)', oninput: () => saveMeta('topic', topic.value) });
  const folder = el('input', { value: D.folder || '', placeholder: 'Папка, напр. «9 клас · Python»', oninput: () => saveMeta('folder', folder.value), list: 'folders' });
  const sum = el('span', { class: 'mu small' });
  mainEl.append(
    el('div', { class: 'thead edbar' }, el('button', { class: 'g small', onclick: () => location.hash = '#tests' }, '← Тести'), el('div', { class: 'grow' }), status,
      el('button', { class: 'g', onclick: () => settingsModal(D, s => saveMeta('set', s)) }, '⚙ Налаштування'),
      el('button', { class: 'g', onclick: () => previewModal(D) }, '👁 Пройти як учень'),
      el('button', { onclick: async () => { await flush(); launchDialog(tid) } }, '▶ Запустити')),
    el('div', { class: 'panel' }, title, el('div', { class: 'grid2' }, el('label', {}, 'Тема', topic), el('label', {}, 'Папка', folder)), sum, perBanner()));
  function perBanner() {
    if (!D.per || !D.per.map) return '';
    const n = Object.keys(D.per.map).length;
    const b = el('div', { class: 'banner small' }, '👤 Кожному своє (' + (D.per.clsName || '') + '): ' + n + ' учнів отримають лише питання, у яких помилилися. Нові питання, додані тут, ніхто не отримає. ',
      el('button', { class: 'g small', onclick: async () => { if (await ask('Зробити тест спільним?', 'Усі учні отримуватимуть усі питання тесту, а персональні набори буде видалено.', 'Зробити спільним')) { delete D.per; await ref.child('per').remove(); b.remove(); toast('Тепер тест спільний для всіх', 'ok') } } }, 'Зробити спільним для всіх'));
    return b;
  }
  const flush = () => { for (const k in timers) { clearTimeout(timers[k]); timers[k] = null } return write({ title: D.title, topic: D.topic || '', folder: D.folder || '', set: D.set, qs: D.qs, order: D.order }) };
  /* дві колонки */
  const qlist = el('div', { class: 'panel qlist' }), form = el('div', { class: 'panel' });
  mainEl.append(el('div', { class: 'ed' }, qlist, form));

  function drawList() {
    qlist.textContent = '';
    const tot = D.order.reduce((s, id) => s + (+D.qs[id].pts || 0), 0);
    sum.textContent = D.order.length + ' питань · максимум ' + fmtNum(tot) + ' балів' + (D.set.limit ? ' · ' + Math.round(D.set.limit / 60) + ' хв' : '');
    qlist.append(el('div', { class: 'row', style: { marginBottom: '8px' } }, el('b', { class: 'grow' }, 'Питання (' + D.order.length + ')'), el('button', { class: 'small', onclick: addMenu }, '＋ Питання')));
    D.order.forEach((id, i) => {
      const q = D.qs[id], bad = problems(q).length;
      const b = el('button', { class: 'qli' + (id === sel ? ' on' : '') + (bad ? ' bad' : ''), draggable: 'true', title: bad ? 'Є що виправити' : '', onclick: () => { sel = id; drawList(); drawForm() } },
        el('span', { class: 'qn2' }, String(i + 1)), el('span', { 'aria-hidden': 'true' }, QTYPES[q.t].i), el('span', { class: 'qt' }, qPlain(q) || el('i', { class: 'mu' }, 'порожнє питання')), QSTAT.badge(QSTAT.forTest(tid, id), true));
      b.ondragstart = e => { e.dataTransfer.setData('text/plain', id); e.dataTransfer.effectAllowed = 'move' };
      b.ondragover = e => { e.preventDefault(); b.classList.add('dragover') }; b.ondragleave = () => b.classList.remove('dragover');
      b.ondrop = e => { e.preventDefault(); b.classList.remove('dragover'); const from = e.dataTransfer.getData('text/plain'); if (!from || from === id) return; D.order.splice(D.order.indexOf(from), 1); D.order.splice(D.order.indexOf(id), 0, from); saveOrder() };
      qlist.append(b);
    });
    if (!D.order.length) qlist.append(el('div', { class: 'mu small', style: { padding: '8px' } }, 'Додайте перше питання.'));
  }
  function addMenu() {
    const m = modal('Тип питання', el('div', { class: 'list' }, Object.keys(QTYPES).map(t => el('button', {
      class: 'g', style: { justifyContent: 'flex-start' }, onclick: () => {
        m.close(); const q = blankQ(t); const at = sel ? D.order.indexOf(sel) + 1 : D.order.length;
        D.order.splice(at, 0, q.id); D.qs[q.id] = q; sel = q.id; saveQ(q, true); saveOrder(); drawForm();
      }
    }, el('span', { style: { width: '28px' } }, QTYPES[t].i), QTYPES[t].n)),
      el('hr', { style: { border: 0, borderTop: '1px solid var(--line)', margin: '6px 0' } }),
      el('button', { class: 'g', style: { justifyContent: 'flex-start' }, onclick: async () => {
        m.close(); const L = await BANK.pick(); if (!L || !L.length) return;
        let at = sel ? D.order.indexOf(sel) + 1 : D.order.length;
        L.forEach(q => { D.qs[q.id] = q; D.order.splice(at++, 0, q.id); saveQ(q, true) }); sel = L[L.length - 1].id; saveOrder(); drawForm(); toast('Вставлено з банку: ' + L.length, 'ok');
      } }, el('span', { style: { width: '28px' } }, '📚'), 'Вставити з банку (копії вибраних питань)')));
  }

  function drawForm() {
    form.textContent = '';
    const q = sel && D.qs[sel];
    if (!q) { form.append(el('div', { class: 'empty' }, 'Оберіть питання ліворуч або додайте нове.')); return }
    const i = D.order.indexOf(q.id);
    const ch = (now) => saveQ(q, now);
    const probBox = el('div');
    const showProb = () => { const p = problems(q); probBox.textContent = ''; if (p.length) probBox.append(el('div', { class: 'banner warn small' }, el('ul', { class: 'warnlist', style: { color: 'inherit' } }, p.map(x => el('li', {}, x))))) };
    const chg = now => { ch(now); showProb() };
    // тип
    const typeSel = el('select', { 'aria-label': 'Тип питання' }, Object.keys(QTYPES).map(t => el('option', { value: t }, QTYPES[t].i + ' ' + QTYPES[t].n)));
    typeSel.value = q.t;
    typeSel.onchange = async () => {
      const nt = typeSel.value, choiceT = ['one', 'multi', 'img'];
      if (choiceT.includes(q.t) && choiceT.includes(nt)) { q.t = nt; if (nt === 'one' && q.k.c && q.k.c.length > 1) q.k.c = q.k.c.slice(0, 1); if (nt === 'multi' && q.k.pen == null) q.k.pen = 1 }
      else { if (!await ask('Змінити тип?', 'Варіанти відповідей цього питання буде очищено (текст залишиться).', 'Змінити')) { typeSel.value = q.t; return } const b = blankQ(nt); b.id = q.id; b.text = q.text; b.img = q.img; b.pts = q.pts; b.expl = q.expl; Object.keys(q).forEach(k => delete q[k]); Object.assign(q, b); Object.keys(q).forEach(k => q[k] === undefined && delete q[k]) }
      chg(true); drawForm();
    };
    const pts = el('input', { type: 'number', min: '0.5', step: '0.5', value: q.pts == null ? 1 : q.pts, style: { width: '90px' }, oninput: () => { q.pts = Math.max(0, parseFloat(pts.value) || 0); chg() } });
    const partial = el('select', { style: { width: 'auto' } }, el('option', { value: '' }, 'як у тесті'), el('option', { value: '1' }, 'так'), el('option', { value: '0' }, 'ні (все або нічого)'));
    partial.value = q.partial == null ? '' : q.partial ? '1' : '0';
    partial.onchange = () => { q.partial = partial.value === '' ? null : partial.value === '1'; if (q.partial == null) delete q.partial; chg() };
    form.append(el('div', { class: 'row', style: { marginBottom: '10px' } },
      el('b', { style: { fontSize: '18px' } }, 'Питання ' + (i + 1)), typeSel, el('div', { class: 'grow' }),
      el('button', { class: 'ib', title: 'Вище', disabled: i === 0, onclick: () => { D.order.splice(i, 1); D.order.splice(i - 1, 0, q.id); saveOrder(); drawForm() } }, '▲'),
      el('button', { class: 'ib', title: 'Нижче', disabled: i === D.order.length - 1, onclick: () => { D.order.splice(i, 1); D.order.splice(i + 1, 0, q.id); saveOrder(); drawForm() } }, '▼'),
      q.t !== 'pool' ? el('button', { class: 'ib', title: 'Зберегти копію в банк питань', 'aria-label': 'Зберегти в банк', onclick: async () => { await BANK.load(); const t = await BANK.tagsModal('Зберегти в банк питань', { topic: D.topic || '' }, '📚 Зберегти'); if (!t) return; try { const bid = await BANK.save(q, t, D.title || ''); if (bid && !q.bsrc) { q.bsrc = bid; saveQ(q, true) } toast('Збережено в банк', 'ok') } catch (e) { toast(AE(e), 'err') } } }, '📚') : '',
      el('button', { class: 'ib', title: 'Дублювати', onclick: () => { const c = JSON.parse(JSON.stringify(q)); c.id = newId('q'); D.qs[c.id] = c; D.order.splice(i + 1, 0, c.id); sel = c.id; saveQ(c, true); saveOrder(); drawForm() } }, '⧉'),
      el('button', {
        class: 'ib', title: 'Видалити', onclick: async () => {
          const bak = JSON.parse(JSON.stringify(q)), at = i;
          D.order.splice(i, 1); delete D.qs[q.id]; sel = D.order[Math.min(at, D.order.length - 1)] || null;
          write({ ['qs/' + bak.id]: null, order: D.order }); drawList(); drawForm();
          const t = toast(el('span', {}, 'Питання видалено. ', el('button', { class: 'g small', style: { color: '#fff', borderColor: '#fff' }, onclick: () => { D.qs[bak.id] = bak; D.order.splice(at, 0, bak.id); sel = bak.id; saveQ(bak, true); saveOrder(); drawForm(); t.remove() } }, 'Скасувати')), '', 7000);
        }
      }, '🗑')));
    // текст
    if (q.t !== 'gaps' && q.t !== 'pool') {
      const ta = el('textarea', { rows: 4, placeholder: 'Текст питання. **жирний**, *курсив*, `код`, блок коду між ```', oninput: () => { q.text = ta.value; chg() } });
      ta.value = q.text || '';
      const pic = q.t === 'area' || q.t === 'lbl';   // у цих типах зображення задається в самому редакторі типу
      const imgF = pic ? null : imgField(q.img, tid, u => { if (u) q.img = u; else delete q.img; chg(true) }, 'Зображення до питання');
      if (imgF) ta.onpaste = e => { const f = [...(e.clipboardData && e.clipboardData.files || [])].find(x => x.type.startsWith('image/')); if (f) { e.preventDefault(); imgF.putFile(f) } };
      form.append(el('label', {}, 'Текст питання', ta), imgF || '');
    }
    // за типом
    const body = el('div', { class: 'fieldset' });
    form.append(body);
    typeEditor[q.t](q, body, chg, tid);
    // спільне
    if (q.t === 'pool') { form.append(probBox); showProb(); return }
    if (q.t === 'poll') { form.append(el('p', { class: 'mu small' }, '📊 Опитування не оцінюється: балів не дає й на оцінку не впливає. Результати — у запуску, вкладка «📊 Опитування».'), probBox); showProb(); return }
    const ex = el('textarea', { rows: 2, placeholder: 'Необов’язково: пояснення, яке учень побачить разом із правильною відповіддю', oninput: () => { q.expl = ex.value; if (!q.expl) delete q.expl; chg() } });
    ex.value = q.expl || '';
    const lim = el('input', { type: 'number', min: '0', max: '3600', step: '5', value: q.lim || '', placeholder: 'без ліміту', style: { width: '120px' }, oninput: () => { const v = Math.max(0, Math.round(+lim.value || 0)); if (v) q.lim = v; else delete q.lim; chg() } });
    form.append(el('div', { class: 'grid2' }, el('label', {}, 'Бали', pts), el('label', {}, 'Часткові бали', partial)),
      el('label', { title: 'Коли час вийде, відповідь зафіксується, і тест перейде до наступного питання. У темпі «за вчителем» не діє.' }, 'Ліміт часу на це питання, с (необов’язково)', lim),
      el('label', {}, 'Пояснення', ex), hintBox(), probBox);
    function hintBox() {
      const ht = el('textarea', { rows: 2, placeholder: 'Необов’язково: учень може відкрити її під час тесту — питання тоді оцінюється зі зниженням', oninput: () => { q.hint = ht.value; if (!q.hint.trim()) delete q.hint; hkI.disabled = !q.hint; chg() } });
      ht.value = q.hint || '';
      const hkI = el('input', { type: 'number', min: '0', max: '100', step: '5', value: q.hk == null ? 70 : q.hk, style: { width: '90px' }, disabled: !q.hint, oninput: () => { const v = Math.max(0, Math.min(100, Math.round(+hkI.value))); if (hkI.value === '' || v === 70) delete q.hk; else q.hk = v; chg() } });
      return el('div', { class: 'fieldset' }, el('legend', {}, '💡 Підказка'), ht,
        el('div', { class: 'row', style: { marginTop: '6px' } }, el('span', { class: 'small' }, 'Якщо учень відкрив підказку, питання зараховується на'), hkI, el('span', { class: 'small' }, '% балів')));
    }
    showProb();
  }

  drawList(); drawForm();
  QSTAT.load(); const qsUpd = () => drawList(); QSTAT.subs.add(qsUpd); TA.cleanup.push(() => QSTAT.subs.delete(qsUpd));
  // підказки для папок
  const fl = el('datalist', { id: 'folders' }); mainEl.append(fl);
  tdef().once('value').then(s => { const v = s.val() || {}; [...new Set(Object.values(v).map(t => t.folder).filter(Boolean))].forEach(f => fl.append(el('option', { value: f }))) });
}

/* ---------- редактори за типами ---------- */
const typeEditor = {
  one: (q, b, chg, tid) => optsEditor(q, b, chg, tid, false),
  multi: (q, b, chg, tid) => optsEditor(q, b, chg, tid, true),
  img: (q, b, chg, tid) => optsEditor(q, b, chg, tid, null),
  tf(q, b, chg) {
    const lbl = el('select', { style: { width: 'auto' } }, el('option', { value: 'yn' }, 'Так / Ні'), el('option', { value: 'tf' }, 'Правда / Хибність'));
    lbl.value = q.lbl || 'yn'; lbl.onchange = () => { q.lbl = lbl.value; chg(); draw() };
    const box = el('div', { class: 'row' });
    const draw = () => {
      box.textContent = ''; const L = q.lbl === 'tf' ? ['Правда', 'Хибність'] : ['Так', 'Ні'];
      [true, false].forEach((v, i) => box.append(el('button', { type: 'button', class: q.k.v === v ? 'ok' : 'g', onclick: () => { q.k.v = v; chg(); draw() } }, (q.k.v === v ? '✓ ' : '') + L[i])));
    };
    b.append(el('legend', {}, 'Правильна відповідь'), el('div', { class: 'row' }, el('span', {}, 'Підписи:'), lbl), el('div', { style: { height: '10px' } }), box);
    draw();
  },
  short(q, b, chg) {
    const ta = el('textarea', { rows: 3, placeholder: 'Кожна допустима відповідь з нового рядка', oninput: () => { q.k.a = ta.value.split('\n'); chg() } });
    ta.value = [].concat(q.k.a || []).join('\n');
    const cs = el('input', { type: 'checkbox' }); cs.checked = !!q.k.cs; cs.onchange = () => { q.k.cs = cs.checked; chg() };
    const num = el('input', { type: 'checkbox' }); num.checked = !!q.k.num;
    const tol = el('input', { type: 'number', step: 'any', min: '0', value: q.k.tol || 0, style: { width: '120px' }, oninput: () => { q.k.tol = Math.abs(parseFloat(tol.value) || 0); chg() } });
    const tolRow = el('label', {}, 'Допуск (±)', tol);
    num.onchange = () => { q.k.num = num.checked; tolRow.style.display = num.checked ? '' : 'none'; chg() }; tolRow.style.display = num.checked ? '' : 'none';
    b.append(el('legend', {}, 'Правильні відповіді'), ta,
      el('div', { class: 'mu small' }, 'Пробіли на початку й у кінці, різні апострофи, латинські «двійники» в українських словах і кома/крапка в числах не впливають на результат.'),
      el('label', { class: 'chk' }, cs, 'Враховувати великі й малі літери (для коду: print ≠ Print)'),
      el('label', { class: 'chk' }, num, 'Відповідь — число (учень бачить цифрову клавіатуру)'), tolRow);
  },
  match(q, b, chg) {
    const draw = () => {
      b.textContent = '';
      b.append(el('legend', {}, 'Пари (ліворуч → праворуч)'));
      q.pairs.forEach((p, i) => {
        const l = el('input', { type: 'text', value: p.l.t, placeholder: 'Ліворуч ' + (i + 1), oninput: () => { p.l.t = l.value; chg() } });
        const r = el('input', { type: 'text', value: p.r.t, placeholder: 'Праворуч ' + (i + 1), oninput: () => { p.r.t = r.value; chg() } });
        b.append(el('div', { class: 'opted' }, l, el('span', { class: 'mu' }, '→'), r, el('button', { class: 'ib', title: 'Видалити пару', disabled: q.pairs.length <= 2, onclick: () => { q.pairs.splice(i, 1); chg(); draw() } }, '✕')));
      });
      b.append(el('button', { class: 'g small', onclick: () => { q.pairs.push({ l: { id: newId('l'), t: '' }, r: { id: newId('r'), t: '' } }); chg(); draw() } }, '＋ Пара'));
      b.append(el('div', { class: 'mu small', style: { marginTop: '12px' } }, 'Зайві варіанти праворуч (не мають пари, ускладнюють вибір):'));
      (q.extra || []).forEach((x, i) => {
        const r = el('input', { type: 'text', value: x.t, placeholder: 'Зайвий варіант', oninput: () => { x.t = r.value; chg() } });
        b.append(el('div', { class: 'opted' }, r, el('button', { class: 'ib', title: 'Видалити', onclick: () => { q.extra.splice(i, 1); chg(); draw() } }, '✕')));
      });
      b.append(el('button', { class: 'g small', onclick: () => { (q.extra = q.extra || []).push({ id: newId('r'), t: '' }); chg(); draw() } }, '＋ Зайвий варіант'));
    };
    draw();
  },
  order(q, b, chg) {
    const draw = () => {
      b.textContent = ''; b.append(el('legend', {}, 'Елементи в ПРАВИЛЬНОМУ порядку (учень побачить їх перемішаними)'));
      q.items.forEach((it, i) => {
        const t = el('input', { type: 'text', value: it.t, placeholder: 'Крок ' + (i + 1), oninput: () => { it.t = t.value; chg() } });
        b.append(el('div', { class: 'opted' }, el('span', { class: 'mono mu' }, (i + 1) + '.'), t,
          el('button', { class: 'ib', disabled: i === 0, onclick: () => { q.items.splice(i - 1, 0, q.items.splice(i, 1)[0]); chg(); draw() } }, '▲'),
          el('button', { class: 'ib', disabled: i === q.items.length - 1, onclick: () => { q.items.splice(i + 1, 0, q.items.splice(i, 1)[0]); chg(); draw() } }, '▼'),
          el('button', { class: 'ib', disabled: q.items.length <= 2, onclick: () => { q.items.splice(i, 1); chg(); draw() } }, '✕')));
      });
      b.append(el('button', { class: 'g small', onclick: () => { q.items.push({ id: newId('i'), t: '' }); chg(); draw() } }, '＋ Елемент'));
    };
    draw();
  },
  gaps(q, b, chg) {
    const ta = el('textarea', { rows: 6, placeholder: 'Функція [[print]] виводить дані, а функція [[*input|print|len]] зчитує їх із клавіатури.' });
    ta.value = q.src || '';
    const cs = el('input', { type: 'checkbox' }); cs.checked = !!(q.k && q.k.cs); cs.onchange = () => { q.k.cs = cs.checked; chg() };
    const prev = el('div', { class: 'panel', style: { marginTop: '10px', boxShadow: 'none' } });
    const upd = () => {
      const g = parseGaps(q.src); prev.textContent = '';
      prev.append(el('div', { class: 'mu small' }, 'Так побачить учень (пропусків: ' + g.n + '):'), QV.render({ id: q.id, t: 'gaps', parts: g.parts }, { seed: 'p', shuffle: false }).el);
    };
    ta.oninput = () => { q.src = ta.value; chg(); upd() };
    b.append(el('legend', {}, 'Текст із пропусками'), ta,
      el('div', { class: 'mu small' }, el('code', {}, '[[відповідь]]'), ' — поле для введення; кілька допустимих: ', el('code', {}, '[[масив|список]]'), '. Випадний список: ', el('code', {}, '[[*правильний|хибний|ще]]'), ' (зірочка — правильний).'),
      el('label', { class: 'chk' }, cs, 'Враховувати великі й малі літери'), prev);
    upd();
  },
  essay(q, b, chg) {
    const s = el('textarea', { rows: 3, placeholder: 'Зразок відповіді (учень побачить, якщо показ відповідей увімкнено)', oninput: () => { q.k.sample = s.value; chg() } }); s.value = q.k.sample || '';
    const c = el('textarea', { rows: 3, placeholder: 'Критерії оцінювання (бачите лише ви)', oninput: () => { q.k.crit = c.value; chg() } }); c.value = q.k.crit || '';
    b.append(el('legend', {}, 'Розгорнута відповідь — оцінюєте вручну'), el('label', {}, 'Зразок', s), el('label', {}, 'Критерії', c));
  }
};
function optsEditor(q, b, chg, tid, multi) {
  const isImg = multi === null;
  const many = () => q.t === 'multi' || (isImg && q.multi);
  const draw = () => {
    b.textContent = '';
    b.append(el('legend', {}, isImg ? 'Варіанти-зображення' : 'Варіанти відповіді'), el('div', { class: 'mu small' }, many() ? 'Позначте ✓ усі правильні.' : 'Позначте ✓ правильний.'));
    q.opts.forEach((o, i) => {
      const C = [].concat(q.k.c || []), on = C.includes(o.id);
      const box = el('label', { class: 'okbox' + (on ? ' on' : ''), title: 'Правильний' }, el('input', { type: many() ? 'checkbox' : 'radio', name: 'k' + q.id, checked: on }), on ? '✓' : '');
      box.querySelector('input').onchange = () => { if (many()) q.k.c = on ? C.filter(x => x !== o.id) : C.concat(o.id); else q.k.c = [o.id]; chg(); draw() };
      const t = el('input', { type: 'text', value: o.t || '', placeholder: isImg ? 'Підпис (необов’язково)' : 'Варіант ' + (i + 1), oninput: () => { o.t = t.value; chg() } });
      const pic = el('button', { type: 'button', class: 'g small', title: 'Зображення варіанта' }, o.img ? el('img', { src: IMG.src(o.img), class: 'thumb', alt: '' }) : '🖼');
      pic.onclick = async () => {
        if (o.img && !(await ask('Зображення варіанта', 'Замінити або прибрати?', 'Замінити'))) { if (await ask('Прибрати зображення?', '', 'Прибрати')) { delete o.img; chg(true); draw() } return }
        const f = await IMG.pick(); if (!f) return; pic.disabled = true; pic.textContent = '…';
        try { o.img = await IMG.upload(f, tid); chg(true) } catch (e) { toast(e.message, 'err', 7000) } draw();
      };
      b.append(el('div', { class: 'opted' }, box, t, pic, el('button', { class: 'ib', title: 'Видалити варіант', disabled: q.opts.length <= 2, onclick: () => { q.opts.splice(i, 1); q.k.c = C.filter(x => x !== o.id); chg(); draw() } }, '✕')));
    });
    b.append(el('button', { class: 'g small', disabled: q.opts.length >= 10, onclick: () => { q.opts.push({ id: newId('o'), t: '' }); chg(); draw() } }, '＋ Варіант'));
    const extra = el('div', { style: { marginTop: '10px' } });
    if (isImg) { const m = el('input', { type: 'checkbox', checked: !!q.multi }); m.onchange = () => { q.multi = m.checked; if (!m.checked && q.k.c && q.k.c.length > 1) q.k.c = q.k.c.slice(0, 1); chg(); draw() }; extra.append(el('label', { class: 'chk' }, m, 'Можна обрати кілька зображень')) }
    if (many()) {
      const pen = el('select', { style: { width: 'auto' } }, el('option', { value: '1' }, 'повний (1)'), el('option', { value: '0.5' }, 'половинний (0,5)'), el('option', { value: '0' }, 'без штрафу (0)'));
      pen.value = String(q.k.pen == null ? 1 : q.k.pen); pen.onchange = () => { q.k.pen = +pen.value; chg() };
      extra.append(el('div', { class: 'row' }, el('span', {}, 'Штраф за неправильно обраний варіант:'), pen));
    }
    const fx = el('input', { type: 'checkbox', checked: !!q.fix }); fx.onchange = () => { q.fix = fx.checked || null; if (!q.fix) delete q.fix; chg() };
    extra.append(el('label', { class: 'chk' }, fx, 'Не перемішувати варіанти (наприклад, є «усі відповіді правильні»)'));
    b.append(extra);
  };
  draw();
}

/* ---------- налаштування тесту ---------- */
function settingsModal(D, save, launch) {
  const s = Object.assign({}, DEF_SET, D.set || {});
  const sel = (k, opts) => { const x = el('select', {}, opts.map(([v, t]) => el('option', { value: String(v) }, t))); x.value = String(s[k]); x.onchange = () => { const v = x.value; s[k] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) || v === '' ? v : +v; vis() }; return x };
  const chk = (k, txt) => { const x = el('input', { type: 'checkbox' }); x.checked = !!s[k]; x.onchange = () => { s[k] = x.checked; vis() }; return el('label', { class: 'chk' }, x, txt) };
  const lim = el('input', { type: 'number', min: '0', max: '600', value: Math.round((s.limit || 0) / 60), style: { width: '110px' } });
  lim.oninput = () => { s.limit = Math.max(0, Math.round(+lim.value || 0)) * 60 };
  const fxN = el('input', { type: 'number', min: '1', max: '20', value: s.fxN || 3, style: { width: '90px' } }); fxN.oninput = () => { s.fxN = Math.max(1, +fxN.value || 3) };
  const fxMin = el('input', { type: 'number', min: '0', max: '30', step: '0.5', value: (s.fxMin == null ? 1500 : s.fxMin) / 1000, style: { width: '90px' } }); fxMin.oninput = () => { s.fxMin = Math.round((+fxMin.value || 0) * 1000) };
  const pick = el('input', { type: 'number', min: '0', max: '200', value: s.pick || 0, style: { width: '110px' } }); pick.oninput = () => { s.pick = Math.max(0, Math.round(+pick.value || 0)) };
  const desc = el('textarea', { rows: 3, placeholder: 'Інструкція для учня перед початком (необов’язково)' }); desc.value = s.desc || ''; desc.oninput = () => { s.desc = desc.value };
  const fxNRow = el('label', {}, 'Кількість виходів N', fxN), backRow = chk('back', 'Можна повертатися до попередніх питань і змінювати відповіді');
  const vis = () => { fxNRow.style.display = ['lock', 'submit'].includes(s.fx) ? '' : 'none'; backRow.style.display = s.pace === 'teacher' ? 'none' : '' };
  const body = el('div', {},
    el('div', { class: 'fieldset' }, el('legend', {}, 'Хід тесту'),
      el('label', {}, 'Темп', sel('pace', [['free', 'Вільний: кожен у своєму темпі'], ['teacher', 'За вчителем: питання відкриваю я, по одному']])),
      backRow, chk('shufQ', 'Перемішувати питання (у кожного учня свій порядок)'), chk('shufO', 'Перемішувати варіанти відповідей'),
      el('label', {}, 'Ліміт часу на тест, хв (0 — без обмеження)', lim),
      el('label', {}, 'Вибірка: скільки випадкових питань тесту давати кожному учневі (0 — усі)', pick),
      el('div', { class: 'mu small' }, 'Пункти «🎲 Випадкові з банку» додаються до вибірки окремо.')),
    el('div', { class: 'fieldset' }, el('legend', {}, 'Оцінювання'),
      chk('partial', 'Часткові бали (за частково правильну відповідь)'),
      el('label', {}, 'Що бачить учень після здачі', sel('show', [['none', 'Нічого'], ['score', 'Бал і оцінку'], ['marks', '+ які питання правильні, які ні'], ['keys', '+ правильні відповіді й пояснення']])),
      el('label', {}, 'Коли бачить', sel('when', [['now', 'Одразу після здачі'], ['close', 'Після закриття вікна часу (для «Вікна часу»)'], ['pub', 'Коли я натисну «Опублікувати результати»']])),
      chk('instant', 'Показувати «правильно / ні» одразу після кожної відповіді (лише «Наживо»)')),
    el('div', { class: 'fieldset' }, el('legend', {}, 'Контроль виходів зі сторінки'),
      el('label', {}, 'Режим', sel('fx', [['off', 'Не фіксувати'], ['log', 'Лише фіксувати'], ['warn', 'Фіксувати й попереджати учня'], ['lock', 'Блокувати після N виходів (розблоковую я)'], ['submit', 'Здавати тест автоматично після N виходів']])),
      fxNRow, el('label', {}, 'Не рахувати виходи, коротші за (с)', fxMin),
      chk('fs', 'Вимагати повноекранний режим (на iPhone недоступний — там лише фіксація)')),
    el('label', {}, 'Інструкція для учня', desc));
  vis();
  return new Promise(res => {
    let done = false;
    const m = modal(launch ? 'Налаштування запуску' : 'Налаштування тесту', body, {
      cls: 'mid', onClose: () => { if (!done) res(null) },
      foot: [el('button', { class: 'g', onclick: () => m.close() }, 'Скасувати'), el('button', { onclick: () => { done = true; if (save) save(s); res(s); m.close() } }, launch ? 'Далі' : 'Зберегти')]
    });
  });
}

/* ---------- «Пройти як учень»: локальний прогін без запису результатів ---------- */
async function previewModal(D0) {
  const X = await BANK.expand(D0), D = Object.assign({}, D0, { qs: X.qs, order: X.order });
  const seed = 'pv' + Date.now(), mine = GR.qset({ order: X.order, draw: X.draw }, seed);
  const qs = {}, keys = {};
  D.order.forEach(id => { const { pub, key } = splitQ(D.qs[id]); if (pub.img) pub.img = IMG.src(pub.img); if (pub.pic) pub.pic = IMG.src(pub.pic); (pub.opts || []).concat(pub.cards || []).forEach(o => { if (o.img) o.img = IMG.src(o.img) }); qs[id] = pub; keys[id] = key });
  if (!D.order.length) return toast('У тесті ще немає питань');
  const frame = el('div', { class: 'pvframe' });
  const sizes = [['ПК', '100%'], ['Планшет', '820px'], ['Телефон', '375px']];
  const bar = el('div', { class: 'tabs' }, sizes.map(([n, w], i) => el('button', { class: i ? '' : 'on', onclick: e => { [...bar.children].forEach(x => x.classList.remove('on')); e.target.classList.add('on'); frame.style.maxWidth = w } }, n)));
  const res = el('div');
  let p = null;
  modal('Перегляд: ' + (D.title || 'тест'), el('div', {}, el('div', { class: 'row', style: { marginBottom: '10px' } }, bar, el('span', { class: 'mu small' }, 'Результати нікуди не записуються.')), frame, res), { cls: 'wide', onClose: () => p && p.destroy() });
  frame.style.cssText = 'margin:0 auto;border:1px solid var(--line);border-radius:12px;overflow:hidden;max-width:100%;transition:max-width .2s';
  const s = D.set || {}, HT = {};
  p = Player(frame, {
    title: D.title, who: 'Перегляд', qs, order: s.shufQ === false ? mine : shuffled(mine, seed + '|Q'), seed, shuffleOpts: s.shufO !== false, back: s.back !== false || s.pace === 'teacher',
    deadline: () => 0, onAnswer() { },
    openHint: id => { HT[id] = Date.now(); return Promise.resolve(String(D.qs[id].hint || '')) },
    onSubmit() {
      p.finish();
      const r = GR.attempt(qs, mine, keys, p.answers(), null, { partial: s.partial !== false, seed, hints: HT });
      res.textContent = '';
      res.append(el('div', { class: 'banner ok' }, el('b', {}, 'Результат: ' + fmtNum(r.sc) + ' з ' + fmtNum(r.mx) + ' (' + fmtNum(r.pct) + ' %) → оцінка ' + r.gr + (r.pend ? ' (без розгорнутих відповідей)' : '')),
        el('div', { class: 'cnts' }, ['ok', 'part', 'bad', 'none', 'pend'].map(k => el('span', { class: 'chip st-' + k }, ST_SYM[k] + ' ' + ST_LBL[k] + ': ' + r.cnt[k])))));
      res.scrollIntoView({ behavior: 'smooth' });
    }
  });
}
