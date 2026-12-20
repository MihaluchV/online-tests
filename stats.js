/* Онлайн-тести · статистика запуску: загальна (клас і питання) + список учнів, експорт CSV */
const LVL = g => g >= 10 ? ['високий', 'var(--ok)'] : g >= 7 ? ['достатній', 'var(--pri)'] : g >= 4 ? ['середній', 'var(--amb)'] : ['початковий', 'var(--bad)'];

/* зарахована спроба учня за правилом тесту (найкраща / остання / середня) */
function countedOf(list, keep) {
  if (!list.length) return null;
  if (keep === 'last') return list[list.length - 1];
  if (keep === 'avg') {
    const pct = list.reduce((s, x) => s + x.r.pct, 0) / list.length;
    return Object.assign({}, list[list.length - 1], { avg: true, r: Object.assign({}, list[list.length - 1].r, { pct: Math.round(pct * 10) / 10, gr: GR.grade12(pct) }) });
  }
  return list.reduce((b, x) => x.r.pct > b.r.pct ? x : b, list[0]);
}

/* дані для статистики: по одному запису на учня (зарахована спроба) */
function statsData(S, ATT, RES, ROS) {
  const keep = (S.set || {}).keep || 'best';
  const by = {};
  for (const uid in ATT) for (const n in ATT[uid]) {
    const a = ATT[uid][n], r = (RES[uid] || {})[n];
    if (!a || a.mv || a.st !== 'done' || !r) continue;
    (by[a.sk] = by[a.sk] || []).push({ uid, n: +n, a, r });
  }
  const st = Object.keys(by).map(sk => { const l = by[sk].sort((x, y) => x.n - y.n); return Object.assign({ sk, tries: l.length }, countedOf(l, keep)) });
  const seen = new Set(Object.values(ATT).flatMap(o => Object.values(o || {}).map(a => a && a.sk)));
  const absent = Object.keys(ROS || {}).filter(k => !seen.has(k)).map(k => ROS[k]).sort(byName);
  return { st, absent, keep };
}

