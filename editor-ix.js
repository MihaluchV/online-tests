/* Онлайн-тести · редактори інтерактивних типів (етап 3).
   EX.blank — порожнє питання, EX.split — публічна частина й ключ, EX.problems — що виправити, typeEditor.* — форми. */
const EX = (() => {
  const nid = p => newId(p);

  /* ---------- виділення фрагментів: розбір тексту ----------
     [[правильний]] — потрібно виділити, {{інший}} — можна клацнути, але не треба.
     Режим «усі слова» (w): кожне слово клікабельне; режим «лише позначені» (f): клікабельні тільки [[ ]] і {{ }} */
  const WORD = /[\p{L}\p{N}_]+(?:['’ʼ\-][\p{L}\p{N}_]+)*/gu;
  function parseSel(src, mode) {
    src = String(src || ''); const toks = []; let last = 0, n = 0;
    const plain = (a, b) => {
      if (b <= a) return;
      const s = src.slice(a, b);
      if (mode !== 'w') { toks.push({ s, a, b }); return }
      let p = 0; s.replace(WORD, (m, pos) => { if (pos > p) toks.push({ s: s.slice(p, pos), a: a + p, b: a + pos }); toks.push({ id: 'w' + (++n), t: m, a: a + pos, b: a + pos + m.length, k: 0 }); p = pos + m.length; return m });
      if (p < s.length) toks.push({ s: s.slice(p), a: a + p, b: b });
    };
    src.replace(/\[\[([\s\S]+?)\]\]|\{\{([\s\S]+?)\}\}/g, (m, c, d, pos) => {
      plain(last, pos);
      toks.push({ id: 'w' + (++n), t: c != null ? c : d, a: pos, b: pos + m.length, k: c != null ? 1 : 0, br: 1 });
      last = pos + m.length; return m;
    });
    plain(last, src.length);
    return toks;
  }

  const blank = {
    cls(q) { q.groups = [{ id: nid('g'), t: '' }, { id: nid('g'), t: '' }]; q.cards = [0, 1, 2, 3].map(() => ({ id: nid('c'), t: '', g: '' })); q.none = false },
    tbl(q) { q.rows = 3; q.cols = 3; q.hr = true; q.hc = false; q.cells = {}; q.k = { cs: false } },
    sel(q) { q.src = ''; q.mode = 'w'; q.code = false; q.k = { pen: 1 } },
    sld(q) { q.min = 0; q.max = 100; q.step = 1; q.unit = ''; q.range = false; q.k = { v: 50, tol: 0, tol2: 0, f2: 0.5 } },
    area(q) { q.pic = ''; q.mode = 'show'; q.regs = []; q.k = { pen: 1 } },
    lbl(q) { q.pic = ''; q.zones = []; q.extra = [] },
    calc(q) { q.text = 'Швидкість автомобіля {v} км/год. Яку відстань (км) він проїде за {t} год?'; q.vars = [{ n: 'v', min: 40, max: 90, step: 5 }, { n: 't', min: 1, max: 4, step: 0.5 }]; q.unit = 'км'; q.k = { f: 'v*t', dp: 1, tol: 0, tp: 0, tol2: 0, f2: 0.5 } },
    pool(q) { q.text = ''; q.n = 3; q.f = { cls: '', topic: '', diff: '', type: '' } },
    poll(q) { q.pts = 0; q.pk = 'scale'; q.sc = 'emo'; q.yl = 'yn'; q.text = 'Наскільки зрозумілою була сьогоднішня тема?'; q.lo = 'нічого не зрозумів(-ла)'; q.hi = 'усе зрозуміло'; q.opts = [0, 1, 2].map(() => ({ id: nid('o'), t: '' })) }
  };
  /* перевірка формули на багатьох наборах чисел: повертає {n, errs:[{msg, vals}], ex:{vals, r}} */
  function checkCalc(q) {
    const V = (q.vars || []).filter(v => v && v.n), out = { n: 0, errs: [], ex: null };
    const levels = V.map(v => { const mn = +v.min, mx = +v.max, st = +v.step > 0 ? +v.step : 1, c = Math.floor((mx - mn) / st + 1e-9) + 1; return { v, mn, st, c: Math.max(1, c) } });
    const total = levels.reduce((p, l) => p * l.c, 1);
    const at = idx => { const o = {}; levels.forEach((l, i) => { o[l.v.n] = +(l.mn + idx[i] * l.st).toFixed(10) }); return o };
    const sets = [];
    if (total <= 3000) { const idx = levels.map(() => 0); for (let k = 0; k < total; k++) { sets.push(at(idx)); for (let i = 0; i < idx.length; i++) { if (++idx[i] < levels[i].c) break; idx[i] = 0 } } }
    else { const r = GR.rng('chk' + q.id); sets.push(at(levels.map(() => 0)), at(levels.map(l => l.c - 1))); for (let k = 0; k < 1500; k++) sets.push(at(levels.map(l => Math.floor(r() * l.c)))) }
    sets.forEach(vals => {
      out.n++;
      try { const r = GR.calcAnswer(q.k, vals); if (!out.ex) out.ex = { vals, r } }
      catch (e) { if (out.errs.length < 50) out.errs.push({ msg: e.message, vals }) }
    });
    out.total = total;
    return out;
  }

  function split(q, pub, k) {
    switch (q.t) {
      case 'poll': {
        pub.pts = 0; pub.pk = q.pk || 'one';
        if (pub.pk === 'one' || pub.pk === 'multi') pub.opts = (q.opts || []).filter(o => (o.t || '').trim() || o.img).map(o => { const x = { id: o.id }; if (o.t) x.t = o.t.trim(); if (o.img) x.img = o.img; return x });
        if (pub.pk === 'yn') pub.yl = q.yl || 'yn';
        if (pub.pk === 'scale') { pub.sc = q.sc || 'n5'; if (q.lo) pub.lo = q.lo; if (q.hi) pub.hi = q.hi }
        delete k.ex; break;
      }
      case 'cls': {
        const G = (q.groups || []).filter(g => (g.t || '').trim());
        const cards = (q.cards || []).filter(c => (c.t || '').trim() || c.img);
        pub.groups = G.map(g => ({ id: g.id, t: g.t.trim() }));
        pub.cards = shuffled(cards.map(c => { const x = { id: c.id }; if (c.t) x.t = c.t.trim(); if (c.img) x.img = c.img; return x }), Math.random() * 1e9 | 0);
        pub.none = !!q.none;
        k.g = {}; cards.forEach(c => { k.g[c.id] = c.g || '' });
        break;
      }
      case 'tbl': {
        pub.rows = q.rows; pub.cols = q.cols; pub.hr = !!q.hr; pub.hc = !!q.hc; pub.cells = {}; k.c = {}; k.cs = !!(q.k && q.k.cs);
        for (const id in q.cells || {}) {
          const m = /^r(\d+)c(\d+)$/.exec(id); if (!m || +m[1] >= q.rows || +m[2] >= q.cols) continue;
          const c = q.cells[id], t = String(c.t || '');
          if (c.k === 'in') { const acc = t.split('|').map(x => x.trim()).filter(Boolean); if (!acc.length) continue; pub.cells[id] = { in: 1, w: Math.max(...acc.map(a => a.length), 3) }; if (acc.every(a => !isNaN(GR.num(a)))) pub.cells[id].num = 1; k.c[id] = { a: acc } }
          else if (c.k === 'sel') { const o = t.split('|').map(x => x.trim()).filter(Boolean), st = o.findIndex(x => x.startsWith('*')); if (st < 0 || o.length < 2) continue; const opts = o.map(x => x.replace(/^\*/, '').trim()); pub.cells[id] = { sel: opts }; k.c[id] = { v: opts[st] } }
          else if (c.k === 'chk') { pub.cells[id] = { chk: 1 }; k.c[id] = { b: !!c.b } }
          else if (t.trim()) pub.cells[id] = { s: t };
        }
        break;
      }
      case 'sel': {
        const toks = parseSel(q.src, q.mode);
        pub.parts = []; toks.forEach(t => { if (t.id) pub.parts.push({ id: t.id, t: t.t }); else if (pub.parts.length && pub.parts[pub.parts.length - 1].s != null) pub.parts[pub.parts.length - 1].s += t.s; else pub.parts.push({ s: t.s }) });
        pub.code = !!q.code; k.c = toks.filter(t => t.k).map(t => t.id); k.pen = q.k && q.k.pen != null ? +q.k.pen : 1;
        break;
      }
      case 'sld': {
        pub.min = +q.min; pub.max = +q.max; pub.step = +q.step || 1; if (q.unit) pub.unit = q.unit; pub.range = !!q.range;
        k.v = q.range ? [].concat(q.k.v).slice(0, 2).map(Number) : +[].concat(q.k.v)[0];
        k.tol = Math.abs(+q.k.tol || 0); k.tol2 = Math.abs(+q.k.tol2 || 0); k.f2 = q.k.f2 == null ? 0.5 : +q.k.f2;
        break;
      }
      case 'area': {
        pub.pic = q.pic; pub.mode = q.mode === 'pin' ? 'pin' : 'show';
        const geo = r => { const x = { id: r.id, sh: r.sh }; ['x', 'y', 'w', 'h', 'rx', 'ry'].forEach(f => { if (r[f] != null) x[f] = Math.round(r[f] * 100) / 100 }); if (r.pts) x.pts = r.pts.map(p => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]); if (r.n) x.n = r.n; return x };
        const R = q.regs || [], ok = R.filter(r => r.ok);
        k.pen = q.k && q.k.pen != null ? +q.k.pen : 1;
        if (pub.mode === 'pin') { pub.max = Math.max(ok.length, +q.max || 0) || 1; k.r = ok.map(geo) }
        else { pub.regs = R.map(geo); if (ok.length === 1) pub.one = true; k.c = ok.map(r => r.id) }
        break;
      }
      case 'calc': {
        pub.vars = (q.vars || []).filter(v => v && v.n).map(v => ({ n: v.n, min: +v.min, max: +v.max, step: +v.step > 0 ? +v.step : 1 }));
        if (q.unit) pub.unit = q.unit; if (q.k.dp !== '' && q.k.dp != null) pub.dp = +q.k.dp;
        k.f = q.k.f; if (q.k.dp !== '' && q.k.dp != null) k.dp = +q.k.dp;
        ['tol', 'tp', 'tol2', 'f2'].forEach(x => { if (q.k[x] != null && q.k[x] !== '') k[x] = +q.k[x] });
        break;
      }
      case 'lbl': {
        pub.pic = q.pic; pub.zones = []; k.z = {};
        const labels = [];
        (q.zones || []).filter(z => (z.l || '').trim()).forEach(z => {
          const lid = 'l' + uid8(); labels.push({ id: lid, t: z.l.trim() }); k.z[z.id] = lid;
          pub.zones.push({ id: z.id, x: r2(z.x), y: r2(z.y), w: r2(z.w), h: r2(z.h) });
        });
        (q.extra || []).filter(x => (x.t || '').trim()).forEach(x => labels.push({ id: 'l' + uid8(), t: x.t.trim() }));
        pub.labels = shuffled(labels, Math.random() * 1e9 | 0);
        break;
      }
    }
  }
  const r2 = x => Math.round(x * 100) / 100;

  function problems(q, P) {
    switch (q.t) {
      case 'poll': if ((q.pk === 'one' || q.pk === 'multi') && (q.opts || []).filter(o => (o.t || '').trim() || o.img).length < 2) P.push('потрібно щонайменше 2 варіанти'); break;
      case 'cls': {
        const G = (q.groups || []).filter(g => (g.t || '').trim()), cards = (q.cards || []).filter(c => (c.t || '').trim() || c.img);
        if (G.length < 2) P.push('потрібно щонайменше 2 групи з назвами');
        if (cards.length < 2) P.push('потрібно щонайменше 2 картки');
        if (cards.some(c => !c.g || (c.g !== '_' && !G.some(g => g.id === c.g)))) P.push('не для всіх карток вказано групу');
        if (cards.some(c => c.g === '_') && !q.none) P.push('є картки «не належить», але кошик «Не належить» вимкнено');
        break;
      }
      case 'tbl': {
        const c = Object.keys(q.cells || {}).filter(id => { const m = /^r(\d+)c(\d+)$/.exec(id); return m && +m[1] < q.rows && +m[2] < q.cols }).map(id => q.cells[id]);
        if (!c.some(x => ['in', 'sel', 'chk'].includes(x.k))) P.push('немає жодної комірки для заповнення');
        if (c.some(x => x.k === 'in' && !String(x.t || '').split('|').some(a => a.trim()))) P.push('у полі таблиці немає правильної відповіді');
        if (c.some(x => x.k === 'sel' && !/(^|\|)\s*\*/.test(x.t || ''))) P.push('у списку таблиці не позначено правильний варіант (*)');
        if (c.some(x => x.k === 'sel' && String(x.t || '').split('|').filter(a => a.trim()).length < 2)) P.push('у списку таблиці менше 2 варіантів');
        break;
      }
      case 'sel': {
        const t = parseSel(q.src, q.mode), ids = t.filter(x => x.id);
        if (!String(q.src || '').trim()) P.push('немає тексту для виділення');
        else if (!t.some(x => x.k)) P.push('не позначено жодного правильного фрагмента [[…]]');
        else if (ids.length < 2) P.push('потрібно щонайменше 2 фрагменти, які можна виділити');
        break;
      }
      case 'sld': {
        const mn = +q.min, mx = +q.max, st = +q.step, V = [].concat(q.k.v).map(Number);
        if (!(mx > mn)) P.push('максимум має бути більшим за мінімум');
        if (!(st > 0)) P.push('крок має бути більшим за 0');
        else if ((mx - mn) / st > 5000) P.push('завеликий діапазон для такого кроку (понад 5000 поділок)');
        if (V.some(isNaN) || (q.range && V.length < 2)) P.push('не задано правильне значення');
        else if (V.some(v => v < mn || v > mx)) P.push('правильне значення поза шкалою');
        if (+q.k.tol2 && +q.k.tol2 <= +q.k.tol) P.push('розширений допуск має бути більшим за звичайний');
        break;
      }
      case 'area': {
        if (!q.pic) P.push('немає зображення');
        const ok = (q.regs || []).filter(r => r.ok);
        if (!(q.regs || []).length) P.push('не намальовано жодної області');
        else if (!ok.length) P.push('не позначено правильну область (✓)');
        if (q.mode !== 'pin' && (q.regs || []).length < 2) P.push('у режимі «показати області» потрібно щонайменше 2 області');
        break;
      }
      case 'calc': {
        const V = (q.vars || []).filter(v => v && v.n), names = V.map(v => v.n);
        if (V.some(v => !/^[A-Za-z_\u0400-\u04FF][A-Za-z0-9_\u0400-\u04FF]*$/.test(v.n))) P.push('назва змінної: лише літери, цифри й _ (починається з літери)');
        if (new Set(names).size !== names.length) P.push('дві змінні з однаковою назвою');
        if (V.some(v => !(+v.max >= +v.min))) P.push('у змінної «до» менше за «від»');
        if (V.some(v => !(+v.step > 0))) P.push('крок змінної має бути більшим за 0');
        const used = (String(q.text || '').match(/\{([^}]+)\}/g) || []).map(x => x.slice(1, -1));
        used.filter(n => !names.includes(n)).forEach(n => P.push('у тексті є {' + n + '}, але такої змінної немає'));
        if (!String(q.k.f || '').trim()) { P.push('немає формули'); break }
        let vs; try { vs = GR.exprVars(q.k.f) } catch (e) { P.push('формула: ' + e.message); break }
        vs.filter(n => !names.includes(n)).forEach(n => P.push('у формулі є «' + n + '», але такої змінної немає'));
        if (vs.some(n => !names.includes(n))) break;
        const c = checkCalc(q);
        if (c.errs.length) P.push('за деяких чисел формула дає помилку: ' + c.errs[0].msg + ' (напр. ' + Object.keys(c.errs[0].vals).map(n => n + ' = ' + fmtNum(c.errs[0].vals[n])).join(', ') + ')');
        break;
      }
      case 'pool': {
        if (!(+q.n >= 1)) P.push('вкажіть, скільки питань брати');
        if (typeof BANK !== 'undefined' && BANK.ready) { const m = BANK.match(q.f).length; if (m < +q.n) P.push('у банку лише ' + m + ' підхожих питань, а треба ' + q.n) }
        break;
      }
      case 'lbl': {
        if (!q.pic) P.push('немає зображення');
        const z = (q.zones || []);
        if (z.filter(x => (x.l || '').trim()).length < 2) P.push('потрібно щонайменше 2 зони з мітками');
        if (z.some(x => !(x.l || '').trim())) P.push('є зона без мітки');
        break;
      }
    }
    return P;
  }
  return { blank, split, problems, parseSel, checkCalc };
})();

