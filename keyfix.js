/* Онлайн-тести · виправлення ключа в запуску й перерахунок (етап 5.2).
   Ключ задається так, як відповів би учень, що знає правильну відповідь: те саме поле питання.
   Зберігається в tests/skeys/{sid}/k/{id}; історія змін — tests/skeys/{sid}/fix/{id}. */
const KEYFIX = (() => {
  const arr = x => x == null ? [] : Array.isArray(x) ? x : Object.keys(x).sort((a, b) => a - b).map(k => x[k]);
  const ANS = ['one', 'multi', 'img', 'tf', 'match', 'order', 'cls', 'sel', 'area', 'lbl', 'sld', 'gaps', 'tbl'];

  /* ключ → відповідь «ідеального учня» і назад */
  function toAns(q, k) {
    switch (q.t) {
      case 'one': return arr(k.c)[0];
      case 'img': return q.multi ? arr(k.c) : arr(k.c)[0];
      case 'multi': case 'sel': case 'area': return arr(k.c);
      case 'tf': return !!k.v;
      case 'match': return Object.assign({}, k.m || {});
      case 'order': return arr(k.o);
      case 'cls': return Object.assign({}, k.g || {});
      case 'lbl': return Object.assign({}, k.z || {});
      case 'sld': return k.v;
      case 'gaps': { const v = {}; for (const g in (k.g || {})) { const x = k.g[g] || {}; v[g] = x.sel ? x.c : arr(x.a).join(' | ') } return v }
      case 'tbl': { const v = {}; for (const c in (k.c || {})) { const x = k.c[c] || {}; v[c] = 'b' in x ? !!x.b : 'v' in x ? x.v : arr(x.a).join(' | ') } return v }
    }
    return null;
  }
  function fromAns(q, k, v) {
    const n = Object.assign({}, k), split = s => String(s == null ? '' : s).split('|').map(x => x.trim()).filter(Boolean);
    switch (q.t) {
      case 'one': n.c = v ? [v] : []; break;
      case 'img': n.c = q.multi ? arr(v) : v ? [v] : []; break;
      case 'multi': case 'sel': case 'area': n.c = arr(v); break;
      case 'tf': n.v = !!v; break;
      case 'match': n.m = Object.assign({}, v || {}); break;
      case 'order': n.o = arr(v).length ? arr(v) : arr(k.o); break;
      case 'cls': n.g = Object.assign({}, v || {}); break;
      case 'lbl': n.z = Object.assign({}, v || {}); break;
      case 'sld': n.v = q.range ? arr(v).map(Number) : +[].concat(v)[0]; break;
      case 'gaps': n.g = {}; for (const g in (k.g || {})) { const x = Object.assign({}, k.g[g]); if (x.sel) x.c = (v || {})[g]; else x.a = split((v || {})[g]); n.g[g] = x } break;
      case 'tbl': n.c = {}; for (const c in (k.c || {})) { const x = k.c[c] || {}, a = (v || {})[c]; n.c[c] = 'b' in x ? { b: a === true } : 'v' in x ? { v: a == null ? '' : a } : { a: split(a) } } break;
    }
    return n;
  }
  /* що не так із новим ключем */
  function check(q, k) {
    switch (q.t) {
      case 'one': case 'multi': case 'img': case 'sel': return arr(k.c).length ? '' : 'Позначте правильну відповідь.';
      case 'area': return q.mode === 'pin' || arr(k.c).length ? '' : 'Позначте правильну область.';
      case 'match': return (q.left || []).every(l => (k.m || {})[l.id]) ? '' : 'Зіставте кожен елемент ліворуч.';
      case 'cls': return (q.cards || []).every(c => (k.g || {})[c.id]) ? '' : 'Розкладіть усі картки.';
      case 'lbl': return (q.zones || []).every(z => (k.z || {})[z.id]) ? '' : 'Покладіть мітку в кожну зону.';
      case 'gaps': return Object.values(k.g || {}).every(x => x.sel ? x.c != null && x.c !== '' : arr(x.a).length) ? '' : 'Заповніть кожен пропуск.';
      case 'tbl': return Object.values(k.c || {}).every(x => 'b' in x || ('v' in x ? x.v !== '' : arr(x.a).length)) ? '' : 'Заповніть кожну комірку.';
      case 'short': return arr(k.a).length ? '' : 'Вкажіть хоча б одну правильну відповідь.';
      case 'sld': return [].concat(k.v).some(x => isNaN(+x)) ? 'Задайте значення на шкалі.' : '';
      case 'calc': try { GR.exprVars(k.f); return '' } catch (e) { return 'Формула: ' + e.message }
    }
    return '';
  }

  /* перенесення в сам тест (шаблон): лише для типів, де формат ключа простий */
  function toTemplate(tq, q, k) {
    if (!tq || tq.t !== q.t) return false;
    tq.k = tq.k || {};
    switch (q.t) {
      case 'one': case 'multi': case 'img': tq.k.c = arr(k.c); return true;
      case 'tf': tq.k.v = !!k.v; return true;
      case 'short': tq.k.a = arr(k.a); tq.k.cs = !!k.cs; return true;
      case 'essay': tq.k.sample = k.sample || ''; tq.k.crit = k.crit || ''; return true;
      case 'sld': ['v', 'tol', 'tol2', 'f2'].forEach(f => { if (k[f] != null) tq.k[f] = k[f] }); return true;
      case 'calc': ['f', 'dp', 'tol', 'tp', 'tol2', 'f2'].forEach(f => { if (k[f] != null) tq.k[f] = k[f] }); return true;
      case 'order': { const o = arr(k.o); tq.items = (tq.items || []).slice().sort((a, b) => o.indexOf(a.id) - o.indexOf(b.id)); return true }
      case 'cls': (tq.cards || []).forEach(c => { if ((k.g || {})[c.id]) c.g = k.g[c.id] }); return true;
      case 'area': if (q.mode === 'pin') return false; (tq.regs || []).forEach(r => { r.ok = arr(k.c).includes(r.id) }); return true;
      case 'tbl': for (const c in (k.c || {})) { const x = k.c[c], cell = (tq.cells || {})[c]; if (!cell) continue; if ('b' in x) cell.b = !!x.b; else if ('v' in x) cell.t = (((q.cells || {})[c] || {}).sel || []).map(o => (o === x.v ? '*' : '') + o).join(' | '); else cell.t = arr(x.a).join(' | ') } return true;
    }
    return false;
  }

  /* ---------- вікно ---------- */
  async function open(o) {         // o: {sid, S, id, i, K, onSaved}
    const { sid, S, id } = o, q = S.qs[id], old = o.K[id] || {};
    let cur = JSON.parse(JSON.stringify(old)), v = toAns(q, old);
    const body = el('div', {});
    const err = el('div', { class: 'err', role: 'alert' });
    const num = (label, key, hint) => { const x = el('input', { type: 'text', inputmode: 'decimal', value: cur[key] == null ? '' : String(cur[key]).replace('.', ','), style: { width: '110px' }, title: hint || '' }); x.oninput = () => { const n = GR.num(x.value); if (x.value.trim() === '') delete cur[key]; else if (!isNaN(n)) cur[key] = Math.abs(n) }; return el('label', {}, label, x) };
    body.append(el('div', { class: 'mu small' }, 'Зараз: ', el('b', {}, QV.keyText(q, old) || '—')));
    if (ANS.includes(q.t) && !(q.t === 'area' && q.mode === 'pin')) {
      const hint = q.t === 'gaps' || q.t === 'tbl' ? ' Кілька допустимих текстових відповідей пишіть через «|».' : '';
      body.append(el('p', { style: { margin: '12px 0 6px' } }, el('b', {}, 'Дайте правильну відповідь так, як це зробив би учень.'), hint));
      body.append(el('div', { class: 'panel', style: { boxShadow: 'none' } }, QV.render(q, { value: v, seed: 'key', shuffle: false, onChange: x => { v = x } }).el));
      if (q.t === 'sld') body.append(el('div', { class: 'row' }, num('Допуск (±)', 'tol'), num('Розширений допуск (±)', 'tol2')));
    } else if (q.t === 'short') {
      const ta = el('textarea', { rows: 4 }); ta.value = arr(cur.a).join('\n'); ta.oninput = () => { cur.a = ta.value.split('\n').map(x => x.trim()).filter(Boolean) };
      const cs = el('input', { type: 'checkbox', checked: !!cur.cs }); cs.onchange = () => { cur.cs = cs.checked };
      body.append(el('label', { style: { marginTop: '10px' } }, 'Правильні відповіді (кожна з нового рядка)', ta), el('label', { class: 'chk' }, cs, 'Враховувати великі й малі літери'));
      if (cur.num) body.append(num('Допуск (±)', 'tol'));
    } else if (q.t === 'calc') {
      const f = el('input', { type: 'text', class: 'mono', value: cur.f || '' }); f.oninput = () => { cur.f = f.value };
      const dp = el('select', { style: { width: 'auto' } }, el('option', { value: '' }, 'не округлювати'), [0, 1, 2, 3, 4].map(n => el('option', { value: n }, n ? n + ' після коми' : 'до цілого')));
      dp.value = cur.dp == null ? '' : String(cur.dp); dp.onchange = () => { if (dp.value === '') delete cur.dp; else cur.dp = +dp.value };
      body.append(el('label', { style: { marginTop: '10px' } }, 'Формула (змінні: ' + (q.vars || []).map(x => x.n).join(', ') + ')', f), el('div', { class: 'row' }, el('label', {}, 'Округлення', dp), num('Допуск (±)', 'tol'), num('Допуск (%)', 'tp'), num('Розширений (±)', 'tol2')));
    } else if (q.t === 'essay') {
      const sm = el('textarea', { rows: 3 }); sm.value = cur.sample || ''; sm.oninput = () => { cur.sample = sm.value };
      const cr = el('textarea', { rows: 3 }); cr.value = cur.crit || ''; cr.oninput = () => { cur.crit = cr.value };
      body.append(el('label', { style: { marginTop: '10px' } }, 'Зразок відповіді', sm), el('label', {}, 'Критерії оцінювання', cr), el('p', { class: 'mu small' }, 'Розгорнуті відповіді оцінюєте ви вручну — бали від цього не зміняться.'));
    } else {
      body.append(el('div', { class: 'banner warn' }, 'Для питання з прихованими областями ключ (межі місць) змінюється лише в самому тесті. Виставте бали окремим учням вручну в їхніх картках.'));
    }
    const tplOk = !String(id).includes('_') && q.t !== 'match' && q.t !== 'gaps' && q.t !== 'sel' && q.t !== 'lbl' && !(q.t === 'area' && q.mode === 'pin');
    const tpl = el('input', { type: 'checkbox', checked: tplOk, disabled: !tplOk });
    body.append(el('label', { class: 'chk', style: { marginTop: '12px' } }, tpl, 'Виправити й у самому тесті (для наступних запусків)'),
      tplOk ? '' : el('div', { class: 'mu small' }, String(id).includes('_') ? 'Питання взято з банку — виправте його в банку окремо.' : 'Для цього типу виправте сам тест у редакторі.'),
      el('p', { class: 'mu small' }, 'Після збереження бали всіх учнів цього запуску перерахуються. ' + (S.mode === 'window' ? 'Журнал у Google-таблиці оновиться; повторних повідомлень у Telegram не буде.' : 'Учні побачать оновлений результат.')), err);
    const save = el('button', {}, '✓ Зберегти й перерахувати');
    const m = modal('Виправити ключ: питання ' + (o.i + 1), body, { cls: 'mid', foot: [el('button', { class: 'g', onclick: () => m.close() }, 'Скасувати'), save] });
    save.onclick = async () => {
      const nk = ANS.includes(q.t) && !(q.t === 'area' && q.mode === 'pin') ? Object.assign(fromAns(q, cur, v), q.t === 'sld' ? { tol: cur.tol, tol2: cur.tol2 } : {}) : cur;
      Object.keys(nk).forEach(x => nk[x] === undefined && delete nk[x]);
      const e = check(q, nk); if (e) { err.textContent = e; return }
      if (JSON.stringify(nk) === JSON.stringify(old)) { m.close(); toast('Ключ не змінився'); return }
      save.disabled = true; save.textContent = 'Зберігаю…';
      try {
        await T('skeys/' + sid).update({ ['k/' + id]: nk, ['fix/' + id]: { at: SV(), old: JSON.stringify(old).slice(0, 4000) } });
        if (S.mode === 'train') await T('sessions/' + sid + '/tk/' + id).set(nk);   // у тренуванні учні перевіряють себе цим ключем
        o.K[id] = nk;
        let tmsg = '';
        if (tpl.checked && S.tid) {
          const tref = tdef(S.tid + '/qs/' + id), tq = (await tref.once('value')).val();
          if (toTemplate(tq, q, nk)) { await tref.set(tq); await tdef(S.tid + '/upd').set(SV()); tmsg = ' Тест теж виправлено.' }
          else tmsg = ' У самому тесті цього питання вже немає або воно змінилося — тест не чіпали.';
        }
        m.close();
        o.onSaved && o.onSaved(id);
        toast('Ключ змінено, бали перераховано.' + tmsg, 'ok', 6000);
      } catch (x) { save.disabled = false; save.textContent = '✓ Зберегти й перерахувати'; err.textContent = AE(x) }
    };
  }
  return { open, toAns, fromAns, check, toTemplate };
})();
