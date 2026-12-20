/* Онлайн-тести · складність питань з реальних даних (етап 5.13).
   Зводить результати всіх запусків учителя (крім тренувань, опитувань і заархівованих) по питаннях:
   b/{id банку} — для питань із банку (вставлені копії й «🎲 Випадкові з банку»), t/{id тесту}/{id питання} — для питань тестів.
   Рахуються лише дані відповіді: ✓, ½ (половина), ✗; без відповіді й неперевірені — ні. Кеш: tests/qstat/{uid}. */
const QSTAT = (() => {
  let data = null, ref = null;
  const subs = new Set();
  const MIN = 20;                                   // від скількох відповідей пропонувати складність
  function load() {
    if (ref) return;
    ref = T('qstat/' + TA.uid);
    ref.on('value', s => { data = s.val(); subs.forEach(f => { try { f() } catch (e) { } }) }, () => { });
  }
  const bidOf = (id, q) => q && q.bsrc ? q.bsrc : id.indexOf('_') > 0 ? id.slice(id.indexOf('_') + 1) : null;
  async function build(progress) {
    const my = (await T('my/' + TA.uid).once('value')).val() || {};
    const sids = Object.keys(my).filter(s => my[s].mode !== 'train' && !my[s].poll);
    const B = {}, TT = {};
    let runs = 0, answers = 0;
    const add = (o, st) => { o.n = (o.n || 0) + 1; if (st === 'ok') o.ok = (o.ok || 0) + 1; else if (st === 'part') o.p = (o.p || 0) + 1 };
    for (let i = 0; i < sids.length; i++) {
      if (progress) progress(i + 1, sids.length);
      const sid = sids[i];
      const [S, R] = await Promise.all(['sessions', 'res'].map(p => T(p + '/' + sid).once('value').then(x => x.val(), () => null)));
      if (!S || !R) continue;
      runs++;
      for (const uid in R) for (const n in (R[uid] || {})) {
        const r = R[uid][n]; if (!r || !r.q) continue;
        for (const id in r.q) {
          const st = r.q[id] && r.q[id].st, q = (S.qs || {})[id];
          if (!q || q.t === 'poll' || (st !== 'ok' && st !== 'part' && st !== 'bad')) continue;
          answers++;
          const b = bidOf(id, q); if (b) add(B[b] = B[b] || {}, st);
          if (S.tid && id.indexOf('_') < 0) { TT[S.tid] = TT[S.tid] || {}; add(TT[S.tid][id] = TT[S.tid][id] || {}, st) }
        }
      }
    }
    const out = { at: Date.now(), runs, answers, b: B, t: TT };
    await T('qstat/' + TA.uid).set(out);
    data = out;
    return out;
  }
  const pct = o => o && o.n ? ((o.ok || 0) + (o.p || 0) / 2) / o.n * 100 : null;
  const diffOf = o => { const p = pct(o); return p == null || o.n < MIN ? 0 : p > 75 ? 1 : p >= 40 ? 2 : 3 };
  /* значок «✓ 63 % · 98» */
  function badge(o, short) {
    if (!o || !o.n) return '';
    const p = Math.round(pct(o)), few = o.n < MIN;
    return el('span', { class: 'qsb' + (few ? ' few' : p > 75 ? ' easy' : p >= 40 ? ' mid' : ' hard'), title: 'За всіма запусками: правильних ' + p + ' % із ' + o.n + ' відповідей' + (few ? ' (замало даних, щоб судити про складність)' : '') },
      (short ? '' : '✓ ') + p + '%' + (short ? '' : ' · ' + o.n));
  }
  const forBank = bid => data && data.b ? data.b[bid] : null;
  const forTest = (tid, id) => data && data.t && data.t[tid] ? data.t[tid][id] : null;

  /* кнопки для сторінки «Банк» */
  function bankBar() {
    const info = el('span', { class: 'mu small' });
    const upd = () => { info.textContent = data ? 'Статистика: ' + fmtDT(data.at) + ' · запусків ' + data.runs + ' · відповідей ' + (data.answers || 0) : 'Статистики ще немає — натисніть «↻ Оновити статистику».' };
    const bB = el('button', { class: 'g small', onclick: async () => {
      bB.disabled = true;
      try { await build((i, n) => { bB.textContent = '↻ Рахую… ' + i + ' з ' + n }); toast('Статистику оновлено', 'ok') } catch (e) { toast(AE(e), 'err') }
      bB.disabled = false; bB.textContent = '↻ Оновити статистику';
    } }, '↻ Оновити статистику');
    const sB = el('button', { class: 'g small', onclick: suggest }, '📊 Запропонувати складність');
    load(); upd(); subs.add(upd); TA.cleanup.push(() => subs.delete(upd));
    return el('div', { class: 'row', style: { margin: '0 0 10px' } }, bB, sB, info);
  }
  async function suggest() {
    load(); await BANK.load();
    if (!data) return toast('Спершу натисніть «↻ Оновити статистику»', 'warn');
    const L = Object.keys(BANK.items).map(bid => ({ bid, x: BANK.items[bid], o: forBank(bid) })).filter(r => r.x && r.x.q && r.o && diffOf(r.o) && diffOf(r.o) !== +((r.x.tags || {}).diff || 0));
    const few = Object.keys(BANK.items).filter(bid => { const o = forBank(bid); return o && o.n < MIN }).length;
    if (!L.length) return modal('Складність питань', el('p', {}, 'Змінювати нічого не треба: теги складності відповідають даним.' + (few ? ' Питань, на які відповіли менше ' + MIN + ' разів (даних замало): ' + few + '.' : '')));
    const box = el('div', { class: 'archlist' });
    L.forEach(r => {
      const cur = +((r.x.tags || {}).diff || 0), nw = diffOf(r.o);
      box.append(el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: true, value: r.bid }),
        el('span', {}, el('b', {}, (qPlain(r.x.q) || '').slice(0, 90)), el('span', { class: 'mu small' }, ' · правильних ' + Math.round(pct(r.o)) + ' % з ' + r.o.n + ' · '), (cur ? BANK.DIFF[cur] : 'без тегу') + ' → ', el('b', {}, BANK.DIFF[nw]))));
    });
    const go = el('button', {}, 'Застосувати');
    const m = modal('📊 Запропонована складність', el('div', {}, el('p', { class: 'mu small', style: { marginTop: 0 } }, 'Понад 75 % правильних — «легке», 40–75 % — «середнє», менше 40 % — «складне». Лише для питань, на які відповіли щонайменше ' + MIN + ' разів' + (few ? ' (ще для ' + few + ' — замало даних)' : '') + '.'), box),
      { cls: 'mid', foot: [el('button', { class: 'g', onclick: () => m.close() }, 'Скасувати'), go] });
    go.onclick = async () => {
      const u = {}; box.querySelectorAll('input:checked').forEach(c => { u[c.value + '/tags/diff'] = diffOf(forBank(c.value)) });
      if (Object.keys(u).length) await T('bank/' + TA.uid).update(u);
      m.close(); toast('Складність оновлено: ' + Object.keys(u).length, 'ok');
    };
  }
  return { load, build, badge, forBank, forTest, bankBar, suggest, subs, pct, diffOf, MIN };
})();
