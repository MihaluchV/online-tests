/* Онлайн-тести · робота над помилками (етап 5.8).
   Із результатів запуску створює новий тест: для класу (питання, де помилилося багато учнів), для вибраних учнів
   або «кожному своє» — персональні набори S.per[ключ учня] у спільному тесті. */
const FIX = (() => {
  /* повне питання (з ключем) для нового тесту: з шаблону тесту або з банку; виправлений у запуску ключ переноситься */
  function fullQ(id, S, K, KF, D) {
    let q = null;
    if (D && D.qs && D.qs[id] && D.qs[id].t === S.qs[id].t) q = JSON.parse(JSON.stringify(D.qs[id]));
    else if (id.indexOf('_') > 0) {
      const b = BANK.items[id.slice(id.indexOf('_') + 1)];
      if (b && b.q && b.q.t === S.qs[id].t) q = JSON.parse(JSON.stringify(b.q));
    }
    if (q && KF && KF[id]) KEYFIX.toTemplate(q, S.qs[id], K[id] || {});
    return q;
  }
  /* помилки учня в зарахованій спробі */
  const missOf = (x, o) => Object.keys(x.r.q || {}).filter(id => { const st = x.r.q[id].st; return st === 'bad' || (o.part && st === 'part') || (o.none && st === 'none') });

  async function open(S, K, KF, st, sid) {
    const D = S.tid ? (await tdef(S.tid).once('value').catch(() => null))?.val() : null;
    if (S.order.some(id => id.indexOf('_') > 0)) await BANK.load();
    const studs = st.slice().sort((a, b) => byName(a.a, b.a));
    if (!studs.length) return toast('Ще ніхто не здав тест', 'err');
    let mode = 'class';
    const o = { part: true, none: true };
    const thr = el('input', { type: 'number', min: '1', max: '100', value: '40', style: { width: '80px' } });
    const part = el('input', { type: 'checkbox', checked: true }), none = el('input', { type: 'checkbox', checked: true });
    const title = el('input', { value: 'Робота над помилками: ' + S.title + (S.clsName ? ' (' + S.clsName + ')' : '') });
    const pick = el('div', { class: 'archlist' }), info = el('div', { class: 'fixinfo' }), err = el('div', { class: 'err' });
    const chosen = new Set();
    const modes = [['class', '👥 Для класу', 'питання, де помилилося багато учнів'], ['some', '✔ Для вибраних учнів', 'їхні помилки в одному тесті'], ['each', '👤 Кожному своє', 'кожен отримує лише свої помилки']];
    const mBox = el('div', { class: 'fixmodes' });
    const drawModes = () => { mBox.textContent = ''; modes.forEach(([k, t, d]) => mBox.append(el('button', { class: 'g fixm' + (mode === k ? ' on' : ''), onclick: () => { mode = k; drawModes(); calc() } }, el('b', {}, t), el('span', { class: 'mu small' }, d)))) };
    const thrRow = el('div', { class: 'row' }, el('span', {}, 'Помилилося щонайменше'), thr, el('span', {}, '% учнів'));
    let plan = null;
    function calc() {
      o.part = part.checked; o.none = none.checked;
      const M = {}; studs.forEach(x => { M[x.sk] = missOf(x, o) });
      // скільки учнів, яким питання дісталося, на ньому помилилися
      const had = {}, bad = {};
      studs.forEach(x => Object.keys(x.r.q || {}).forEach(id => { had[id] = (had[id] || 0) + 1 }));
      studs.forEach(x => M[x.sk].forEach(id => { bad[id] = (bad[id] || 0) + 1 }));
      thrRow.style.display = mode === 'class' ? '' : 'none';
      pick.style.display = mode === 'some' ? '' : 'none';
      let ids = [], per = null, who = studs.length;
      if (mode === 'class') { const t = Math.max(1, +thr.value || 1); ids = S.order.filter(id => had[id] && bad[id] / had[id] * 100 >= t) }
      else if (mode === 'some') { const u = new Set(); studs.filter(x => chosen.has(x.sk)).forEach(x => M[x.sk].forEach(id => u.add(id))); ids = S.order.filter(id => u.has(id)); who = chosen.size }
      else { per = {}; studs.forEach(x => { if (M[x.sk].length) per[x.sk] = S.order.filter(id => M[x.sk].indexOf(id) >= 0) }); const u = new Set(Object.values(per).flat()); ids = S.order.filter(id => u.has(id)); who = Object.keys(per).length }
      const miss = ids.filter(id => !fullQ(id, S, K, KF, D));
      plan = { ids: ids.filter(id => miss.indexOf(id) < 0), per, miss };
      info.textContent = '';
      const lens = per ? Object.values(per).map(l => l.length) : [];
      info.append(el('div', { class: 'kpis' },
        el('span', { class: 'kpi' }, el('b', {}, String(plan.ids.length)), 'питань у тесті'),
        el('span', { class: 'kpi' }, el('b', {}, String(who)), mode === 'each' ? 'учнів отримають завдання' : mode === 'some' ? 'учнів обрано' : 'учнів здали')),
        mode === 'each' && lens.length ? el('div', { class: 'mu small' }, 'У кожного від ' + Math.min(...lens) + ' до ' + Math.max(...lens) + ' питань. Без помилок: ' + (studs.length - lens.length) + ' — їм завдань немає. Увійти зможуть лише учні з цього списку класу.') : '',
        mode === 'class' && plan.ids.length ? el('div', { class: 'mu small' }, plan.ids.map(id => 'П' + (S.order.indexOf(id) + 1) + ' (' + Math.round(bad[id] / had[id] * 100) + '%)').join(' · ')) : '',
        miss.length ? el('div', { class: 'banner warn small' }, '⚠ Питань ' + miss.map(id => 'П' + (S.order.indexOf(id) + 1)).join(', ') + ' уже немає в тесті чи банку — їх не буде.') : '');
      go1.disabled = go2.disabled = !plan.ids.length;
    }
    studs.forEach(x => {
      const n = () => missOf(x, o).length;
      const cb = el('input', { type: 'checkbox', onchange: () => { cb.checked ? chosen.add(x.sk) : chosen.delete(x.sk); calc() } });
      const lbl = el('span', { class: 'mu small' });
      pick.append(el('label', { class: 'chk' }, cb, el('span', {}, fullName(x.a) + ' · ' + x.r.gr + ' '), lbl));
      lbl.dataset.sk = x.sk; lbl.textContent = '(помилок: ' + n() + ')';
    });
    thr.oninput = calc;
    part.onchange = none.onchange = () => { calc(); pick.querySelectorAll('[data-sk]').forEach(l => { const x = studs.find(s => s.sk === l.dataset.sk); l.textContent = '(помилок: ' + missOf(x, o).length + ')' }) };
    const go1 = el('button', { class: 'g' }, 'Створити тест'), go2 = el('button', {}, '▶ Створити й запустити');
    const m = modal('🛠 Робота над помилками', el('div', {},
      el('p', { class: 'mu', style: { marginTop: 0 } }, 'Новий тест із питань, де учні помилилися. Обчислювані задачі отримають нові числа, питання з банку — ті самі, що випали учням.'),
      mBox, el('div', { class: 'row', style: { margin: '10px 0' } }, el('label', { class: 'chk', style: { margin: 0 } }, part, 'Частково (½) — теж помилка'), el('label', { class: 'chk', style: { margin: 0 } }, none, 'Без відповіді (—) — теж')),
      thrRow, pick, info, el('label', {}, 'Назва нового тесту', title), err), { cls: 'mid', foot: [el('button', { class: 'g', onclick: () => m.close() }, 'Скасувати'), go1, go2] });
    const create = async launch => {
      err.textContent = '';
      if (!plan || !plan.ids.length) return;
      go1.disabled = go2.disabled = true;
      try {
        const qs = {}, order = [], map = {};
        plan.ids.forEach(id => { const q = fullQ(id, S, K, KF, D); const nid = id.indexOf('_') > 0 || qs[id] ? newId('q') : id; q.id = nid; qs[nid] = q; order.push(nid); map[id] = nid });
        const set = Object.assign({}, DEF_SET, (D && D.set) || S.set || {});
        ['att', 'keep', 'tg', 'gap', 'pin', 'pick'].forEach(k => delete set[k]);
        const def = { title: title.value.trim() || 'Робота над помилками', topic: S.topic || (D && D.topic) || '', folder: (D && D.folder) || '', created: SV(), upd: SV(), set, qs, order,
          fix: { from: S.title || '', sid: sid || '', cls: S.cls || '', clsName: S.clsName || '', mode, at: Date.now() } };
        if (plan.per) { const pm = {}; for (const sk in plan.per) pm[sk] = plan.per[sk].map(id => map[id]).filter(Boolean); def.per = { cls: S.cls, clsName: S.clsName || '', map: pm } }
        const tid = newId('t');
        await tdef(tid).set(def);
        m.close();
        toast('🛠 Тест «' + def.title + '» створено: ' + order.length + ' питань', 'ok', 6000);
        if (launch) { location.hash = '#edit/' + tid; setTimeout(() => launchDialog(tid), 700) } else location.hash = '#edit/' + tid;
      } catch (e) { err.textContent = AE(e); go1.disabled = go2.disabled = false }
    };
    go1.onclick = () => create(false); go2.onclick = () => create(true);
    drawModes(); calc();
  }
  return { open, fullQ };
})();