/* ======================= редактори ======================= */
Object.assign(typeEditor, {
  cls(q, b, chg, tid) {
    let sels = [];
    const draw = () => {
      b.textContent = ''; sels = [];
      b.append(el('legend', {}, 'Групи (2–6)'));
      q.groups.forEach((g, i) => {
        const t = el('input', { type: 'text', value: g.t, placeholder: 'Назва групи ' + (i + 1), oninput: () => { g.t = t.value; chg(); syncSel() } });
        b.append(el('div', { class: 'opted' }, el('span', { class: 'mono mu' }, String.fromCharCode(65 + i)), t,
          el('button', { class: 'ib', title: 'Видалити групу', disabled: q.groups.length <= 2, onclick: () => { q.groups.splice(i, 1); q.cards.forEach(c => { if (c.g === g.id) c.g = '' }); chg(); draw() } }, '✕')));
      });
      b.append(el('button', { class: 'g small', disabled: q.groups.length >= 6, onclick: () => { q.groups.push({ id: newId('g'), t: '' }); chg(); draw() } }, '＋ Група'));
      const none = el('input', { type: 'checkbox', checked: !!q.none }); none.onchange = () => { q.none = none.checked; if (!q.none) q.cards.forEach(c => { if (c.g === '_') c.g = '' }); chg(); draw() };
      b.append(el('label', { class: 'chk', style: { marginTop: '8px' } }, none, 'Додати кошик «Не належить жодній групі» (для зайвих карток)'));
      b.append(el('div', { class: 'mu small', style: { marginTop: '14px', fontWeight: 700 } }, 'Картки й правильна група для кожної'));
      q.cards.forEach((c, i) => {
        const t = el('input', { type: 'text', value: c.t || '', placeholder: 'Картка ' + (i + 1), oninput: () => { c.t = t.value; chg() } });
        const s = el('select', { style: { width: 'auto', maxWidth: '200px' }, 'aria-label': 'Група картки' });
        s.onchange = () => { c.g = s.value; chg() };
        sels.push([s, c]);
        const pic = el('button', { type: 'button', class: 'g small', title: 'Зображення картки' }, c.img ? el('img', { src: IMG.src(c.img), class: 'thumb', alt: '' }) : '🖼');
        pic.onclick = async () => {
          if (c.img) { if (await ask('Прибрати зображення картки?', '', 'Прибрати')) { delete c.img; chg(true); draw() } return }
          const f = await IMG.pick(); if (!f) return; pic.disabled = true; pic.textContent = '…';
          try { c.img = await IMG.upload(f, tid); chg(true) } catch (e) { toast(e.message, 'err', 7000) } draw();
        };
        b.append(el('div', { class: 'opted' }, t, pic, s, el('button', { class: 'ib', title: 'Видалити картку', disabled: q.cards.length <= 2, onclick: () => { q.cards.splice(i, 1); chg(); draw() } }, '✕')));
      });
      b.append(el('div', { class: 'row' },
        el('button', { class: 'g small', disabled: q.cards.length >= 30, onclick: () => { q.cards.push({ id: newId('c'), t: '', g: '' }); chg(); draw() } }, '＋ Картка'),
        el('button', { class: 'g small', title: 'Вставити багато карток: кожна з нового рядка', onclick: bulk }, '📋 Кілька одразу')));
      syncSel();
    };
    const syncSel = () => sels.forEach(([s, c]) => {
      s.textContent = '';
      s.append(el('option', { value: '' }, '— група —'), ...q.groups.map((g, i) => el('option', { value: g.id }, String.fromCharCode(65 + i) + ': ' + (g.t || '…'))), q.none ? el('option', { value: '_' }, '∅ Не належить') : '');
      s.value = c.g || '';
    });
    const bulk = async () => {
      const ta = el('textarea', { rows: 8, placeholder: 'int\nfloat\nstr\n\nМожна вказати групу через «→»: list → Змінювані' });
      if (!(await ask('Кілька карток одразу', el('div', {}, el('p', { class: 'mu small' }, 'Кожна картка з нового рядка. Щоб одразу задати групу, напишіть після картки «→ назва групи».'), ta), 'Додати'))) return;
      ta.value.split('\n').map(x => x.trim()).filter(Boolean).forEach(line => {
        const [t, g] = line.split(/\s*(?:→|->)\s*/);
        const grp = g ? q.groups.find(x => (x.t || '').trim().toLowerCase() === g.trim().toLowerCase()) : null;
        const empty = q.cards.find(c => !(c.t || '').trim() && !c.img);
        if (empty) { empty.t = t; if (grp) empty.g = grp.id } else q.cards.push({ id: newId('c'), t, g: grp ? grp.id : '' });
      });
      chg(true); draw();
    };
    draw();
  },

  tbl(q, b, chg) {
    const K = { s: 'Т', in: '▭', sel: '▾', chk: '☑' }, KN = { s: 'Текст (бачить учень)', in: 'Поле для введення', sel: 'Випадний список', chk: 'Квадратик-прапорець' };
    const PH = { s: 'текст або порожньо', in: 'відповідь | ще варіант', sel: '*правильний | хибний' };
    const draw = () => {
      b.textContent = '';
      const rs = el('select', { style: { width: 'auto' } }, [1, 2, 3, 4, 5, 6, 7, 8].map(n => el('option', { value: n }, n))); rs.value = q.rows; rs.onchange = () => { q.rows = +rs.value; chg(); draw() };
      const cs = el('select', { style: { width: 'auto' } }, [1, 2, 3, 4, 5, 6, 7, 8].map(n => el('option', { value: n }, n))); cs.value = q.cols; cs.onchange = () => { q.cols = +cs.value; chg(); draw() };
      const hr = el('input', { type: 'checkbox', checked: !!q.hr }); hr.onchange = () => { q.hr = hr.checked; chg() };
      const hc = el('input', { type: 'checkbox', checked: !!q.hc }); hc.onchange = () => { q.hc = hc.checked; chg() };
      const cas = el('input', { type: 'checkbox', checked: !!(q.k && q.k.cs) }); cas.onchange = () => { q.k.cs = cas.checked; chg() };
      b.append(el('legend', {}, 'Таблиця'),
        el('div', { class: 'row' }, el('span', {}, 'Рядків'), rs, el('span', {}, 'Стовпців'), cs),
        el('label', { class: 'chk' }, hr, 'Перший рядок — заголовки'), el('label', { class: 'chk' }, hc, 'Перший стовпець — заголовки'),
        el('div', { class: 'mu small', style: { margin: '8px 0' } }, 'Для кожної комірки оберіть вид: ', Object.keys(K).map(k => el('span', { style: { marginRight: '10px', whiteSpace: 'nowrap' } }, el('b', {}, K[k]), ' ', KN[k].toLowerCase())), el('br'), 'Поле: кілька допустимих відповідей через «|». Список: правильний варіант позначте «*».'));
      const t = el('table', { class: 'tbled' });
      for (let r = 0; r < q.rows; r++) {
        const tr = el('tr');
        for (let c = 0; c < q.cols; c++) {
          const id = 'r' + r + 'c' + c, cell = q.cells[id] || { k: 's', t: '' };
          const td = el('td', { class: 'k-' + cell.k });
          const ct = el('div', { class: 'ct' }, Object.keys(K).map(k => el('button', { type: 'button', class: 'g' + (cell.k === k ? ' on' : ''), title: KN[k], 'aria-label': KN[k] + ', рядок ' + (r + 1) + ', стовпець ' + (c + 1), onclick: () => { cell.k = k; q.cells[id] = cell; chg(); draw() } }, K[k])));
          td.append(ct);
          if (cell.k === 'chk') {
            const bt = el('button', { type: 'button', class: cell.b ? 'ok small' : 'g small', onclick: () => { cell.b = !cell.b; q.cells[id] = cell; chg(); draw() } }, cell.b ? '✓ позначити' : '✗ не позначати');
            td.append(bt);
          } else {
            const inp = el('input', { type: 'text', value: cell.t || '', placeholder: PH[cell.k], 'aria-label': 'Комірка рядок ' + (r + 1) + ', стовпець ' + (c + 1), oninput: () => { cell.t = inp.value; q.cells[id] = cell; chg() } });
            td.append(inp);
          }
          tr.append(td);
        }
        t.append(tr);
      }
      b.append(el('div', { class: 'itblw' }, t));
      const pv = el('div', { style: { marginTop: '12px' } });
      const prev = el('button', { class: 'g small', style: { marginTop: '10px' }, onclick: () => { pv.textContent = ''; const s = splitQ(q); pv.append(el('div', { class: 'mu small' }, 'Так побачить учень:'), QV.render(s.pub, { seed: 'p', shuffle: false }).el) } }, '👁 Як побачить учень');
      b.append(prev, pv);
    };
    draw();
  },

  sel(q, b, chg) {
    const ta = el('textarea', { rows: 6, placeholder: 'Наприклад:\nx = int(input())\nprint(x * 2)\n\nКлацніть слово в попередньому перегляді нижче, щоб позначити його правильним.' });
    ta.value = q.src || '';
    const mode = el('select', { style: { width: 'auto' } }, el('option', { value: 'w' }, 'Клацати можна будь-яке слово'), el('option', { value: 'f' }, 'Клацати можна лише позначені фрагменти'));
    mode.value = q.mode || 'w';
    const code = el('input', { type: 'checkbox', checked: !!q.code });
    const pen = el('select', { style: { width: 'auto' } }, el('option', { value: '1' }, 'повний (1)'), el('option', { value: '0.5' }, 'половинний (0,5)'), el('option', { value: '0' }, 'без штрафу (0)'));
    pen.value = String(q.k.pen == null ? 1 : q.k.pen); pen.onchange = () => { q.k.pen = +pen.value; chg() };
    const prev = el('div', { class: 'panel', style: { marginTop: '10px', boxShadow: 'none' } });
    const help = el('div', { class: 'mu small' });
    const upd = () => {
      const toks = EX.parseSel(q.src, q.mode); prev.textContent = '';
      help.textContent = q.mode === 'w' ? 'Клацніть у перегляді слово, щоб зробити його правильним (зелене), ще раз — зняти. Кілька слів разом: [[два слова]] у тексті.' : 'У тексті: [[правильний фрагмент]] і {{зайвий фрагмент}}. У перегляді клацанням можна перемикати правильний ↔ зайвий.';
      const box = el(q.code ? 'pre' : 'div', { class: 'seltext' + (q.code ? ' code' : '') });
      toks.forEach(t => {
        if (!t.id) { box.append(t.s); return }
        const bt = el('button', { type: 'button', class: 'tok' + (t.k ? ' is-key on' : ''), title: t.k ? 'Правильний — клацніть, щоб зняти' : 'Клацніть, щоб зробити правильним' }, t.t);
        bt.onclick = () => {
          const s = q.src, inner = t.t;
          let rep;
          if (t.k) rep = q.mode === 'w' ? inner : '{{' + inner + '}}';
          else rep = '[[' + inner + ']]';
          q.src = s.slice(0, t.a) + rep + s.slice(t.b); ta.value = q.src; chg(); upd();
        };
        box.append(bt);
      });
      const n = toks.filter(t => t.k).length;
      prev.append(el('div', { class: 'mu small', style: { marginBottom: '6px' } }, 'Перегляд: правильних ' + n + ' з ' + toks.filter(t => t.id).length + ' клікабельних'), box);
    };
    ta.oninput = () => { q.src = ta.value; chg(); upd() };
    mode.onchange = () => { q.mode = mode.value; chg(); upd() };
    code.onchange = () => { q.code = code.checked; chg(); upd() };
    b.append(el('legend', {}, 'Текст для виділення'), ta, el('div', { class: 'row', style: { margin: '8px 0' } }, mode), help,
      el('label', { class: 'chk' }, code, 'Це код (моноширинний шрифт, зберігаються відступи)'),
      el('div', { class: 'row' }, el('span', {}, 'Штраф за зайве виділення:'), pen), prev);
    upd();
  },

  sld(q, b, chg) {
    const num = (k, lbl, w) => { const x = el('input', { type: 'text', inputmode: 'decimal', value: String(q[k]).replace('.', ','), style: { width: w || '110px' } }); x.oninput = () => { const v = GR.num(x.value); if (!isNaN(v)) { q[k] = v; chg(); pv() } }; return el('label', {}, lbl, x) };
    const unit = el('input', { type: 'text', value: q.unit || '', placeholder: 'напр. °C, %, КБ', style: { width: '140px' }, oninput: () => { q.unit = unit.value; chg(); pv() } });
    const rng = el('select', { style: { width: 'auto' } }, el('option', { value: '0' }, 'одне значення'), el('option', { value: '1' }, 'діапазон (від … до)'));
    rng.value = q.range ? '1' : '0';
    rng.onchange = () => { q.range = rng.value === '1'; const v = [].concat(q.k.v).map(Number); q.k.v = q.range ? [v[0], v[1] != null && !isNaN(v[1]) ? v[1] : Math.min(+q.max, v[0] + (+q.step || 1) * 10)] : v[0]; chg(); kv(); pv() };
    const kn = (k, lbl, hint) => { const x = el('input', { type: 'text', inputmode: 'decimal', value: String(q.k[k] == null ? '' : q.k[k]).replace('.', ','), style: { width: '110px' } }); x.oninput = () => { const v = GR.num(x.value); q.k[k] = isNaN(v) ? 0 : Math.abs(v); chg() }; return el('label', { title: hint || '' }, lbl, x) };
    const f2 = el('select', { style: { width: 'auto' } }, ['0.25', '0.5', '0.75'].map(v => el('option', { value: v }, fmtNum(+v)))); f2.value = String(q.k.f2 == null ? 0.5 : q.k.f2); f2.onchange = () => { q.k.f2 = +f2.value; chg() };
    const kbox = el('div'), pbox = el('div', { class: 'panel', style: { boxShadow: 'none', marginTop: '10px' } });
    const kv = () => {
      kbox.textContent = '';
      const V = [].concat(q.k.v);
      const mk = (i, lbl) => { const x = el('input', { type: 'text', inputmode: 'decimal', value: String(V[i] == null ? '' : V[i]).replace('.', ','), style: { width: '110px' } }); x.oninput = () => { const v = GR.num(x.value); if (isNaN(v)) return; if (q.range) { q.k.v = [].concat(q.k.v); q.k.v[i] = v } else q.k.v = v; chg(); pv() }; return el('label', {}, lbl, x) };
      kbox.append(el('div', { class: 'row' }, q.range ? [mk(0, 'Правильно від'), mk(1, 'до')] : mk(0, 'Правильне значення')));
    };
    const pv = () => {
      pbox.textContent = '';
      if (!(+q.max > +q.min) || !(+q.step > 0)) return;
      const s = splitQ(q);
      pbox.append(el('div', { class: 'mu small' }, 'Перегляд (можна виставити правильне значення просто на шкалі):'),
        QV.render(s.pub, { seed: 'p', value: s.key.v, onChange: v => { q.k.v = v; chg(); kv() } }).el);
    };
    b.append(el('legend', {}, 'Шкала'),
      el('div', { class: 'row' }, num('min', 'Мінімум'), num('max', 'Максимум'), num('step', 'Крок'), el('label', {}, 'Одиниці', unit)),
      el('label', {}, 'Учень обирає', rng), kbox,
      el('div', { class: 'row' }, kn('tol', 'Допуск (±)', 'Відповідь у цих межах — повний бал'), kn('tol2', 'Розширений допуск (±)', 'Відповідь у цих межах — частина бала'), el('label', {}, 'Частка в розширеному', f2)),
      el('div', { class: 'mu small' }, 'Наприклад: правильне 50, допуск 2, розширений 5, частка 0,5 → 48–52 дає повний бал, 45–55 — половину. Для діапазону кожен край — половина бала.'),
      pbox);
    kv(); pv();
  },

  area(q, b, chg, tid) {
    const mode = el('select', { style: { width: 'auto' } }, el('option', { value: 'show' }, 'Показати області — учень обирає потрібні'), el('option', { value: 'pin' }, 'Сховати області — учень ставить позначку 📍'));
    mode.value = q.mode || 'show';
    const maxI = el('input', { type: 'number', min: '1', max: '10', value: q.max || '', placeholder: 'авто', style: { width: '90px' } });
    maxI.oninput = () => { q.max = Math.max(0, Math.round(+maxI.value || 0)) || null; if (!q.max) delete q.max; chg() };
    const maxRow = el('label', {}, 'Скільки позначок можна поставити (порожньо — стільки, скільки правильних місць)', maxI);
    const pen = el('select', { style: { width: 'auto' } }, el('option', { value: '1' }, 'повний (1)'), el('option', { value: '0.5' }, 'половинний (0,5)'), el('option', { value: '0' }, 'без штрафу (0)'));
    pen.value = String(q.k.pen == null ? 1 : q.k.pen); pen.onchange = () => { q.k.pen = +pen.value; chg() };
    const vis = () => { maxRow.style.display = q.mode === 'pin' ? '' : 'none' };
    mode.onchange = () => { q.mode = mode.value; vis(); chg(); ed.redraw() };
    const ed = picEditor(q, 'area', chg, tid);
    b.append(el('legend', {}, 'Зображення й області'), el('label', {}, 'Режим', mode), maxRow,
      el('div', { class: 'row' }, el('span', {}, 'Штраф за неправильний вибір:'), pen), ed.el);
    vis();
  },

  lbl(q, b, chg, tid) {
    const ed = picEditor(q, 'lbl', chg, tid);
    const ex = el('div');
    const drawEx = () => {
      ex.textContent = '';
      ex.append(el('div', { class: 'mu small', style: { marginTop: '12px', fontWeight: 700 } }, 'Зайві мітки (не мають зони, ускладнюють вибір):'));
      (q.extra || []).forEach((x, i) => { const t = el('input', { type: 'text', value: x.t, placeholder: 'Зайва мітка', oninput: () => { x.t = t.value; chg() } }); ex.append(el('div', { class: 'opted' }, t, el('button', { class: 'ib', onclick: () => { q.extra.splice(i, 1); chg(); drawEx() } }, '✕'))) });
      ex.append(el('button', { class: 'g small', onclick: () => { (q.extra = q.extra || []).push({ id: newId('x'), t: '' }); chg(); drawEx() } }, '＋ Зайва мітка'));
    };
    b.append(el('legend', {}, 'Зображення, зони й мітки'), ed.el, ex);
    drawEx();
  }
});

