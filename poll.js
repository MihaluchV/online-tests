/* Онлайн-тести · «📊 Опитування / рефлексія» (етап 5.11): питання без правильної відповіді, не дає балів.
   Види (q.pk): one — один варіант, multi — кілька, yn — Так/Ні або За/Проти (q.yl), scale — шкала (q.sc), text — короткий текст.
   Підключається після ix.js: реєструє показ у IX.render.poll; POLL.panel — результати для проектора. */
const POLL = (() => {
  const YL = { yn: [['y', 'Так'], ['n', 'Ні']], za: [['y', 'За'], ['n', 'Проти']], zau: [['y', 'За'], ['n', 'Проти'], ['a', 'Утримуюсь']], ynu: [['y', 'Так'], ['n', 'Ні'], ['a', 'Не знаю']] };
  const EMO = ['😞', '🙁', '😐', '🙂', '😀'];
  const KINDS = { one: 'Один варіант', multi: 'Кілька варіантів', yn: 'Так / Ні, За / Проти', scale: 'Шкала', text: 'Коротка відповідь (текст)' };
  const scaleN = q => q.sc === 'n10' ? 10 : 5;
  const scaleLbl = (q, v) => q.sc === 'emo' ? (EMO[v - 1] || '?') : String(v);
  /* варіанти для підрахунку: [{id, t}] */
  function opts(q) {
    if (q.pk === 'yn') return (YL[q.yl] || YL.yn).map(([id, t]) => ({ id, t }));
    if (q.pk === 'scale') return Array.from({ length: scaleN(q) }, (_, i) => ({ id: i + 1, t: scaleLbl(q, i + 1) }));
    return (q.opts || []).map((o, i) => ({ id: o.id, t: o.t || '🖼 ' + (i + 1), img: o.img }));
  }

  /* ---------- показ учневі ---------- */
  function render(q, ctx) {
    if (q.pk === 'text') {
      const r = QV.render(Object.assign({}, q, { t: 'essay' }), Object.assign({}, ctx, { key: null }));
      r.el.classList.add('pollq'); return r;
    }
    if (q.pk === 'scale') {
      let val = ctx.value == null ? null : +ctx.value;
      const N = scaleN(q), btns = [];
      const row = el('div', { class: 'pscale' + (q.sc === 'emo' ? ' emo' : ''), role: 'radiogroup', 'aria-label': 'Шкала' });
      const paint = () => btns.forEach((b, i) => { b.classList.toggle('on', val === i + 1); b.setAttribute('aria-checked', val === i + 1) });
      for (let i = 1; i <= N; i++) {
        const b = el('button', { type: 'button', role: 'radio', disabled: ctx.ro, 'aria-label': scaleLbl(q, i), onclick: () => { val = val === i ? null : i; paint(); ctx.onChange && ctx.onChange(val) } }, scaleLbl(q, i));
        btns.push(b); row.append(b);
      }
      paint();
      const wrap = el('div', { class: 'pollq' }, row, q.lo || q.hi ? el('div', { class: 'pends mu small' }, el('span', {}, q.lo || ''), el('span', {}, q.hi || '')) : '');
      return { el: wrap, set(v) { val = v == null ? null : +v; paint() } };
    }
    // один / кілька / Так-Ні: як звичайний вибір, без правильної відповіді й без перемішування
    const asQ = Object.assign({}, q, { t: q.pk === 'multi' ? 'multi' : 'one', fix: true, opts: q.pk === 'yn' ? opts(q).map(o => ({ id: o.id, t: o.t })) : q.opts });
    const r = QV.render(asQ, Object.assign({}, ctx, { key: null, shuffle: false }));
    r.el.classList.add('pollq'); if (q.pk === 'yn') r.el.classList.add('pyn');
    return r;
  }
  function ansText(q, v) {
    if (v == null || v === '') return '—';
    if (q.pk === 'text') return String(v);
    if (q.pk === 'scale') return scaleLbl(q, +v) + (q.sc === 'emo' ? '' : ' з ' + scaleN(q));
    const O = opts(q), t = id => (O.find(o => o.id === id) || {}).t || '?';
    return [].concat(v).map(t).join('; ');
  }

  /* ---------- результати: одне питання ---------- */
  // answers: [{v, who}]
  function chart(q, answers, showNames) {
    const box = el('div', { class: 'pres' });
    const got = answers.filter(x => !GR.isEmpty('poll', x.v));
    if (q.pk === 'text') {
      if (!got.length) box.append(el('div', { class: 'mu' }, 'Ще немає відповідей.'));
      box.append(el('div', { class: 'ptexts' }, got.map(x => el('div', { class: 'ptext' }, el('div', {}, String(x.v)), showNames ? el('div', { class: 'mu small' }, '— ' + x.who) : ''))));
      return box;
    }
    const O = opts(q), cnt = {}, who = {};
    got.forEach(x => [].concat(x.v).forEach(id => { const k = String(id); cnt[k] = (cnt[k] || 0) + 1; (who[k] = who[k] || []).push(x.who) }));
    const mx = Math.max(1, ...O.map(o => cnt[String(o.id)] || 0));
    O.forEach(o => {
      const n = cnt[String(o.id)] || 0, pct = got.length ? Math.round(n / got.length * 100) : 0;
      box.append(el('div', { class: 'pbar' + (q.pk === 'scale' ? ' sc' : '') },
        el('div', { class: 'pl' }, o.img ? el('img', { src: o.img, alt: '' }) : '', el('span', {}, o.t)),
        el('div', { class: 'pt' }, el('i', { style: { width: (n / mx * 100) + '%' } })),
        el('div', { class: 'pn mono' }, n + ' · ' + pct + '%')),
        showNames && n ? el('div', { class: 'pwho mu small' }, who[String(o.id)].join(', ')) : '');
    });
    if (q.pk === 'scale' && got.length) {
      const avg = got.reduce((s, x) => s + (+x.v || 0), 0) / got.length;
      box.append(el('div', { class: 'pavg' }, 'Середнє: ', el('b', {}, q.sc === 'emo' ? EMO[Math.round(avg) - 1] + ' ' + fmtNum(Math.round(avg * 10) / 10) : fmtNum(Math.round(avg * 10) / 10)), ' з ' + scaleN(q)));
    }
    box.append(el('div', { class: 'mu small', style: { marginTop: '6px' } }, 'Відповіли: ' + got.length + (q.pk === 'multi' ? ' (можна кілька варіантів)' : '')));
    return box;
  }
  /* відповіді класу на питання: остання спроба кожного учня */
  function collect(S, ATT, id) {
    const out = [];
    for (const uid in ATT) {
      const ns = Object.keys(ATT[uid] || {}).map(Number).filter(n => n > 0 && ATT[uid][n] && !ATT[uid][n].mv).sort((a, b) => b - a);
      for (const n of ns) { const a = ATT[uid][n], x = (a.ans || {})[id]; if (x) { out.push({ v: x.v, who: fullName(a) }); break } }
    }
    return out.sort((a, b) => a.who.localeCompare(b.who, 'uk'));
  }

  /* ---------- панель «📊 Опитування» для кабінету й проектора ---------- */
  let namesOn = false;
  function panel(S, ATT) {
    const ids = S.order.filter(id => S.qs[id] && S.qs[id].t === 'poll');
    const box = el('div', { class: 'pollpanel' });
    const nb = el('button', { class: 'g small', onclick: () => { namesOn = !namesOn; box.replaceWith(panel(S, ATT)) } }, namesOn ? '🙈 Сховати імена' : '👁 Показати імена');
    const fs = el('button', { class: 'g small', onclick: () => { const d = box; const f = d.requestFullscreen || d.webkitRequestFullscreen; if (document.fullscreenElement) document.exitFullscreen(); else if (f) f.call(d) } }, '⛶ На весь екран');
    box.append(el('div', { class: 'row pphead' }, el('h2', { class: 'grow', style: { margin: 0 } }, '📊 Результати опитування'), nb, fs));
    if (!ids.length) box.append(el('p', { class: 'mu' }, 'У цьому тесті немає питань-опитувань.'));
    ids.forEach(id => {
      const q = S.qs[id];
      box.append(el('div', { class: 'panel pq' }, el('div', { class: 'mu small' }, 'П' + (S.order.indexOf(id) + 1) + ' · ' + KINDS[q.pk]), mdEl(q.text, 'qtext'), chart(q, collect(S, ATT, id), namesOn)));
    });
    return box;
  }
  const sig = (S, ATT) => JSON.stringify(S.order.filter(id => S.qs[id] && S.qs[id].t === 'poll').map(id => collect(S, ATT, id))) + namesOn;

  if (typeof IX !== 'undefined') IX.render.poll = render;
  return { YL, EMO, KINDS, opts, render, ansText, chart, collect, panel, sig, scaleN };
})();
