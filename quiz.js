/* Онлайн-тести · «🏆 Вікторина» (етап 5.12): учитель відкриває питання по одному, у кожного питання свій таймер,
   бали за швидкість, таблиця лідерів після кожного питання, п’єдестал наприкінці.
   Стан у сесії: qph (q — відповідають, r — результати питання, end — підсумки), cq/qid — поточне питання, qt0/qd — початок і тривалість,
   qz/{id} = {t0, d} — для підрахунку очок. Очки рахує кабінет і пише в tests/qzr/{sid}: top (для всіх) і u/{uid} (кожному своє). */
const QZ = (() => {
  const dur = (S, id) => { const q = S.qs[id] || {}; return +q.lim > 0 ? +q.lim : +(((S.set || {}).quiz || {}).d || 20) };
  /* правильна відповідь: 500–1000 очок, що швидше — то більше; часткова — пропорційно */
  const pts = (f, ms, d) => f > 0 ? Math.round(f * (500 + 500 * Math.max(0, Math.min(1, 1 - ms / (d * 1000))))) : 0;
  const scored = (S, id) => S.qs[id] && S.qs[id].t !== 'poll';
  function scores(S, rows) {
    const Z = S.qz || {};
    const L = rows.map(rw => {
      let p = 0, ok = 0; const q = {};
      for (const id in Z) {
        if (!scored(S, id) || !Z[id] || !Z[id].t0) continue;
        const ans = (rw.a.ans || {})[id], rq = rw.r && rw.r.q && rw.r.q[id];
        const st = rq ? rq.st : 'none', f = rq && rq.f != null ? rq.f : 0;
        const x = ans && ans.at ? pts(f, ans.at - Z[id].t0, Z[id].d || dur(S, id)) : 0;
        p += x; if (st === 'ok') ok++;
        q[id] = { p: x, st };
      }
      return { uid: rw.uid, name: fullName(rw.a), p, ok, q };
    }).sort((a, b) => b.p - a.p || a.name.localeCompare(b.name, 'uk'));
    let pl = 0, last = null;
    L.forEach((x, i) => { if (x.p !== last) { pl = i + 1; last = x.p } x.pl = pl });
    return L;
  }
  /* опублікувати очки учням (лише між питаннями й наприкінці) */
  let pubSig = '';
  function publish(sid, S, rows) {
    const L = scores(S, rows), n = Object.keys(S.qz || {}).filter(id => scored(S, id)).length;
    const out = { top: { at: Date.now(), n: L.length, q: n, l: L.slice(0, 5).map(x => ({ n: x.name, p: x.p, pl: x.pl })) }, u: {} };
    L.forEach(x => { out.u[x.uid] = { p: x.p, pl: x.pl, of: L.length, ok: x.ok, n, q: x.q } });
    const sg = JSON.stringify([out.top.l, out.u]);
    if (sg === pubSig) return L;
    pubSig = sg; T('qzr/' + sid).set(out).catch(e => console.warn('quiz publish', e));
    return L;
  }

  /* ---------- панель учителя / проектор ---------- */
  let tmr = null, stopped = '', drawSig = '';
  function draw(box, c) {
    const { S, rows, K, act } = c;
    const N = S.order.length, i = S.cq || 0, id = S.qid || S.order[i], q = S.qs[id];
    const ph = S.state === 'done' ? 'end' : S.state === 'lobby' || !S.qph ? 'w' : S.qph;
    const answered = rows.filter(r => (r.a.ans || {})[id]).length;
    const L = ph === 'r' || ph === 'end' ? publish(c.sid, S, rows) : null;
    const sig = [ph, i, id, answered, rows.length, L ? JSON.stringify(L.map(x => [x.uid, x.p])) : ''].join('|');
    if (sig === drawSig && box.firstChild) return;
    drawSig = sig;
    box.textContent = '';
    const fsB = el('button', { class: 'g small', title: 'Показати на весь екран (проектор)', onclick: () => { if (document.fullscreenElement) document.exitFullscreen(); else (box.requestFullscreen || box.webkitRequestFullscreen).call(box) } }, '⛶ Проектор');
    const head = el('div', { class: 'row qzhead' }, el('b', { class: 'grow' }, '🏆 Вікторина' + (ph === 'w' || ph === 'end' ? '' : ' · питання ' + (i + 1) + ' з ' + N)), fsB);
    box.append(head);
    if (ph === 'w') {
      box.append(el('div', { class: 'qzjoin' }, el('div', { class: 'mu' }, 'Код для учнів'), el('div', { class: 'qzcode mono' }, S.code), el('div', { class: 'mu' }, c.link || ''),
        el('div', { class: 'qzn' }, 'Учасників: ', el('b', {}, String(rows.length))),
        el('div', { class: 'qzppl' }, rows.map(r => el('span', { class: 'chip' }, fullName(r.a)))),
        el('button', { class: 'ok big', disabled: !rows.length, onclick: () => act.qGo(0) }, '▶ Почати: питання 1')));
      return;
    }
    if (ph === 'end') { box.append(podium(scores(S, rows))); return }
    const t = el('div', { class: 'qztimer mono' }), bar = el('div', { class: 'qzbarline' }, el('i'));
    box.append(el('div', { class: 'qzq' }, q.t === 'calc' ? mdEl(GR.calcText(q, GR.calcVals(q, 'proj')), 'qtext') : mdEl(q.text, 'qtext'), q.img ? el('img', { src: q.img, class: 'qimg', alt: '' }) : ''));
    if (ph === 'q') {
      box.append(el('div', { class: 'qzmeta' }, t, el('div', { class: 'qzn' }, 'Відповіли: ', el('b', {}, answered + ' з ' + rows.length))), bar);
      if (q.t !== 'calc') box.append(el('div', { class: 'qzopts' }, QV.render(q, { value: null, ro: true, seed: 'proj', shuffle: false }).el));
      box.append(el('div', { class: 'row qzctl' }, el('button', { class: 'danger', onclick: () => act.qStop() }, '⏹ Зупинити й показати відповідь')));
      clearInterval(tmr);
      const tick = () => {
        const left = (S.qt0 || 0) + (S.qd || dur(S, id)) * 1000 - now();
        t.textContent = Math.max(0, Math.ceil(left / 1000));
        bar.firstChild.style.width = Math.max(0, Math.min(100, left / ((S.qd || 20) * 10))) + '%';
        t.classList.toggle('crit', left < 5000);
        if (left <= -800 && stopped !== id + S.qt0) { stopped = id + S.qt0; act.qStop() }   // час вийшов — показати відповідь
      };
      tick(); tmr = setInterval(tick, 250);
      return;
    }
    clearInterval(tmr);
    // результати питання
    if (q.t === 'poll') box.append(POLL.chart(q, POLL.collect(S, Object.fromEntries(rows.map(r => [r.uid, { [r.n]: r.a }])), id), false));
    else {
      box.append(el('div', { class: 'qzkey' }, el('b', {}, '✓ Правильна відповідь: '), QV.keyText(q, K[id] || {}, 'proj') || '—'));
      const d = c.distribution(id, rows, null); d.classList.add('hidenames'); box.append(d);
    }
    box.append(leaders(L, rows.length));
    box.append(el('div', { class: 'row qzctl' }, i < N - 1 ? el('button', { class: 'ok big', onclick: () => act.qGo(i + 1) }, '▶ Наступне питання (' + (i + 2) + ' з ' + N + ')')
      : el('button', { class: 'ok big', onclick: () => act.qEnd() }, '🏁 Підсумки й п’єдестал')));
  }
  function leaders(L, n) {
    const box = el('div', { class: 'qzlead' }, el('h3', {}, '🏆 Таблиця лідерів'));
    (L || []).slice(0, 5).forEach(x => box.append(el('div', { class: 'qzrow' }, el('span', { class: 'qzpl' }, String(x.pl)), el('span', { class: 'grow' }, x.name), el('b', { class: 'mono' }, String(x.p)))));
    if (!(L || []).length) box.append(el('div', { class: 'mu' }, 'Ще немає очок.'));
    return box;
  }
  function podium(L) {
    const top = L.slice(0, 3), cols = [top[1], top[0], top[2]], cls = ['p2', 'p1', 'p3'], med = ['🥈', '🥇', '🥉'];
    const box = el('div', { class: 'qzend' }, el('h2', {}, '🏁 Підсумки вікторини'),
      el('div', { class: 'podium' }, cols.map((x, k) => x ? el('div', { class: 'pcol ' + cls[k] }, el('div', { class: 'pname' }, med[k] + ' ' + x.name), el('div', { class: 'pp mono' }, x.p + ' очок'), el('div', { class: 'pstep' }, String(x.pl))) : el('div', { class: 'pcol empty' }))));
    const tb = el('div', { class: 'qzlead full' }, el('h3', {}, 'Усі учасники'));
    L.forEach(x => tb.append(el('div', { class: 'qzrow' }, el('span', { class: 'qzpl' }, String(x.pl)), el('span', { class: 'grow' }, x.name), el('span', { class: 'mu small' }, '✓ ' + x.ok + ' '), el('b', { class: 'mono' }, String(x.p)))));
    box.append(tb);
    return box;
  }
  const stop = () => clearInterval(tmr);
  return { dur, pts, scores, publish, draw, podium, stop };
})();