Object.assign(typeEditor, {
  calc(q, b, chg) {
    const vbox = el('div'), fbox = el('div', { class: 'panel', style: { boxShadow: 'none', marginTop: '10px' } });
    const drawVars = () => {
      vbox.textContent = '';
      q.vars.forEach((v, i) => {
        const f = (k, ph, w) => { const x = el('input', { type: 'text', value: v[k] == null ? '' : String(v[k]).replace('.', ','), placeholder: ph, style: { width: w }, 'aria-label': ph }); x.oninput = () => { if (k === 'n') v.n = x.value.trim(); else { const n = GR.num(x.value); v[k] = isNaN(n) ? x.value : n } chg(); check() }; return x };
        vbox.append(el('div', { class: 'opted' }, el('span', { class: 'mono' }, '{'), f('n', 'назва', '80px'), el('span', { class: 'mono' }, '}'), el('span', {}, 'від'), f('min', 'від', '80px'), el('span', {}, 'до'), f('max', 'до', '80px'), el('span', {}, 'крок'), f('step', 'крок', '70px'),
          el('button', { class: 'ib', title: 'Видалити змінну', disabled: q.vars.length <= 1, onclick: () => { q.vars.splice(i, 1); chg(); drawVars(); check() } }, '✕')));
      });
      vbox.append(el('button', { class: 'g small', disabled: q.vars.length >= 8, onclick: () => { const used = q.vars.map(v => v.n); const n = 'abcdxyzmnpqrst'.split('').find(c => !used.includes(c)) || 'v' + q.vars.length; q.vars.push({ n, min: 1, max: 10, step: 1 }); chg(); drawVars(); check() } }, '＋ Змінна'));
    };
    const fx = el('input', { type: 'text', value: q.k.f || '', placeholder: 'наприклад: v*t або sqrt(a^2 + b^2)', class: 'mono', oninput: () => { q.k.f = fx.value; chg(); check() } });
    const dp = el('select', { style: { width: 'auto' } }, el('option', { value: '' }, 'не округлювати'), [0, 1, 2, 3, 4].map(n => el('option', { value: n }, n ? n + ' ' + (n === 1 ? 'знак' : 'знаки') + ' після коми' : 'до цілого')));
    dp.value = q.k.dp == null ? '' : String(q.k.dp); dp.onchange = () => { q.k.dp = dp.value === '' ? '' : +dp.value; chg(); check() };
    const kn = (k, lbl, hint) => { const x = el('input', { type: 'text', inputmode: 'decimal', value: q.k[k] ? String(q.k[k]).replace('.', ',') : '', placeholder: '0', style: { width: '90px' } }); x.oninput = () => { const v = GR.num(x.value); q.k[k] = isNaN(v) ? 0 : Math.abs(v); chg() }; return el('label', { title: hint }, lbl, x) };
    const f2 = el('select', { style: { width: 'auto' } }, ['0.25', '0.5', '0.75'].map(v => el('option', { value: v }, fmtNum(+v)))); f2.value = String(q.k.f2 == null ? 0.5 : q.k.f2); f2.onchange = () => { q.k.f2 = +f2.value; chg() };
    const unit = el('input', { type: 'text', value: q.unit || '', placeholder: 'км, Кбайт, с…', style: { width: '140px' }, oninput: () => { q.unit = unit.value; chg() } });
    const check = () => {
      fbox.textContent = '';
      const P = EX.problems(q, []);
      let c = null; try { if (String(q.k.f || '').trim() && GR.exprVars(q.k.f).every(n => q.vars.some(v => v.n === n))) c = EX.checkCalc(q) } catch (e) { }
      if (c && c.ex) {
        const v = c.ex.vals;
        fbox.append(el('div', {}, el('b', {}, 'Приклад: '), Object.keys(v).map(n => n + ' = ' + fmtNum(v[n])).join(', '), ' → відповідь ', el('b', { class: 'mono' }, String(c.ex.r).replace('.', ',')), q.unit ? ' ' + q.unit : ''),
          el('div', { class: 'mu small' }, 'Учень побачить: ', GR.calcText(q, v)));
        fbox.append(el('div', { class: c.errs.length ? 'err' : 'mu small', style: { marginTop: '6px' } }, c.errs.length ? '⚠ Перевірено ' + Math.min(c.n, c.total) + ' наборів чисел: помилок ' + c.errs.length + (c.errs.length >= 50 ? '+' : '') + '. Напр.: ' + c.errs[0].msg + ' при ' + Object.keys(c.errs[0].vals).map(n => n + ' = ' + fmtNum(c.errs[0].vals[n])).join(', ') + '. Змініть діапазони, щоб цього не траплялося.' : '✓ Перевірено ' + c.n + ' ' + (c.n < c.total ? 'випадкових ' : '') + 'наборів чисел' + (c.total > c.n ? ' (усього можливих ' + c.total + ')' : '') + ': формула рахується без помилок.'));
      } else if (P.length) fbox.append(el('div', { class: 'err' }, P[0]));
    };
    b.append(el('legend', {}, 'Змінні (у тексті питання пишіть {назва})'), vbox,
      el('label', { style: { marginTop: '10px' } }, 'Формула правильної відповіді', fx),
      el('div', { class: 'mu small' }, 'Можна: + − * / ^ (степінь), // (ціла частина ділення), % (остача), дужки; sqrt, abs, round, floor, ceil, min, max, log, ln, lg, log2, exp, sin, cos, tan (радіани), сталі pi, e. Десяткова частина — через крапку: 0.5.'),
      el('div', { class: 'row', style: { marginTop: '8px' } }, el('label', {}, 'Округлення', dp), el('label', {}, 'Одиниці', unit)),
      el('div', { class: 'row' }, kn('tol', 'Допуск (±)', 'Абсолютний допуск'), kn('tp', 'або допуск (%)', 'Відносний допуск у відсотках від правильної відповіді'), kn('tol2', 'Розширений допуск (±)', 'Відповідь у цих межах — частина бала'), el('label', {}, 'Частка', f2)),
      el('div', { class: 'mu small' }, 'Якщо задано округлення, відповідь у межах половини останнього знака зараховується (3,14 і 3,141 для 2 знаків).'),
      fbox);
    drawVars(); check();
  }
});

