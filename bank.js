/* Онлайн-тести · банк питань (етап 4).
   tests/bank/{uid}/{bid} = { q: питання з ключем (як у редакторі), tags: {cls, topic, diff}, ts, from }
   Питання з банку вставляються в тест копією; пункт «🎲 Випадкові з банку» розгортається під час запуску. */
const BANK = (() => {
  let items = {}, ready = false, ref = null;
  const waiters = [], subs = new Set();
  const DIFF = { 1: 'легке', 2: 'середнє', 3: 'складне' };
  const nrm = s => String(s == null ? '' : s).trim().toLowerCase().replace(/\s+/g, ' ');
  function load() {
    if (ready) return Promise.resolve(items);
    if (!ref) {
      ref = T('bank/' + TA.uid);
      ref.on('value', s => { items = s.val() || {}; ready = true; B.ready = true; waiters.splice(0).forEach(f => f(items)); subs.forEach(f => { try { f() } catch (e) { } }) },
        () => { ready = true; B.ready = true; waiters.splice(0).forEach(f => f(items)) });
    }
    return new Promise(r => waiters.push(r));
  }
  const list = () => Object.keys(items).map(bid => Object.assign({ bid }, items[bid])).filter(x => x.q && x.q.t && x.q.t !== 'pool').sort((a, b) => (a.ts || 0) - (b.ts || 0));
  function match(f) {
    f = f || {};
    return list().filter(x => {
      const t = x.tags || {};
      if (f.cls && nrm(t.cls) !== nrm(f.cls)) return false;
      if (f.topic && nrm(t.topic) !== nrm(f.topic)) return false;
      if (f.diff && String(t.diff || '') !== String(f.diff)) return false;
      if (f.type && x.q.t !== f.type) return false;
      if (f.text && !nrm(qPlain(x.q) + ' ' + (t.topic || '')).includes(nrm(f.text))) return false;
      return true;
    });
  }
  const tagVals = k => [...new Set(list().map(x => (x.tags || {})[k]).filter(v => v != null && String(v).trim()).map(v => String(v).trim()))].sort((a, b) => a.localeCompare(b, 'uk', { numeric: true }));
  // копія питання з банку пам’ятає, звідки вона (bsrc) — для статистики складності (5.13)
  const copyQ = (q, id, src) => { const c = JSON.parse(JSON.stringify(q)); c.id = id || newId('q'); if (src) c.bsrc = src; return c };
  async function save(q, tags, from) {
    const c = copyQ(q); delete c.id; delete c.bsrc;
    const r = T('bank/' + TA.uid).push();
    await r.set({ q: c, tags: { cls: String(tags.cls || '').trim(), topic: String(tags.topic || '').trim(), diff: tags.diff ? +tags.diff : 0 }, ts: SV(), from: from || '' });
    return r.key;
  }

  /* ---------- вікно тегів ---------- */
  function tagsModal(title, init, okText) {
    init = init || {};
    const dl = (id, vals) => el('datalist', { id }, vals.map(v => el('option', { value: v })));
    const cls = el('input', { type: 'text', value: init.cls || '', placeholder: 'напр. 9', list: 'bk-cls', style: { width: '140px' } });
    const topic = el('input', { type: 'text', value: init.topic || '', placeholder: 'напр. Списки в Python', list: 'bk-topic' });
    const diff = el('select', { style: { width: 'auto' } }, el('option', { value: '' }, '—'), [1, 2, 3].map(d => el('option', { value: d }, DIFF[d])));
    diff.value = init.diff ? String(init.diff) : '';
    return new Promise(res => {
      let done = false;
      const m = modal(title, el('div', {}, dl('bk-cls', [...new Set(tagVals('cls').concat(['5', '6', '7', '8', '9', '10', '11']))]), dl('bk-topic', tagVals('topic')),
        el('div', { class: 'grid2' }, el('label', {}, 'Клас', cls), el('label', {}, 'Складність', diff)), el('label', {}, 'Тема', topic),
        el('p', { class: 'mu small' }, 'За цими тегами питання можна знайти в банку й брати випадково в тести.')), {
        onClose: () => { if (!done) res(null) },
        foot: [el('button', { class: 'g', onclick: () => m.close() }, 'Скасувати'), el('button', { onclick: () => { done = true; res({ cls: cls.value.trim(), topic: topic.value.trim(), diff: diff.value ? +diff.value : 0 }); m.close() } }, okText || 'Зберегти')]
      });
      setTimeout(() => (init.topic ? diff : topic).focus(), 50);
    });
  }

  /* ---------- фільтри (спільні для сторінки й вікон) ---------- */
  function filters(f, onchg, opts) {
    opts = opts || {};
    const s = (k, label, vals) => { const x = el('select', { 'aria-label': label, style: { width: 'auto', maxWidth: '200px' } }, el('option', { value: '' }, label + ': усі'), vals.map(([v, t]) => el('option', { value: v }, t))); x.value = f[k] || ''; if (!vals.length && !f[k]) { x.disabled = true; x.title = list().length ? 'У питань банку ще немає такого тегу. Задайте його кнопкою «🏷».' : 'Банк порожній: список з’явиться, коли в ньому будуть питання.' } x.onchange = () => { f[k] = x.value; onchg() }; return x };
    const q = el('input', { type: 'search', placeholder: 'Пошук у тексті…', value: f.text || '', style: { width: '200px' } }); q.oninput = () => { f.text = q.value; onchg() };
    const types = [...new Set(list().map(x => x.q.t))].filter(t => QTYPES[t]).map(t => [t, QTYPES[t].i + ' ' + QTYPES[t].n]);
    return el('div', { class: 'row bkf' }, opts.noText ? '' : q, s('cls', 'Клас', tagVals('cls').map(v => [v, v])), s('topic', 'Тема', tagVals('topic').map(v => [v, v])),
      s('diff', 'Складність', [1, 2, 3].map(d => [String(d), DIFF[d]])), s('type', 'Тип', types));
  }
  const tagChips = t => { t = t || {}; return [t.cls ? el('span', { class: 'tag' }, t.cls + ' кл.') : '', t.topic ? el('span', { class: 'tag' }, t.topic) : '', t.diff ? el('span', { class: 'tag d' + t.diff }, DIFF[t.diff]) : ''] };

  /* перегляд питання з правильною відповіддю */
  function preview(x) {
    const { pub, key } = splitQ(copyQ(x.q, 'pv'));
    if (pub.img) pub.img = IMG.src(pub.img); if (pub.pic) pub.pic = IMG.src(pub.pic);
    (pub.opts || []).concat(pub.cards || []).forEach(o => { if (o.img) o.img = IMG.src(o.img) });
    const txt = pub.t === 'calc' ? GR.calcText(pub, GR.calcVals(pub, 'bank')) : pub.text;
    modal(QTYPES[x.q.t].i + ' ' + QTYPES[x.q.t].n, el('div', {}, el('div', { class: 'row' }, tagChips(x.tags)), txt ? mdEl(txt, 'qtext') : '', pub.img ? el('img', { src: pub.img, class: 'qimg', alt: '' }) : '',
      QV.render(pub, { seed: 'bank', shuffle: false, ro: true, key }).el,
      el('div', { class: 'key', style: { marginTop: '10px' } }, 'Правильно: ' + QV.keyText(pub, key, 'bank'))), { cls: 'mid' });
  }

  /* ---------- сторінка «Банк» ---------- */
  function view() {
    const f = {}, chosen = new Set();
    const head = el('div', { class: 'thead' }, el('h1', { class: 'grow' }, 'Банк питань'));
    const fbox = el('div'), box = el('div', { class: 'list' }), bar = el('div', { class: 'row', style: { margin: '10px 0' } });
    mainEl.append(head, el('p', { class: 'mu' }, 'Сюди потрапляють питання, збережені кнопкою «📚» у редакторі тесту. З банку їх можна вставляти в інші тести копіями або брати випадково: пункт «🎲 Випадкові з банку» в тесті.'), fbox, bar, box);
    const draw = () => {
      const L = match(f); box.textContent = ''; bar.textContent = '';
      [...chosen].forEach(b => { if (!items[b]) chosen.delete(b) });
      bar.append(el('span', { class: 'mu small grow' }, 'Знайдено: ' + L.length + ' з ' + list().length + (chosen.size ? ' · вибрано: ' + chosen.size : '')),
        el('button', { class: 'g small', onclick: () => { L.forEach(x => chosen.add(x.bid)); draw() } }, 'Вибрати всі знайдені'),
        chosen.size ? el('button', { class: 'g small', onclick: () => { chosen.clear(); draw() } }, 'Зняти вибір') : '',
        el('button', { class: 'small', disabled: !chosen.size, onclick: () => toTest([...chosen]) }, '➕ Додати вибрані в тест…'),
        el('button', { class: 'g small', disabled: !chosen.size, onclick: () => retag([...chosen]) }, '🏷 Змінити теги'),
        el('button', { class: 'g small', disabled: !chosen.size, onclick: async () => { if (!(await ask('Видалити з банку?', 'Вибраних питань: ' + chosen.size + '. У тестах, куди їх уже вставлено, копії залишаться.', 'Видалити'))) return; const u = {}; chosen.forEach(b => u[b] = null); await T('bank/' + TA.uid).update(u); chosen.clear(); toast('Видалено') } }, '🗑 Видалити'),
        el('button', { class: 'g small', title: 'Резервна копія банку', onclick: exportJSON }, '⬇ JSON'));
      if (!list().length) { box.append(el('div', { class: 'panel empty' }, 'Банк порожній. Відкрийте будь-який тест і біля питання натисніть «📚», щоб зберегти його сюди з тегами.')); return }
      if (!L.length) { box.append(el('div', { class: 'panel empty' }, 'Нічого не знайдено за цими фільтрами.')); return }
      L.forEach(x => {
        const cb = el('input', { type: 'checkbox', checked: chosen.has(x.bid), 'aria-label': 'Вибрати' }); cb.onchange = () => { cb.checked ? chosen.add(x.bid) : chosen.delete(x.bid); draw() };
        box.append(el('div', { class: 'litem bkitem' }, cb, el('span', { 'aria-hidden': 'true', style: { fontSize: '20px' } }, QTYPES[x.q.t].i),
          el('div', { class: 'lt' }, el('b', {}, (qPlain(x.q) || QTYPES[x.q.t].n).slice(0, 160)), el('div', { class: 'row', style: { gap: '4px' } }, tagChips(x.tags), QSTAT.badge(QSTAT.forBank(x.bid)), x.from ? el('span', { class: 'mu small' }, 'з тесту «' + x.from + '»') : '')),
          el('button', { class: 'ib', title: 'Переглянути', 'aria-label': 'Переглянути', onclick: () => preview(x) }, '👁'),
          el('button', { class: 'ib', title: 'Теги', 'aria-label': 'Змінити теги', onclick: () => retag([x.bid]) }, '🏷')));
      });
    };
    const redraw = () => { fbox.textContent = ''; fbox.append(filters(f, draw)); draw() };
    box.append(el('div', { class: 'mu' }, 'Завантаження…'));
    load().then(redraw);
    subs.add(redraw); TA.cleanup.push(() => subs.delete(redraw));
    QSTAT.subs.add(draw); TA.cleanup.push(() => QSTAT.subs.delete(draw));
    head.after(QSTAT.bankBar());
  }
  async function retag(bids) {
    const first = items[bids[0]] || {};
    const t = await tagsModal(bids.length > 1 ? 'Теги для ' + bids.length + ' питань' : 'Теги питання', first.tags || {});
    if (!t) return;
    const u = {}; bids.forEach(b => u[b + '/tags'] = t);
    await T('bank/' + TA.uid).update(u); toast('Теги збережено', 'ok');
  }
  async function toTest(bids) {
    const v = (await tdef().once('value')).val() || {};
    const ids = Object.keys(v).filter(id => !v[id].arch).sort((a, b) => (v[b].upd || 0) - (v[a].upd || 0));
    const sel = el('select', {}, el('option', { value: '' }, '＋ Новий тест'), ids.map(id => el('option', { value: id }, v[id].title || 'Без назви')));
    if (!(await ask('Додати ' + bids.length + ' пит. в тест', el('label', {}, 'Тест', sel), 'Додати'))) return;
    let tid = sel.value, D = tid ? v[tid] : { title: 'Тест з банку', topic: '', qs: {}, order: [], created: SV() };
    if (!tid) tid = tdef().push().key;
    D.qs = D.qs || {}; D.order = D.order || [];
    bids.forEach(b => { const c = copyQ(items[b].q, null, b); D.qs[c.id] = c; D.order.push(c.id) });
    await tdef(tid).update({ title: D.title, topic: D.topic || '', qs: D.qs, order: D.order, upd: SV(), created: D.created || SV() });
    toast(el('span', {}, 'Додано в «' + D.title + '». ', el('button', { class: 'g small', style: { color: '#fff', borderColor: '#fff' }, onclick: () => location.hash = '#edit/' + tid }, 'Відкрити')), 'ok', 6000);
  }
  function exportJSON() {
    const out = { format: 'online-tests-bank', v: 1, items: list().map(x => ({ tags: x.tags, from: x.from, q: x.q })) };
    const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' })), download: 'bank_' + fmtDate(Date.now()).replace(/\D+/g, '-') + '.json' });
    document.body.append(a); a.click(); a.remove();
  }

  /* ---------- вибір питань з банку для редактора: повертає копії ---------- */
  async function pick() {
    await load();
    const f = {}, chosen = new Set(), box = el('div', { class: 'list bkpick' }), cnt = el('span', { class: 'mu small grow' });
    return new Promise(res => {
      let done = false;
      const ok = el('button', { disabled: true, onclick: () => { done = true; res([...chosen].filter(b => items[b]).map(b => copyQ(items[b].q, null, b))); m.close() } }, 'Вставити');
      const draw = () => {
        box.textContent = ''; const L = match(f);
        if (!L.length) box.append(el('div', { class: 'mu', style: { padding: '12px' } }, list().length ? 'Нічого не знайдено.' : 'Банк порожній. Збережіть питання кнопкою «📚» біля питання.'));
        L.forEach(x => { const cb = el('input', { type: 'checkbox', checked: chosen.has(x.bid) }); cb.onchange = () => { cb.checked ? chosen.add(x.bid) : chosen.delete(x.bid); upd() }; box.append(el('label', { class: 'litem bkitem', style: { cursor: 'pointer' } }, cb, el('span', { 'aria-hidden': 'true' }, QTYPES[x.q.t].i), el('div', { class: 'lt' }, el('span', {}, (qPlain(x.q) || QTYPES[x.q.t].n).slice(0, 140)), el('div', { class: 'row', style: { gap: '4px' } }, tagChips(x.tags))))) });
      };
      const upd = () => { cnt.textContent = 'Вибрано: ' + chosen.size; ok.disabled = !chosen.size; ok.textContent = chosen.size ? 'Вставити ' + chosen.size : 'Вставити' };
      const m = modal('Питання з банку', el('div', {}, filters(f, draw), box), { cls: 'mid', onClose: () => { if (!done) res(null) }, foot: [cnt, el('button', { class: 'g', onclick: () => m.close() }, 'Скасувати'), ok] });
      draw(); upd();
    });
  }

  /* ---------- розгортання тесту перед запуском чи переглядом ----------
     «🎲 Випадкові з банку» → копії підхожих питань + група вибірки; set.pick — N випадкових з власних питань тесту */
  async function expand(D) {
    const order = [], qs = {}, draw = [], fixed = [];
    const pools = (D.order || []).filter(id => D.qs[id] && D.qs[id].t === 'pool');
    if (pools.length) await load();
    (D.order || []).forEach(id => {
      const q = D.qs[id]; if (!q) return;
      if (q.t !== 'pool') { order.push(id); qs[id] = q; fixed.push(id); return }
      const L = match(q.f), ids = [];
      L.forEach(x => { const c = copyQ(x.q, id + '_' + x.bid, x.bid); qs[c.id] = c; order.push(c.id); ids.push(c.id) });
      if (ids.length) draw.push({ ids, n: Math.min(Math.max(1, +q.n || 1), ids.length) });
    });
    const pk = +((D.set || {}).pick || 0);
    if (pk > 0 && pk < fixed.length) draw.unshift({ ids: fixed, n: pk });
    return { qs, order, draw };
  }
  const B = { load, match, save, tagsModal, view, pick, expand, preview, tagVals, filters, DIFF, ready: false, get items() { return items } };
  return B;
})();