function statsPanel(S, K, ATT, RES, ROS, ctx) {
  const box = el('div', {});
  const { st, absent, keep } = statsData(S, ATT, RES, ROS);
  const N = S.order.length;
  if (!st.length) { box.append(el('div', { class: 'panel empty' }, 'Ще ніхто не здав тест — статистика з’явиться після першої здачі.')); return box }
  const pcts = st.map(x => x.r.pct).sort((a, b) => a - b);
  const med = pcts.length % 2 ? pcts[(pcts.length - 1) / 2] : (pcts[pcts.length / 2 - 1] + pcts[pcts.length / 2]) / 2;
  const avg = pcts.reduce((s, x) => s + x, 0) / pcts.length;
  const dur = x => Math.max(0, (x.a.sub || 0) - (S.mode === 'live' && S.startAt > x.a.t0 ? S.startAt : x.a.t0));
  const fxN = x => Object.keys(x.a.fx || {}).length;
  const avgDur = st.reduce((s, x) => s + dur(x), 0) / st.length;
  const best = st.reduce((b, x) => x.r.pct > b.r.pct ? x : b), worst = st.reduce((b, x) => x.r.pct < b.r.pct ? x : b);
  const rosterN = Object.keys(ROS || {}).length;

  /* показники */
  const k = (v, t, sub) => el('div', { class: 'kpi2' }, el('b', {}, v), el('span', {}, t), sub ? el('small', {}, sub) : '');
  box.append(el('div', { class: 'panel' }, el('h2', { style: { marginTop: 0 } }, 'Клас'),
    el('div', { class: 'kpis2' },
      k(st.length + (rosterN ? ' / ' + rosterN : ''), 'здали', absent.length ? 'не з’явились: ' + absent.length : ''),
      k(fmtNum(avg) + ' %', 'середній результат', 'медіана ' + fmtNum(med) + ' %'),
      k(fmtNum(st.reduce((s, x) => s + x.r.gr, 0) / st.length), 'середня оцінка'),
      k(fmtNum(best.r.pct) + ' %', 'найкращий', fullName(best.a)),
      k(fmtNum(worst.r.pct) + ' %', 'найнижчий', fullName(worst.a)),
      k(fmtDur(avgDur), 'середній час'),
      k(fmtNum(st.reduce((s, x) => s + fxN(x), 0) / st.length), 'виходів у середньому')),
    absent.length ? el('div', { class: 'mu small', style: { marginTop: '10px' } }, 'Не з’явились: ' + absent.map(fullName).join(', ')) : '',
    keep !== 'best' || st.some(x => x.tries > 1) ? el('div', { class: 'mu small' }, 'Враховано ' + ({ best: 'найкращу', last: 'останню', avg: 'середню' })[keep] + ' спробу кожного учня.') : ''));

  /* розподіл оцінок 1–12 */
  const cnt = Array(13).fill(0); st.forEach(x => cnt[x.r.gr]++);
  const mx = Math.max(...cnt, 1);
  const bars = el('div', { class: 'gbars', role: 'img', 'aria-label': 'Розподіл оцінок' });
  for (let g = 1; g <= 12; g++) bars.append(el('div', { class: 'gbar', title: 'Оцінка ' + g + ': ' + cnt[g] + ' уч.' },
    el('span', { class: 'gv' }, cnt[g] ? String(cnt[g]) : ''), el('i', { style: { height: (cnt[g] / mx * 100) + '%', background: LVL(g)[1] } }), el('span', { class: 'gl' }, String(g))));
  const lv = [['початковий', 1, 3], ['середній', 4, 6], ['достатній', 7, 9], ['високий', 10, 12]].map(([n, a, b]) => { let c = 0; for (let g = a; g <= b; g++) c += cnt[g]; return el('span', { class: 'chip', style: { background: 'var(--none-bg)' } }, el('i', { class: 'lg', style: { background: LVL(a)[1], borderColor: LVL(a)[1] } }), ' ' + n + ' (' + a + '–' + b + '): ' + c) });
  box.append(el('div', { class: 'panel' }, el('h2', { style: { marginTop: 0 } }, 'Розподіл оцінок'), bars, el('div', { class: 'row', style: { marginTop: '10px' } }, lv)));

  /* аналіз питань */
  const sorted = st.slice().sort((x, y) => y.r.pct - x.r.pct), third = Math.max(1, Math.floor(sorted.length / 3));
  const top = sorted.slice(0, third), bot = sorted.slice(-third);
  const meanF = (list, id) => list.reduce((s, x) => s + ((x.r.q[id] || {}).f || 0), 0) / list.length;
  const qa = S.order.map((id, i) => {
    const q = S.qs[id], c = { ok: 0, part: 0, bad: 0, none: 0, pend: 0 };
    let sc = 0; st.forEach(x => { const rq = x.r.q[id] || { st: 'none', s: 0 }; c[rq.st]++; sc += rq.s || 0 });
    const judged = st.length - c.pend;                       // нeперевірені розгорнуті відповіді не рахуємо
    const ok = judged ? (c.ok + c.part / 2) / judged * 100 : null;
    const D = st.length >= 6 ? meanF(top, id) - meanF(bot, id) : null;
    const flags = [];
    if (ok != null && ok > 90) flags.push(['дуже легке', 'st-ok']);
    if (ok != null && ok < 25) flags.push(['дуже складне', 'st-bad']);
    if (c.pend) flags.push(['чекає перевірки: ' + c.pend, 'st-pend']);
    if (D != null && D < -0.05) flags.push(['перевірте ключ', 'st-pend']);
    return { id, i, q, c, ok, avgS: sc / st.length, pts: q.pts == null ? 1 : q.pts, D, flags };
  });
  const qt = el('table', { class: 'mt qa' });
  qt.append(el('thead', {}, el('tr', {}, ['№', 'Питання', 'Правильних', 'Розподіл', 'Середній бал', 'Розрізнення', ''].map(t => el('th', { style: t === 'Питання' ? { textAlign: 'left' } : {} }, t)))));
  const tb = el('tbody');
  qa.slice().sort((a, b) => (a.ok == null ? 101 : a.ok) - (b.ok == null ? 101 : b.ok)).forEach(x => {
    const w = k => (x.c[k] / st.length * 100) + '%';
    tb.append(el('tr', { onclick: () => ctx.qStats(x.id, x.i), title: 'Натисніть, щоб побачити відповіді класу' },
      el('td', { class: 'mono' }, 'П' + (x.i + 1)),
      el('td', { style: { textAlign: 'left', whiteSpace: 'normal', minWidth: '220px' } }, el('span', { 'aria-hidden': 'true' }, QTYPES[x.q.t].i + ' '), qTitle(x.q).slice(0, 110)),
      el('td', { class: 'mono', style: { fontWeight: 800, color: x.ok == null ? 'var(--ink3)' : x.ok < 40 ? 'var(--bad)' : x.ok > 80 ? 'var(--ok)' : 'var(--ink)' } }, x.ok == null ? '—' : Math.round(x.ok) + ' %'),
      el('td', {}, el('div', { class: 'qstat', title: '✓' + x.c.ok + ' ½' + x.c.part + ' ✗' + x.c.bad + ' —' + (x.c.none + x.c.pend) },
        el('i', { style: { width: w('ok'), background: 'var(--ok)' } }), el('i', { style: { width: w('part'), background: 'var(--amb)' } }), el('i', { style: { width: w('bad'), background: 'var(--bad)' } }), el('i', { style: { width: w('pend'), background: 'var(--pend)' } }))),
      el('td', { class: 'mono' }, fmtNum(x.avgS) + ' / ' + fmtNum(x.pts)),
      el('td', { class: 'mono', title: 'Наскільки краще відповіла сильніша третина класу за слабшу (від −1 до 1)' }, x.D == null ? '—' : fmtNum(Math.round(x.D * 100) / 100)),
      el('td', {}, x.flags.map(f => el('span', { class: 'chip ' + f[1], style: { marginRight: '4px' } }, f[0])))));
  });
  qt.append(tb);
  box.append(el('div', { class: 'panel' }, el('div', { class: 'row' }, el('h2', { class: 'grow', style: { margin: 0 } }, 'Аналіз питань'), el('span', { class: 'mu small' }, 'від найскладнішого · клік — відповіді класу')),
    el('div', { class: 'mtable-w', style: { maxHeight: 'none', marginTop: '10px' } }, qt),
    st.length < 6 ? el('p', { class: 'mu small' }, 'Розрізнення рахується, коли здало щонайменше 6 учнів.') : ''));

  /* учні */
  const ul = el('table', { class: 'mt' });
  ul.append(el('thead', {}, el('tr', {}, ['Учень', 'Бал', '%', 'Оцінка', 'Час', 'Виходи', 'Спроб'].map((t, i) => el('th', { class: i ? '' : 'sticky' }, t)))));
  const ub = el('tbody');
  sorted.forEach(x => ub.append(el('tr', { onclick: () => ctx.openDrawer(x.uid) },
    el('td', { class: 'sticky sname' }, el('b', {}, fullName(x.a)), x.a.guest ? el('span', { class: 'tag' }, 'гість') : ''),
    el('td', { class: 'mono' }, fmtNum(x.r.sc) + '/' + fmtNum(x.r.mx)), el('td', { class: 'mono' }, fmtNum(x.r.pct)),
    el('td', { class: 'mono', style: { fontWeight: 800, color: LVL(x.r.gr)[1] } }, x.r.gr + (x.r.pend ? '*' : '') + (x.avg ? ' (сер.)' : '')),
    el('td', { class: 'mono small' }, fmtDur(dur(x))), el('td', { class: 'mono' + (fxN(x) ? ' fxcell' : '') }, String(fxN(x))), el('td', { class: 'mono' }, String(x.tries)))));
  ul.append(ub);
  box.append(el('div', { class: 'panel' }, el('div', { class: 'row' }, el('h2', { class: 'grow', style: { margin: 0 } }, 'Учні'),
    el('button', { class: 'g small', onclick: () => csvDownload(S.title + '_' + S.clsName + '_учні', studentsCsv(S, st, dur)) }, '⬇ CSV: учні × питання'),
    el('button', { class: 'g small', onclick: () => csvDownload(S.title + '_' + S.clsName + '_питання', questionsCsv(S, qa)) }, '⬇ CSV: аналіз питань')),
    el('p', { class: 'mu small' }, 'Клік по учню — детальна картка: відповіді на кожне питання, час і виходи.'),
    el('div', { class: 'mtable-w', style: { maxHeight: 'none' } }, ul)));
  return box;
}