/* ---------- візуальний редактор зображення: області (area) або зони міток (lbl) ---------- */
function picEditor(q, kind, chg, tid) {
  const root = el('div');
  let tool = kind === 'lbl' ? 'r' : 'r', selId = null, draft = null;
  const list = el('div', { class: 'reglist' });
  const bar = el('div', { class: 'shapebar' });
  const stage = el('div');
  const tip = el('div', { class: 'mu small' });
  const imgF = imgField(q.pic, tid, u => { q.pic = u || ''; chg(true); redraw() }, kind === 'lbl' ? 'Зображення (схема, скриншот вікна програми тощо)' : 'Зображення');
  root.append(imgF, bar, tip, stage, list);
  const R = () => kind === 'lbl' ? q.zones : q.regs;
  const TOOLS = kind === 'lbl' ? [['r', '▭ Нова зона']] : [['r', '▭ Прямокутник'], ['e', '◯ Еліпс'], ['p', '⬠ Багатокутник'], ['m', '✋ Вибрати / пересунути']];
  function drawBar() {
    bar.textContent = '';
    TOOLS.forEach(([t, n]) => bar.append(el('button', { type: 'button', class: 'g small' + (tool === t ? ' on' : ''), onclick: () => { tool = t; draft = null; drawBar(); redraw() } }, n)));
    if (kind === 'area' && tool === 'p') bar.append(el('button', { type: 'button', class: 'small', disabled: !(draft && draft.pts && draft.pts.length >= 3), onclick: finishPoly }, '✓ Завершити багатокутник'));
    tip.textContent = kind === 'lbl' ? 'Протягніть по зображенню, щоб додати зону. Зону можна пересувати й змінювати розмір за правий нижній кут.'
      : tool === 'p' ? 'Клацайте по вершинах; завершіть кнопкою «✓ Завершити» або клацнувши першу вершину. Esc — скасувати.'
        : tool === 'm' ? 'Клацніть область, щоб вибрати; перетягніть, щоб пересунути. Delete — видалити вибрану.'
          : 'Протягніть по зображенню, щоб намалювати фігуру.';
  }
  function finishPoly() {
    if (!draft || !draft.pts || draft.pts.length < 3) return;
    const r = { id: newId('a'), sh: 'p', pts: draft.pts, ok: !(q.regs || []).some(x => x.ok) };
    q.regs.push(r); selId = r.id; draft = null; chg(true); redraw(); drawBar();
  }
  function redraw() {
    stage.textContent = ''; list.textContent = '';
    if (!q.pic) { stage.append(el('div', { class: 'banner' }, 'Спочатку додайте зображення — потім на ньому можна буде малювати ' + (kind === 'lbl' ? 'зони для міток.' : 'області.'))); return }
    const { box, img, ov } = IX.picBox(IMG.src(q.pic), 'Редагування');
    box.classList.add('edpic'); box.style.overflow = 'visible';
    stage.append(box);
    if (kind === 'area') {
      (q.regs || []).forEach((r, i) => {
        const g = IX.shapeEl(r); g.classList.add('reg'); if (r.ok) g.classList.add('ok'); if (r.id === selId) g.classList.add('sel');
        g.addEventListener('pointerdown', e => { if (tool !== 'm') return; e.stopPropagation(); e.preventDefault(); selId = r.id; startMove(e, r, img); redraw() });
        ov.append(g);
        const c = r.sh === 'r' ? [r.x + 2, r.y + 3] : r.sh === 'e' ? [r.x - r.rx * .7, r.y - r.ry * .7] : r.pts[0];
        const lab = IX.svg('text', { x: c[0], y: c[1], 'font-size': 4, 'text-anchor': 'middle', 'dominant-baseline': 'middle', fill: r.ok ? '#047857' : '#0369A1', 'font-weight': 800, style: 'pointer-events:none;paint-order:stroke;stroke:#fff;stroke-width:.8px' });
        lab.textContent = String(i + 1); ov.append(lab);
      });
      if (draft) {
        if (draft.sh === 'p') { const g = IX.svg('polyline', { points: draft.pts.map(p => p.join(',')).join(' '), class: 'draft', fill: 'none' }); ov.append(g); draft.pts.forEach(p => box.append(el('span', { class: 'vtx', style: { left: p[0] + '%', top: p[1] + '%' } }))) }
        else { const g = IX.shapeEl(draft); g.classList.add('draft'); ov.append(g) }
      }
    } else {
      (q.zones || []).forEach((z, i) => {
        const d = el('div', { class: 'edzone' + (z.id === selId ? ' sel' : ''), style: { left: z.x + '%', top: z.y + '%', width: z.w + '%', height: z.h + '%' } }, (i + 1) + (z.l ? ' ' + z.l : ''), el('span', { class: 'rsz' }));
        d.onpointerdown = e => { e.stopPropagation(); e.preventDefault(); selId = z.id; const rs = e.target.classList.contains('rsz'); if (rs) startResize(e, z, img); else startMove(e, z, img); d.classList.add('sel') };
        box.append(d);
      });
    }
    box.classList.toggle('tool-m', tool === 'm');
    // малювання
    img.onpointerdown = e => {
      if (e.button > 0) return;
      const p0 = IX.ptFrom(img, e);
      if (kind === 'area' && tool === 'm') { selId = null; redraw(); return }
      if (kind === 'area' && tool === 'p') {
        e.preventDefault();
        draft = draft && draft.sh === 'p' ? draft : { sh: 'p', pts: [] };
        if (draft.pts.length >= 3 && Math.hypot(p0[0] - draft.pts[0][0], p0[1] - draft.pts[0][1]) < 3) { finishPoly(); return }
        draft.pts.push(p0); redraw(); drawBar(); return;
      }
      e.preventDefault(); try { img.setPointerCapture(e.pointerId) } catch (_) { }
      const sh = kind === 'lbl' ? 'r' : tool;
      img.onpointermove = ev => {
        const p = IX.ptFrom(img, ev);
        if (sh === 'r') draft = { sh: 'r', x: Math.min(p0[0], p[0]), y: Math.min(p0[1], p[1]), w: Math.abs(p[0] - p0[0]), h: Math.abs(p[1] - p0[1]) };
        else draft = { sh: 'e', x: (p0[0] + p[0]) / 2, y: (p0[1] + p[1]) / 2, rx: Math.abs(p[0] - p0[0]) / 2, ry: Math.abs(p[1] - p0[1]) / 2 };
        const old = ov.querySelector('.draft'); if (old) old.remove(); const g = IX.shapeEl(draft); g.classList.add('draft'); ov.append(g);
      };
      img.onpointerup = img.onpointercancel = () => {
        img.onpointermove = img.onpointerup = img.onpointercancel = null;
        const d = draft; draft = null;
        if (!d || (d.sh === 'r' ? d.w < 1.5 || d.h < 1.5 : d.rx < 1 || d.ry < 1)) { redraw(); return }
        if (kind === 'lbl') { const z = { id: newId('z'), x: d.x, y: d.y, w: d.w, h: d.h, l: '' }; q.zones.push(z); selId = z.id; chg(true); redraw(); setTimeout(() => { const f = list.querySelector('[data-id="' + z.id + '"] input'); f && f.focus() }, 30) }
        else { const r = Object.assign({ id: newId('a'), ok: !(q.regs || []).some(x => x.ok) }, d); q.regs.push(r); selId = r.id; chg(true); redraw() }
      };
    };
    // список
    R().forEach((r, i) => {
      const row = el('div', { class: 'opted' + (r.id === selId ? ' sel' : ''), 'data-id': r.id }, el('span', { class: 'mono', style: { fontWeight: 800 } }, String(i + 1)));
      if (kind === 'area') {
        const ok = el('label', { class: 'okbox' + (r.ok ? ' on' : ''), title: 'Правильна область' }, el('input', { type: 'checkbox', checked: !!r.ok }), r.ok ? '✓' : '');
        ok.querySelector('input').onchange = e => { r.ok = e.target.checked; chg(true); redraw() };
        const n = el('input', { type: 'text', value: r.n || '', placeholder: { r: 'Прямокутник', e: 'Еліпс', p: 'Багатокутник' }[r.sh] + ' — назва (необов’язково)', oninput: () => { r.n = n.value; if (!r.n) delete r.n; chg() } });
        row.append(ok, n);
      } else {
        const n = el('input', { type: 'text', value: r.l || '', placeholder: 'Текст мітки для зони ' + (i + 1), oninput: () => { r.l = n.value; chg(); const z = stage.querySelectorAll('.edzone')[i]; if (z) z.firstChild.textContent = (i + 1) + (r.l ? ' ' + r.l : '') } });
        n.onfocus = () => { selId = r.id; stage.querySelectorAll('.edzone').forEach((x, k) => x.classList.toggle('sel', k === i)) };
        row.append(n);
      }
      row.append(el('button', { class: 'ib', title: 'Видалити', onclick: () => { R().splice(i, 1); if (selId === r.id) selId = null; chg(true); redraw() } }, '✕'));
      list.append(row);
    });
    if (!R().length) list.append(el('div', { class: 'mu small' }, kind === 'lbl' ? 'Зон ще немає.' : 'Областей ще немає.'));
    else if (kind === 'area') list.prepend(el('div', { class: 'mu small' }, 'Позначте ✓ правильні області. Решта — зайві (учень їх бачить лише в режимі «показати області»).'));
  }
  function startMove(e, r, img) {
    const p0 = IX.ptFrom(img, e), o = JSON.parse(JSON.stringify(r)); let moved = false;
    const t = e.currentTarget || e.target; try { t.setPointerCapture(e.pointerId) } catch (_) { }
    const mv = ev => {
      const p = IX.ptFrom(img, ev), dx = p[0] - p0[0], dy = p[1] - p0[1]; moved = true;
      if (r.pts) r.pts = o.pts.map(q2 => [cl(q2[0] + dx), cl(q2[1] + dy)]);
      else if (r.sh === 'e') { r.x = cl(o.x + dx); r.y = cl(o.y + dy) }
      else { r.x = Math.max(0, Math.min(100 - r.w, o.x + dx)); r.y = Math.max(0, Math.min(100 - r.h, o.y + dy)) }
      live(r);
    };
    const up = () => { t.removeEventListener('pointermove', mv); t.removeEventListener('pointerup', up); t.removeEventListener('pointercancel', up); if (moved) chg(true); redraw() };
    t.addEventListener('pointermove', mv); t.addEventListener('pointerup', up); t.addEventListener('pointercancel', up);
  }
  function startResize(e, z, img) {
    const t = e.target; try { t.setPointerCapture(e.pointerId) } catch (_) { }
    const mv = ev => { const p = IX.ptFrom(img, ev); z.w = Math.max(2, p[0] - z.x); z.h = Math.max(2, p[1] - z.y); live(z) };
    const up = () => { t.removeEventListener('pointermove', mv); t.removeEventListener('pointerup', up); t.removeEventListener('pointercancel', up); chg(true); redraw() };
    t.addEventListener('pointermove', mv); t.addEventListener('pointerup', up); t.addEventListener('pointercancel', up);
  }
  const cl = x => Math.max(0, Math.min(100, x));
  function live(r) {
    if (kind === 'lbl') { const i = q.zones.indexOf(r), d = stage.querySelectorAll('.edzone')[i]; if (d) Object.assign(d.style, { left: r.x + '%', top: r.y + '%', width: r.w + '%', height: r.h + '%' }); return }
    const i = q.regs.indexOf(r), g = stage.querySelectorAll('.iov .reg')[i]; if (!g) return;
    const n = IX.shapeEl(r); n.setAttribute('class', g.getAttribute('class')); for (const a of ['x', 'y', 'cx', 'cy', 'points']) if (n.hasAttribute(a)) g.setAttribute(a, n.getAttribute(a));
  }
  const onKey = e => {
    if (!root.isConnected) { removeEventListener('keydown', onKey); return }
    if (/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) return;
    if (e.key === 'Escape' && draft) { draft = null; redraw(); drawBar() }
    if ((e.key === 'Delete' || e.key === 'Backspace') && selId) { const i = R().findIndex(r => r.id === selId); if (i >= 0) { R().splice(i, 1); selId = null; chg(true); redraw() } }
  };
  addEventListener('keydown', onKey);
  drawBar(); redraw();
  return { el: root, redraw };
}