/* редактор пункту «🎲 Випадкові з банку» */
typeEditor.pool = function (q, b, chg) {
  q.f = q.f || {};
  const n = el('input', { type: 'number', min: '1', max: '50', value: q.n || 3, style: { width: '90px' } });
  const info = el('div', { style: { marginTop: '10px' } });
  const show = () => {
    info.textContent = '';
    if (!BANK.ready) { info.append(el('div', { class: 'mu' }, 'Завантаження банку…')); return }
    const L = BANK.match(q.f);
    info.append(el('div', { class: L.length >= (+q.n || 1) ? 'mu' : 'err' }, 'Підходить питань у банку: ' + L.length + (L.length < (+q.n || 1) ? ' — менше, ніж треба взяти' : '') + '. Кожен учень отримає ' + Math.min(+q.n || 1, L.length) + ' випадкових із них (у кожного свої).'),
      el('ul', { class: 'small', style: { maxHeight: '220px', overflow: 'auto', margin: '6px 0 0' } }, L.slice(0, 60).map(x => el('li', {}, QTYPES[x.q.t].i + ' ' + (qPlain(x.q) || QTYPES[x.q.t].n).slice(0, 120) + ' · ' + (x.q.pts == null ? 1 : x.q.pts) + ' б.'))));
  };
  n.oninput = () => { q.n = Math.max(1, Math.round(+n.value || 1)); chg(); show() };
  const fb = el('div');
  const drawF = () => { fb.textContent = ''; fb.append(BANK.filters(q.f, () => { chg(); show() }, { noText: true })) };
  b.append(el('legend', {}, 'Випадкові питання з банку'), el('div', { class: 'row' }, el('span', {}, 'Скільки питань брати:'), n), el('div', { class: 'mu small', style: { margin: '8px 0 4px' } }, 'Які питання підходять (порожній фільтр — будь-які):'), fb, info,
    el('p', { class: 'mu small' }, 'Набір фіксується в момент запуску: питання, додані в банк пізніше, у вже створений запуск не потраплять. Бали — як у кожного питання в банку.'));
  drawF(); show();
  if (!BANK.ready) BANK.load().then(() => { drawF(); show(); chg() });
};