/* ---------- CSV (роздільник «;» і BOM — Excel українською відкриває одразу правильно) ---------- */
const csvCell = v => { const s = String(v == null ? '' : v); return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s };
const csvNum = x => String(Math.round(x * 100) / 100).replace('.', ',');
function csvDownload(name, rows) {
  const txt = '\uFEFF' + rows.map(r => r.map(csvCell).join(';')).join('\r\n');
  const a = el('a', { href: URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })), download: String(name).replace(/[^\p{L}\p{N} _.-]+/gu, '').replace(/\s+/g, '_') + '.csv' });
  document.body.append(a); a.click(); a.remove();
}
function studentsCsv(S, st, dur) {
  const head = ['Прізвище', "Ім'я", 'Клас', 'Спроба'].concat(S.order.map((_, i) => 'П' + (i + 1)), ['Бал', 'Макс', '%', 'Оцінка', 'Час, хв', 'Виходів', 'Поза тестом, с']);
  const rows = st.slice().sort((a, b) => byName(a.a, b.a)).map(x => [x.a.ln, x.a.fn, x.a.cls || S.clsName, x.n + (x.tries > 1 ? ' з ' + x.tries : '')]
    .concat(S.order.map(id => csvNum((x.r.q[id] || {}).s || 0)), [csvNum(x.r.sc), csvNum(x.r.mx), csvNum(x.r.pct), x.r.gr + (x.r.pend ? '*' : ''), csvNum(dur(x) / 60000),
    Object.keys(x.a.fx || {}).length, Math.round(Object.values(x.a.fx || {}).reduce((s, f) => s + Math.max(0, f.b - f.a), 0) / 1000)]));
  return [head].concat(rows);
}
function questionsCsv(S, qa) {
  return [['№', 'Тип', 'Питання', 'Правильних, %', 'Правильно', 'Частково', 'Неправильно', 'Без відповіді', 'Середній бал', 'Макс', 'Розрізнення', 'Позначки']]
    .concat(qa.map(x => ['П' + (x.i + 1), QTYPES[x.q.t].n, qTitle(x.q).slice(0, 300), x.ok == null ? '' : Math.round(x.ok), x.c.ok, x.c.part, x.c.bad, x.c.none + x.c.pend, csvNum(x.avgS), csvNum(x.pts), x.D == null ? '' : csvNum(x.D), x.flags.map(f => f[0]).join(', ')]));
}