/* редактор «📊 Опитування / рефлексія» */
typeEditor.poll = function (q, b, chg) {
  q.pts = 0;
  const draw = () => {
    b.textContent = '';
    b.append(el('legend', {}, '📊 Опитування (без правильної відповіді)'));
    const kind = el('select', {}, Object.keys(POLL.KINDS).map(k => el('option', { value: k }, POLL.KINDS[k])));
    kind.value = q.pk || 'one'; kind.onchange = () => { q.pk = kind.value; if ((q.pk === 'one' || q.pk === 'multi') && !(q.opts || []).length) q.opts = [0, 1, 2].map(() => ({ id: newId('o'), t: '' })); chg(); draw() };
    b.append(el('label', {}, 'Вид', kind));
    if (q.pk === 'one' || q.pk === 'multi' || !q.pk) {
      q.opts = q.opts || [];
      q.opts.forEach((o, i) => {
        const t = el('input', { type: 'text', value: o.t || '', placeholder: 'Варіант ' + (i + 1), oninput: () => { o.t = t.value; chg() } });
        b.append(el('div', { class: 'opted' }, el('span', { class: 'mono mu' }, String(i + 1)), t, el('button', { class: 'ib', title: 'Видалити', disabled: q.opts.length <= 2, onclick: () => { q.opts.splice(i, 1); chg(); draw() } }, '✕')));
      });
      b.append(el('button', { class: 'g small', disabled: q.opts.length >= 12, onclick: () => { q.opts.push({ id: newId('o'), t: '' }); chg(); draw() } }, '＋ Варіант'));
    }
    if (q.pk === 'yn') {
      const yl = el('select', {}, el('option', { value: 'yn' }, 'Так / Ні'), el('option', { value: 'ynu' }, 'Так / Ні / Не знаю'), el('option', { value: 'za' }, 'За / Проти'), el('option', { value: 'zau' }, 'За / Проти / Утримуюсь'));
      yl.value = q.yl || 'yn'; yl.onchange = () => { q.yl = yl.value; chg() };
      b.append(el('label', {}, 'Варіанти', yl));
    }
    if (q.pk === 'scale') {
      const sc = el('select', {}, el('option', { value: 'emo' }, 'Смайлики 😞 🙁 😐 🙂 😀'), el('option', { value: 'n5' }, 'Числа 1–5'), el('option', { value: 'n10' }, 'Числа 1–10'));
      sc.value = q.sc || 'n5'; sc.onchange = () => { q.sc = sc.value; chg() };
      const lo = el('input', { value: q.lo || '', placeholder: 'напр. «зовсім ні»', oninput: () => { q.lo = lo.value; chg() } }), hi = el('input', { value: q.hi || '', placeholder: 'напр. «повністю»', oninput: () => { q.hi = hi.value; chg() } });
      b.append(el('label', {}, 'Шкала', sc), el('div', { class: 'grid2' }, el('label', {}, 'Підпис ліворуч (необов’язково)', lo), el('label', {}, 'Підпис праворуч (необов’язково)', hi)));
    }
    if (q.pk === 'text') b.append(el('p', { class: 'mu small' }, 'Учень пише коротку відповідь. Учитель бачить усі відповіді списком (імена можна сховати).'));
  };
  draw();
};
