/* Онлайн-тести · журнал у кабінеті: клас × запуски тестів, зарахована оцінка кожного учня */
async function journalView() {
  const cls = Object.keys(TA.classes).map(k => ({ k, name: TA.classes[k].name || k })).sort((a, b) => a.name.localeCompare(b.name, 'uk', { numeric: true }));
  const csel = el('select', { style: { maxWidth: '260px' } }, cls.map(c => el('option', { value: c.k }, c.name)));
  const box = el('div', {});
  let last = null;
  try { last = localStorage.getItem('ot_jcls') } catch (e) { }
  if (last && cls.some(c => c.k === last)) csel.value = last;
  mainEl.append(el('div', { class: 'thead' }, el('h1', {}, 'Журнал'), csel,
    el('button', { class: 'g', onclick: () => csvDownload('Журнал_' + (TA.classes[csel.value] || {}).name, lastRows || []) }, '⬇ CSV')),
    el('p', { class: 'mu small' }, 'Оцінка за кожен завершений запуск (зарахована спроба за правилом тесту). Клік по назві — моніторинг і статистика запуску. Повний журнал зі всіма спробами — на аркуші «Журнал онлайн тестування» у Google-таблиці.'), box);
  let lastRows = null;
  csel.onchange = () => { try { localStorage.setItem('ot_jcls', csel.value) } catch (e) { } draw() };
  async function draw() {
    box.textContent = ''; if (!csel.value) { box.append(el('div', { class: 'panel empty' }, 'Класів немає.')); return }
    box.append(el('div', { class: 'panel empty' }, 'Завантажую…'));
    const cid = csel.value, cname = (TA.classes[cid] || {}).name || '';
    const my = (await T('my/' + TA.uid).once('value')).val() || {};
    const sids = Object.keys(my).filter(id => my[id].mode !== 'train' && !my[id].poll && !(my[id].quiz && !my[id].rec)).filter(id => my[id].cid === cid || (!my[id].cid && my[id].cls === cname)).sort((a, b) => (my[a].created || 0) - (my[b].created || 0));
    const data = await Promise.all(sids.map(async sid => {
      const [S, A, R] = await Promise.all(['sessions', 'att', 'res'].map(p => T(p + '/' + sid).once('value').then(s => s.val(), () => null)));
      return { sid, S, A: A || {}, R: R || {} };
    }));
    const ok = data.filter(d => d.S);
    box.textContent = '';
    if (!ok.length) { box.append(el('div', { class: 'panel empty' }, 'Для класу «' + cname + '» ще не було запусків.')); return }
    // учні: список класу + гості з запусків
    const ros = (TA.classes[cid] || {}).roster || {};
    const people = {}; Object.keys(ros).forEach(k => people[k] = { ln: ros[k].ln, fn: ros[k].fn });
    const cell = {};
    ok.forEach(d => {
      const { st } = statsData(d.S, d.A, d.R, {});
      st.forEach(x => { if (!people[x.sk]) people[x.sk] = { ln: x.a.ln, fn: x.a.fn, guest: true }; cell[d.sid + '|' + x.sk] = x });
    });
    const keys = Object.keys(people).sort((a, b) => byName(people[a], people[b]));
    // багато запусків → вузькі колонки з вертикальними підписами; «Середня» закріплена праворуч
    const vert = ok.length > 6;
    const t = el('table', { class: 'mt jr' + (vert ? ' jv' : '') });
    const live = d => d.S.state === 'done' || (d.S.closesAt && now() > d.S.closesAt) ? '' : d.S.mode === 'window' ? '● відкрито' : '● триває';
    t.append(el('thead', {}, el('tr', {}, el('th', { class: 'sticky' }, 'Учень', vert ? el('div', { class: 'mu small jhint' }, ok.length + ' запусків · ← старіші гортайте ліворуч') : ''),
      ok.map(d => {
        const full = d.S.title + (d.S.topic ? ' · ' + d.S.topic : '') + (d.S.created ? '\n' + fmtDate(d.S.created) : '') + (live(d) ? '\n' + live(d) : '') + '\nКлік — моніторинг і статистика';
        return el('th', { class: 'jh', title: full, tabindex: '0', onclick: () => location.hash = '#run/' + d.sid, onkeydown: e => { if (e.key === 'Enter') location.hash = '#run/' + d.sid } },
          el('div', { class: 'jt' }, el('b', {}, d.S.title), el('span', {}, d.S.created ? fmtDate(d.S.created) : '', live(d) ? el('span', { class: 'jl' }, (d.S.created ? ' ' : '') + live(d)) : '')));
      }),
      el('th', { class: 'javg' }, 'Середня'))));
    const tb = el('tbody'); const rows = [['Прізвище', "Ім'я"].concat(ok.map(d => d.S.title + ' (' + (d.S.created ? fmtDate(d.S.created) : '') + ')'), ['Середня'])];
    keys.forEach(k => {
      const p = people[k], tr = el('tr', { style: { cursor: 'default' } }, el('td', { class: 'sticky sname' }, el('b', {}, fullName(p)), p.guest ? el('span', { class: 'tag' }, 'гість') : ''));
      const gs = [], row = [p.ln, p.fn];
      ok.forEach(d => {
        const x = cell[d.sid + '|' + k];
        if (x) gs.push(x.r.gr);
        tr.append(el('td', { class: 'mono', title: x ? fmtNum(x.r.sc) + ' з ' + fmtNum(x.r.mx) + ' (' + fmtNum(x.r.pct) + ' %)' + (x.tries > 1 ? ', спроб: ' + x.tries : '') : 'не проходив(ла)', style: { fontWeight: 800, color: x ? LVL(x.r.gr)[1] : 'var(--ink3)' } }, x ? x.r.gr + (x.r.pend ? '*' : '') : '—'));
        row.push(x ? x.r.gr + (x.r.pend ? '*' : '') : '');
      });
      const avg = gs.length ? gs.reduce((s, g) => s + g, 0) / gs.length : null;
      tr.append(el('td', { class: 'mono javg', style: { fontWeight: 800 } }, avg == null ? '—' : fmtNum(Math.round(avg * 10) / 10)));
      row.push(avg == null ? '' : csvNum(Math.round(avg * 10) / 10));
      tb.append(tr); rows.push(row);
    });
    t.append(tb); lastRows = rows;
    const wrap = el('div', { class: 'mtable-w', style: { maxHeight: 'calc(100vh - 220px)' } }, t);
    box.append(wrap,
      el('p', { class: 'mu small' }, '* — оцінка попередня: є розгорнуті відповіді, які ще не перевірено.'));
    // одразу показати найсвіжіші запуски (праворуч)
    if (vert) requestAnimationFrame(() => { const over = wrap.scrollWidth > wrap.clientWidth + 2; const h = t.querySelector('.jhint'); if (h) h.hidden = !over; if (over) wrap.scrollLeft = wrap.scrollWidth });
  }
  draw();
}
