/* Онлайн-тести · імпорт і експорт тестів (етап 4): JSON у форматі платформи й простий CSV для типів 1–4.
   Перед імпортом — попередній перегляд кожного питання й список помилок. */
const IO = (() => {
  const CSV_HEAD = ['Тип', 'Бали', 'Питання', 'Правильна відповідь', 'Пояснення', 'Варіант 1', 'Варіант 2', 'Варіант 3', 'Варіант 4', 'Варіант 5', 'Варіант 6'];
  const TYPE_IN = { one: 'one', 'один': 'one', 'одна': 'one', '1': 'one', multi: 'multi', 'кілька': 'multi', 'декілька': 'multi', '2': 'multi', tf: 'tf', 'так/ні': 'tf', 'так-ні': 'tf', 'правда/хибність': 'tf', '3': 'tf', short: 'short', 'коротка': 'short', 'коротка відповідь': 'short', '4': 'short' };
  const TYPE_OUT = { one: 'один', multi: 'кілька', tf: 'так/ні', short: 'коротка' };
  const LET = 'АБВГҐДЕЄЖЗ', LAT = 'ABCDEFGHIJ';

  /* CSV: роздільник ; або , (визначається за першим рядком), лапки, переноси в лапках, BOM */
  function parseCSV(text) {
    text = String(text || '').replace(/^\uFEFF/, '');
    const first = text.split(/\r?\n/)[0] || '';
    const d = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : (first.includes('\t') ? '\t' : ',');
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c; continue }
      if (c === '"' && cell === '') { q = true; continue }
      if (c === d) { row.push(cell); cell = ''; continue }
      if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; continue }
      cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row) }
    return rows.filter(r => r.some(x => String(x).trim() !== ''));
  }
  const csvCell = v => { const s = String(v == null ? '' : v); return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s };

  /* рядки CSV → питання редактора; помилки з номерами рядків */
  function fromCSV(text) {
    const rows = parseCSV(text), out = [], errs = [];
    if (!rows.length) return { qs: out, errs: ['Файл порожній'] };
    let head = rows[0].map(h => String(h).trim().toLowerCase()), start = 1;
    if (!['тип', 'type'].includes(head[0])) { head = CSV_HEAD.map(h => h.toLowerCase()); start = 0 }
    const col = name => head.findIndex(h => h.startsWith(name));
    const cT = col('тип') >= 0 ? col('тип') : col('type'), cP = col('бал'), cQ = col('питан'), cA = col('правил'), cE = col('пояснен');
    const cO = head.map((h, i) => /^(варіант|option)/.test(h) ? i : -1).filter(i => i >= 0);
    for (let r = start; r < rows.length; r++) {
      const R = rows[r], ln = 'рядок ' + (r + 1), g = i => i >= 0 ? String(R[i] == null ? '' : R[i]).trim() : '';
      const t = TYPE_IN[g(cT).toLowerCase()];
      if (!t) { errs.push(ln + ': невідомий тип «' + g(cT) + '» (один, кілька, так/ні, коротка)'); continue }
      const q = blankQ(t); q.text = g(cQ);
      const pts = GR.num(g(cP)); if (g(cP) && !isNaN(pts)) q.pts = Math.max(0, pts);
      if (g(cE)) q.expl = g(cE);
      const ans = g(cA), P = [];
      if (!q.text) P.push('немає тексту питання');
      if (t === 'one' || t === 'multi') {
        const opts = cO.map(g).filter(Boolean);
        q.opts = opts.map(x => ({ id: newId('o'), t: x }));
        const idx = ans.split(/[,\s;]+/).filter(Boolean).map(a => { a = a.toUpperCase(); if (/^\d+$/.test(a)) return +a - 1; const i = LET.indexOf(a); return i >= 0 ? i : LAT.indexOf(a) });
        if (idx.some(i => i < 0 || i >= opts.length)) P.push('правильна відповідь «' + ans + '» не відповідає жодному варіанту');
        q.k.c = idx.filter(i => i >= 0 && i < opts.length).map(i => q.opts[i].id);
        if (opts.length < 2) P.push('менше 2 варіантів');
        if (t === 'one' && q.k.c.length > 1) P.push('для типу «один» вказано кілька правильних — залишено перший'), q.k.c = q.k.c.slice(0, 1);
      } else if (t === 'tf') {
        const a = ans.toLowerCase();
        if (['так', 'правда', 'true', '1', 'yes', 'вірно', '+'].includes(a)) q.k.v = true;
        else if (['ні', 'хибність', 'false', '0', 'no', 'невірно', '-'].includes(a)) q.k.v = false;
        else P.push('для «так/ні» правильна відповідь має бути «так» або «ні»');
      } else {
        q.k.a = ans.split('|').map(x => x.trim()).filter(Boolean);
        if (!q.k.a.length) P.push('немає правильної відповіді');
      }
      problems(q).forEach(x => { if (!P.includes(x)) P.push(x) });
      q._row = r + 1; q._err = P;
      out.push(q);
    }
    return { qs: out, errs };
  }
  function toCSV(t) {
    const L = [CSV_HEAD.map(csvCell).join(';')]; let skip = 0;
    (t.order || []).map(id => t.qs[id]).filter(Boolean).forEach(q => {
      if (!TYPE_OUT[q.t]) { skip++; return }
      let ans = '', opts = [];
      if (q.t === 'one' || q.t === 'multi') { opts = (q.opts || []).map(o => o.t || ''); ans = (q.opts || []).map((o, i) => (q.k.c || []).includes(o.id) ? String(i + 1) : '').filter(Boolean).join(',') }
      else if (q.t === 'tf') ans = q.k.v ? 'так' : 'ні';
      else ans = [].concat(q.k.a || []).filter(Boolean).join('|');
      L.push([TYPE_OUT[q.t], q.pts == null ? 1 : q.pts, q.text || '', ans, q.expl || ''].concat(opts).map(csvCell).join(';'));
    });
    return { text: '\uFEFF' + L.join('\r\n'), skip };
  }
  const fname = s => (s || 'test').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '_') || 'test';
  function download(name, text, type) { const a = el('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name }); document.body.append(a); a.click(); a.remove() }
  async function exportCSV(id) {
    const t = (await tdef(id).once('value')).val(); if (!t) return;
    const { text, skip } = toCSV(t);
    download(fname(t.title) + '.csv', text, 'text/csv;charset=utf-8');
    if (skip) toast('У CSV потрапляють лише типи 1–4. Пропущено питань інших типів: ' + skip + '. Повний тест — у JSON.', '', 7000);
  }
  function template() {
    const rows = [CSV_HEAD, ['один', 1, 'Яка функція виводить текст на екран?', '2', '', 'input()', 'print()', 'len()'], ['кілька', 2, 'Які типи даних змінювані?', '1,3', 'list і dict можна змінювати', 'list', 'tuple', 'dict', 'str'], ['так/ні', 1, 'Індексація списків у Python починається з 0.', 'так'], ['коротка', 1, 'Яка функція повертає довжину списку?', 'len|len()']];
    download('shablon_testu.csv', '\uFEFF' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
  }

  /* JSON (тест, банк або просто масив питань) → питання редактора */
  function fromJSON(j) {
    const isBank = j && j.format === 'online-tests-bank';
    const src = isBank ? (j.items || []).map(x => Object.assign({}, x.q, { _tags: x.tags })) : Array.isArray(j) ? j : (j && j.questions);
    if (!Array.isArray(src)) throw new Error('У файлі немає списку questions');
    const out = [], errs = [];
    src.forEach((q, i) => {
      if (!q || !QTYPES[q.t]) { errs.push('№' + (i + 1) + ': невідомий тип «' + (q && q.t) + '»'); return }
      const b = blankQ(q.t), x = Object.assign(b, JSON.parse(JSON.stringify(q)), { id: newId('q') }); x.k = Object.assign({}, b.k, q.k || {});
      x._row = i + 1; x._err = problems(x);
      out.push(x);
    });
    return { qs: out, errs, isBank };
  }

  /* ---------- попередній перегляд перед імпортом ---------- */
  async function preview(res, meta) {
    const ok = res.qs.filter(q => !q._err.length).length;
    const title = el('input', { type: 'text', value: meta.title || '' });
    const dest = el('select', { style: { width: 'auto' } }, el('option', { value: 'test' }, 'Новий тест'), el('option', { value: 'bank' }, 'Банк питань'));
    if (res.isBank) dest.value = 'bank';
    const titleRow = el('label', {}, 'Назва тесту', title);
    dest.onchange = () => { titleRow.style.display = dest.value === 'test' ? '' : 'none' }; dest.onchange();
    const tb = el('tbody');
    res.qs.forEach((q, i) => {
      let key = ''; try { const s = splitQ(q); key = q.t === 'pool' ? '' : QV.keyText(s.pub, s.key, 'imp') } catch (e) { }
      tb.append(el('tr', { class: q._err.length ? 'iobad' : '' },
        el('td', { class: 'mono' }, String(i + 1)), el('td', { title: QTYPES[q.t].n }, QTYPES[q.t].i),
        el('td', { style: { textAlign: 'left', whiteSpace: 'normal' } }, el('div', {}, qPlain(q).slice(0, 160) || el('i', { class: 'mu' }, '(без тексту)')),
          (q.opts || []).length ? el('div', { class: 'mu small' }, q.opts.map((o, k) => (k + 1) + ') ' + (o.t || '🖼')).join('  ')) : ''),
        el('td', { style: { textAlign: 'left', whiteSpace: 'normal' } }, String(key).slice(0, 120)),
        el('td', { class: 'mono' }, String(q.pts == null ? 1 : q.pts)),
        el('td', { style: { textAlign: 'left', whiteSpace: 'normal', color: 'var(--bad)' } }, q._err.join('; '))));
    });
    const body = el('div', {},
      el('div', { class: res.errs.length || ok < res.qs.length ? 'banner warn' : 'banner ok' },
        el('b', {}, 'Розпізнано питань: ' + res.qs.length + ' · без зауважень: ' + ok + (res.errs.length ? ' · пропущено рядків: ' + res.errs.length : '')),
        res.errs.length ? el('ul', { class: 'warnlist' }, res.errs.slice(0, 15).map(e => el('li', {}, e))) : '',
        ok < res.qs.length ? el('div', { class: 'small' }, 'Питання із зауваженнями теж буде додано — виправте їх у редакторі (вони позначені червоним).') : ''),
      el('div', { class: 'grid2' }, el('label', {}, 'Куди імпортувати', dest), titleRow),
      res.qs.length ? el('div', { class: 'tablewrap', style: { maxHeight: '50vh' } }, el('table', { class: 'mt iotbl' }, el('thead', {}, el('tr', {}, ['№', '', 'Питання', 'Правильна відповідь', 'Бали', 'Зауваження'].map(t => el('th', {}, t)))), tb)) : '');
    return new Promise(r => {
      let done = false;
      const go = el('button', { disabled: !res.qs.length }, '⬆ Імпортувати ' + res.qs.length);
      const m = modal('Імпорт: перегляд', body, { cls: 'wide', onClose: () => { if (!done) r(null) }, foot: [el('button', { class: 'g', onclick: () => m.close() }, 'Скасувати'), go] });
      go.onclick = () => { done = true; r({ dest: dest.value, title: title.value.trim() || meta.title || 'Імпортований тест' }); m.close() };
    });
  }
  async function importFile() {
    const inp = el('input', { type: 'file', accept: '.json,.csv,.txt,application/json,text/csv', style: 'display:none' });
    inp.onchange = async () => {
      const f = inp.files[0]; inp.remove(); if (!f) return;
      let res, meta = { title: f.name.replace(/\.(json|csv|txt)$/i, '') }, j = null;
      try {
        const text = await f.text();
        if (/\.csv$/i.test(f.name) || (!/^\s*[\[{]/.test(text) && /[;,]/.test(text))) res = fromCSV(text);
        else { j = JSON.parse(text); res = fromJSON(j); if (j.title) meta.title = j.title }
      } catch (e) { toast('Не вдалося прочитати файл: ' + e.message, 'err', 8000); return }
      const c = await preview(res, meta); if (!c) return;
      const clean = q => { const x = Object.assign({}, q); delete x._row; delete x._err; delete x._tags; return x };
      if (c.dest === 'bank') {
        await BANK.load();
        const t = res.isBank ? {} : await BANK.tagsModal('Теги для ' + res.qs.length + ' питань', { topic: (j && j.topic) || '' }, 'Імпортувати в банк');
        if (!t) return;
        for (const q of res.qs) await BANK.save(clean(q), q._tags || t, meta.title);
        toast('Додано в банк: ' + res.qs.length, 'ok'); location.hash = '#bank'; return;
      }
      const qs = {}, order = []; res.qs.forEach(q => { const x = clean(q); qs[x.id] = x; order.push(x.id) });
      const id = newId('t');
      await tdef(id).set({ title: c.title, topic: (j && j.topic) || '', folder: (j && j.folder) || '', created: SV(), upd: SV(), set: Object.assign({}, DEF_SET, (j && j.set) || {}), qs, order });
      location.hash = '#edit/' + id;
    };
    document.body.append(inp); inp.click();
  }
  return { parseCSV, fromCSV, toCSV, fromJSON, exportCSV, template, importFile };
})();
