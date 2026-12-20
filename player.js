/* Онлайн-тести · екран проходження тесту (учень і «Пройти як учень» у редакторі).
   Не знає про Firebase: усе спілкування через колбеки opts. */
function Player(root, o) {
  const st = {
    i: 0, ans: Object.assign({}, o.answers || {}), flags: new Set(o.flags || []), locked: false, done: false, live: {}, rendered: null, curQ: o.curQ,
    spent: Object.assign({}, o.spent || {}), sent: {},          // секунди на кожному питанні (лише поки сторінка видима)
    hint: Object.assign({}, o.hintTexts || {})                    // відкриті підказки: {id: текст}
  };
  const TR = o.train || null;                                    // тренування: {tries, keys, state: {id: {n, ok, rv, last}}, onCheck}
  if (TR) { TR.state = TR.state || {}; for (const id in TR.state) { const r = TR.state[id]; if (r.ok && r.last !== 'seen') st.live[id] = 'ok'; else if (r.rv) st.live[id] = 'bad' } }
  const trDone = id => !!(TR && TR.state[id] && (TR.state[id].ok || TR.state[id].rv));
  const order = o.order.slice();
  const N = order.length;
  const teacherPace = o.pace === 'teacher';
  const fwd = !teacherPace && o.back === false;           // «лише вперед»: повертатися до попередніх питань не можна
  const answered = id => !GR.isEmpty(o.qs[id].t, st.ans[id]);
  const limOf = id => !teacherPace && +((o.qs[id] || {}).lim) > 0 ? +o.qs[id].lim : 0;   // ліміт часу на питання, с
  const expired = id => { const l = limOf(id); return l > 0 && (st.spent[id] || 0) >= l };
  const reachable = k => k >= 0 && k < N && !expired(order[k]);

  /* ----- розмітка ----- */
  const timerEl = el('div', { class: 'timer', role: 'timer', 'aria-live': 'off' });
  const saveEl = el('div', { class: 'save', 'aria-live': 'polite' });
  const progBar = el('div', { class: 'bar' }, el('i'));
  const progTxt = el('span', { class: 'mono' });
  const head = el('header', { class: 'phead' },
    el('div', { class: 'ptitle' }, el('b', {}, o.title || 'Тест'), o.who ? el('span', { class: 'mu small' }, o.who) : ''),
    el('div', { class: 'pmeta' }, saveEl, timerEl));
  const prog = el('div', { class: 'prog' }, progBar, progTxt);
  const qbox = el('section', { class: 'qcard', 'aria-live': 'polite' });
  const lockBox = el('div', { class: 'banner warn lockmsg', style: 'display:none' });
  const prevB = el('button', { type: 'button', class: 'g', onclick: () => go(st.i - 1) }, '← Назад');
  const nextB = el('button', { type: 'button', onclick: () => st.i < N - 1 ? forward() : askSubmit() }, 'Далі →');
  const gridB = el('button', { type: 'button', class: 'g gridb', 'aria-expanded': 'false', onclick: () => toggleGrid() }, '▦ ', el('span', { class: 'gnum' }, ''));
  const subB = el('button', { type: 'button', class: 'subb', onclick: () => askSubmit() }, 'Здати тест');
  const grid = el('nav', { class: 'qgrid', 'aria-label': 'Питання тесту' });
  const gridWrap = el('div', { class: 'qgridw' }, el('div', { class: 'qgh' }, el('b', {}, 'Питання'), el('span', { class: 'legend' },
    el('span', { class: 'lgi' }, el('i', { class: 'lg a' }), 'є відповідь'), el('span', { class: 'lgi' }, el('i', { class: 'lg n' }), 'немає'), el('span', { class: 'lgi' }, el('i', { class: 'lg f' }), 'повернутися'))), grid,
    fwd ? el('div', { class: 'mu small fwdnote' }, '→ Лише вперед: до попередніх питань повернутися не можна.') : '',
    el('button', { type: 'button', class: 'subb wide', onclick: () => askSubmit() }, 'Здати тест'));
  const foot = el('footer', { class: 'pfoot' }, prevB, gridB, nextB);
  const main = el('div', { class: 'pmain' }, lockBox, qbox);
  const wrap = el('div', { class: 'player' + (teacherPace ? ' tpace' : '') + (fwd ? ' fwd' : '') + (o.quiz ? ' quiz' : '') }, head, prog, el('div', { class: 'pbody' }, main, gridWrap), foot);
  root.textContent = ''; root.append(wrap);

  function toggleGrid(force) {
    const on = force != null ? force : !wrap.classList.contains('gopen');
    wrap.classList.toggle('gopen', on); gridB.setAttribute('aria-expanded', on);
  }
  function drawGrid() {
    grid.textContent = '';
    order.forEach((id, k) => {
      const b = el('button', {
        type: 'button', class: 'qn' + ((fwd && k < st.i) || (k !== st.i && expired(id)) ? ' past' : '') + (answered(id) ? ' a' : '') + (st.flags.has(id) ? ' f' : '') + (k === st.i ? ' cur' : '') + (st.live[id] ? ' l-' + st.live[id] : ''),
        'aria-label': 'Питання ' + (k + 1) + (answered(id) ? ', є відповідь' : ', без відповіді') + (st.flags.has(id) ? ', позначено' : ''),
        'aria-current': k === st.i ? 'step' : null, disabled: ((teacherPace || fwd) && k !== st.i) || (k !== st.i && expired(id)),
        onclick: () => { go(k); if (root.clientWidth < 900) toggleGrid(false) }
      }, String(k + 1));
      grid.append(b);
    });
    const a = order.filter(answered).length;
    progBar.firstChild.style.width = (N ? a / N * 100 : 0) + '%';
    progTxt.textContent = a + ' / ' + N;
    gridB.querySelector('.gnum').textContent = (st.i + 1) + ' / ' + N;
  }
  function drawQ() {
    const id = order[st.i], q = o.qs[id];
    qbox.textContent = '';
    if (!q) return;
    const flagB = el('button', { type: 'button', class: 'flag' + (st.flags.has(id) ? ' on' : ''), 'aria-pressed': st.flags.has(id), onclick: () => { st.flags.has(id) ? st.flags.delete(id) : st.flags.add(id); o.onFlag && o.onFlag([...st.flags]); drawQ(); drawGrid() } }, '⚑ ', st.flags.has(id) ? 'Позначено' : 'Повернутися пізніше');
    const pts = q.pts == null ? 1 : q.pts;
    qbox.append(el('div', { class: 'qtop' },
      el('span', { class: 'qno', 'aria-label': 'Питання ' + (st.i + 1) + ' з ' + N }, 'Питання ', el('b', {}, String(st.i + 1)), ' з ', el('b', {}, String(N))),
      q.t === 'poll' ? el('span', { class: 'pts' }, '📊 без оцінки') : el('span', { class: 'pts mono' }, fmtNum(pts) + ' ' + (pts === 1 ? 'бал' : pts > 1 && pts < 5 && pts % 1 === 0 ? 'бали' : 'балів')),
      limOf(id) ? qtimer : '',
      teacherPace || fwd || o.quiz ? '' : flagB));
    qbox.append(mdEl(q.t === 'calc' ? GR.calcText(q, GR.calcVals(q, o.seed)) : q.text, 'qtext'));
    if (q.img) {
      const im = el('img', { src: q.img, alt: 'Зображення до питання', class: 'qimg', loading: 'eager', draggable: 'false' });
      im.onclick = () => zoom(q.img);
      qbox.append(el('figure', { class: 'qfig' }, im, el('button', { type: 'button', class: 'g small zoomb', onclick: () => zoom(q.img) }, '🔍 Збільшити')));
    }
    if (expired(id)) qbox.append(el('div', { class: 'banner warn small' }, '⏱ Час на це питання вийшов — відповідь зафіксовано.'));
    const ro = st.locked || st.done || o.ro || expired(id) || trDone(id);
    const showKey = o.reveal && o.reveal[id] ? o.reveal[id] : trDone(id) && q.t !== 'essay' ? TR.keys[id] || null : null;
    const r = QV.render(q, {
      value: st.ans[id], seed: o.seed, shuffle: o.shuffleOpts !== false, ro, key: showKey,
      onChange: v => { st.ans[id] = v; o.onAnswer && o.onAnswer(id, v); drawGrid() }
    });
    st.rendered = r;
    qbox.append(el('div', { class: 'qctl' }, r.el));
    if (st.live[id] && !TR) qbox.append(el('div', { class: 'livefb st-' + st.live[id] }, ST_SYM[st.live[id]] + ' ' + ST_LBL[st.live[id]]));
    if (q.hq && !teacherPace) qbox.append(hintEl(id, q, ro));
    if (TR && q.t !== 'poll') qbox.append(trainEl(id, q));
    if (!teacherPace) qbox.append(el('div', { class: 'qnavd' },     // кнопки під питанням на широкому екрані (на телефоні — нижня панель)
      !fwd && st.i > 0 ? el('button', { type: 'button', class: 'g', onclick: () => go(st.i - 1) }, '← Назад') : el('span'),
      el('button', { type: 'button', onclick: () => st.i < N - 1 ? forward() : askSubmit() }, st.i < N - 1 ? 'Далі →' : 'Завершити')));
    prevB.disabled = st.i === 0 || teacherPace;
    nextB.textContent = st.i < N - 1 ? 'Далі →' : 'Завершити';
    if (teacherPace) { nextB.style.display = 'none'; prevB.style.display = 'none' }
    if (fwd) prevB.style.display = 'none';
    o.onNav && o.onNav(st.i, id);
    if (st.prevId && st.prevId !== id) report(st.prevId, true);
    st.prevId = id;
  }
  /* 💡 підказка: відкривається за підтвердженням, знижує бал питання */
  function hintEl(id, q, ro) {
    const k = q.hk == null ? 70 : +q.hk;
    if (st.hint[id] != null) return el('div', { class: 'hintbox' }, el('b', {}, '💡 Підказка'), mdEl(st.hint[id]), k < 100 ? el('div', { class: 'mu small' }, 'Це питання зараховується на ' + k + ' % балів.') : '');
    if (ro || !o.openHint) return '';
    return el('button', { type: 'button', class: 'g small hintb', onclick: async e => {
      if (!(await ask('Відкрити підказку?', k < 100 ? 'Після підказки це питання зараховується лише на ' + k + ' % балів. Скасувати це вже не можна.' : 'Підказка не знижує бал.', 'Відкрити'))) return;
      e.target.disabled = true;
      const t = await o.openHint(id).catch(() => null);
      if (t == null) { e.target.disabled = false; toast('Не вдалося відкрити підказку. Перевірте зв’язок.', 'err'); return }
      st.hint[id] = t; if (order[st.i] === id) drawQ();
    } }, '💡 Підказка' + (k < 100 ? ' (−' + (100 - k) + ' %)' : ''));
  }
  /* 🎯 тренування: перевірка відповіді одразу, пояснення, правильна відповідь після кількох невдалих спроб */
  function trainEl(id, q) {
    const rec = TR.state[id] || { n: 0 }, k = TR.keys[id] || {};
    const box = el('div', { class: 'trbox' });
    const expl = k.ex ? el('div', { class: 'expl' }, '💡 ', k.ex) : '';
    if (rec.ok && rec.last === 'seen') box.append(el('div', { class: 'trres' }, '📝 Зразок відповіді'), k.sample ? mdEl(k.sample) : el('div', { class: 'mu' }, 'Учитель не додав зразка.'), k.crit ? el('div', { class: 'mu small' }, 'На що зважати: ' + k.crit) : '', expl);
    else if (rec.ok) box.append(el('div', { class: 'trres st-ok' }, '✓ Правильно!' + (rec.n > 1 ? ' (з ' + rec.n + '-ї спроби)' : '')), expl);
    else if (rec.rv) box.append(el('div', { class: 'trres st-bad' }, '✗ Правильну відповідь показано вище (позначено зеленим).'), expl);
    else {
      const left = TR.tries ? TR.tries - rec.n : 0;
      if (rec.last) box.append(el('div', { class: 'trres st-' + rec.last }, rec.last === 'part' ? '½ Частково правильно.' : '✗ Неправильно.', TR.tries ? ' Залишилося спроб: ' + left + '.' : ' Спробуйте ще раз.'));
      box.append(el('button', { type: 'button', class: 'ok', disabled: st.locked || st.done, onclick: () => answered(id) ? check(id) : toast('Спершу дайте відповідь', 'warn') }, q.t === 'essay' ? '📝 Показати зразок' : '✔ Перевірити'));
    }
    return box;
  }
  function check(id) {
    const q = o.qs[id], k = TR.keys[id] || {}, rec = TR.state[id] = Object.assign({ n: 0 }, TR.state[id]);
    rec.n++;
    if (q.t === 'essay') { rec.ok = 1; rec.last = 'seen' }
    else {
      const f = GR.frac(q, k, st.ans[id], null, o.seed), s = GR.status(q, f, st.ans[id]);
      rec.last = s;
      if (s === 'ok') { rec.ok = 1; st.live[id] = 'ok' }
      else if (TR.tries && rec.n >= TR.tries) { rec.rv = 1; st.live[id] = 'bad' }
    }
    TR.onCheck && TR.onCheck(id, rec);
    drawQ(); drawGrid();
  }
  function go(k) {
    if (teacherPace) return;
    if (k < 0 || k >= N) return;
    if (k !== st.i && expired(order[k])) return;
    if (fwd && (k < st.i || order.slice(st.i + 1, k).some(x => !expired(x)))) return;
    st.i = k; drawQ(); drawGrid();
    qbox.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const h = qbox.querySelector('.qno'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }) }
  }
  /* перехід до наступного питання; у режимі «лише вперед» — з попередженням, якщо немає відповіді */
  let asking = false;
  async function forward() {
    if (st.i >= N - 1 || asking) return;
    if (fwd && !answered(order[st.i]) && !st.locked && !st.done && !o.ro) {
      asking = true;
      const ok = await ask('Перейти далі без відповіді?', 'Повернутися до цього питання вже не можна.', 'Далі');
      asking = false;
      if (!ok) return;
    }
    let k = st.i + 1; while (k < N - 1 && expired(order[k])) k++;
    if (reachable(k)) go(k);
  }
  function zoom(src) {
    modal('Зображення', el('div', { class: 'zoomimg' }, el('img', { src, alt: 'Зображення до питання (збільшене)' })), { cls: 'wide' });
  }
  async function askSubmit() {
    if (st.done || o.ro) return;
    const miss = order.map((id, k) => answered(id) ? null : k + 1).filter(Boolean);
    const fl = order.map((id, k) => st.flags.has(id) ? k + 1 : null).filter(Boolean);
    const body = el('div', {},
      el('p', {}, 'Після здачі змінити відповіді вже не можна.'),
      miss.length ? el('p', { class: 'banner warn' }, 'Без відповіді: ', el('b', {}, miss.join(', ')), ' (' + miss.length + ' з ' + N + ')') : el('p', { class: 'banner ok' }, 'Ви відповіли на всі питання.'),
      fl.length ? el('p', { class: 'mu' }, 'Позначені «повернутися пізніше»: ' + fl.join(', ')) : '');
    if (await ask('Здати тест?', body, 'Так, здати')) o.onSubmit && o.onSubmit('user');
  }

  /* ----- таймер ----- */
  let tmr = null, warned = 0;
  function tick() {
    const dl = o.deadline ? o.deadline() : 0;
    if (!dl) { timerEl.textContent = ''; timerEl.className = 'timer'; return }
    const left = dl - (o.now ? o.now() : Date.now());
    timerEl.textContent = '⏱ ' + fmtClock(left);
    timerEl.className = 'timer' + (left < 60000 ? ' crit' : left < 300000 ? ' low' : '');
    if (left <= 300000 && left > 240000 && warned < 1) { warned = 1; toast('Залишилося 5 хвилин', 'warn') }
    if (left <= 60000 && left > 0 && warned < 2) { warned = 2; toast('Залишилася 1 хвилина!', 'warn') }
    if (left <= 0 && !st.done && !st.locked) o.onSubmit && o.onSubmit('time');
  }
  /* облік часу на питанні й ліміт часу на питання */
  const qtimer = el('span', { class: 'qtimer mono', role: 'timer' });
  let lastT = Date.now();
  function report(id, force) {
    const sec = Math.floor(st.spent[id] || 0);
    if (o.onTime && (force || sec - (st.sent[id] || 0) >= 5) && sec !== st.sent[id]) { st.sent[id] = sec; o.onTime(id, sec) }
  }
  function track() {
    const t = Date.now(), dt = Math.min(5, (t - lastT) / 1000); lastT = t;
    if (st.done || o.ro) return;
    const id = order[st.i]; if (!id) return;
    if (document.visibilityState === 'visible' && !st.locked && !expired(id)) { const l0 = limOf(id); st.spent[id] = Math.min(l0 || 1e9, (st.spent[id] || 0) + dt) }
    report(id, false);
    const l = limOf(id);
    if (l) {
      const left = Math.max(0, l - (st.spent[id] || 0));
      qtimer.textContent = '⏱ ' + fmtClock(left * 1000); qtimer.className = 'qtimer mono' + (left <= 10 ? ' crit' : left <= 30 ? ' low' : '');
      if (left <= 0 && !st.expShown) {
        st.expShown = id; report(id, true); drawQ(); drawGrid();
        let k = st.i + 1; while (k < N && expired(order[k])) k++;
        if (k < N) { toast('Час на питання ' + (st.i + 1) + ' вийшов — переходимо далі', 'warn'); setTimeout(() => { if (order[st.i] === id && !st.done) go(k) }, 1200) }
        else toast('Час на останнє питання вийшов. Можна здавати тест.', 'warn');
      }
    }
    if (st.expShown && st.expShown !== id) st.expShown = null;
  }
  const onVis = () => { lastT = Date.now(); if (document.visibilityState !== 'visible' && order[st.i]) report(order[st.i], true) };
  document.addEventListener('visibilitychange', onVis);
  tmr = setInterval(() => { tick(); track() }, 500); tick();

  /* клавіатура: ← → між питаннями (коли фокус не в полі вводу) */
  const onKey = e => {
    if (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
    if (document.querySelector('.mback')) return;
    if (e.key === 'ArrowRight' && st.i < N - 1) forward();
    if (e.key === 'ArrowLeft' && st.i > 0 && !fwd) go(st.i - 1);
  };
  addEventListener('keydown', onKey);

  if (teacherPace) st.i = Math.max(0, Math.min(N - 1, o.curQ || 0));
  else if (o.startAt) st.i = Math.max(0, Math.min(N - 1, +o.startAt || 0));   // повернення на те саме питання після оновлення сторінки
  if (!teacherPace && expired(order[st.i])) { let k = st.i; while (k < N - 1 && expired(order[k])) k++; st.i = k }
  drawQ(); drawGrid();

  return {
    setSaved(s) { saveEl.textContent = s === 'ok' ? '✓ Збережено' : s === 'wait' ? 'Зберігаю…' : s === 'off' ? '⚠ Немає зв’язку — відповіді збережуться пізніше' : ''; saveEl.className = 'save ' + (s || '') },
    setLocked(on, msg) {
      on = !!on; if (on === st.locked && (msg || '') === lockBox.textContent) return;     // без змін — не перемальовувати (щоб не губити вибір картки чи фокус)
      st.locked = on; lockBox.style.display = on && msg ? '' : 'none'; lockBox.textContent = msg || '';
      wrap.classList.toggle('locked', on); drawQ();
    },
    setCur(k) { if (k === st.i) return; st.i = Math.max(0, Math.min(N - 1, k)); drawQ(); drawGrid() },
    setLive(map) { map = map || {}; if (JSON.stringify(map) === JSON.stringify(st.live)) return; const id = order[st.i], cur = st.live[id] !== map[id]; st.live = map; if (cur) drawQ(); drawGrid() },
    setReveal(map) { if (JSON.stringify(map || null) === JSON.stringify(o.reveal || null)) return; o.reveal = map; drawQ() },
    setAnswer(id, v) { st.ans[id] = v; if (order[st.i] === id && st.rendered) st.rendered.set(v); drawGrid() },
    trainState: () => TR ? Object.assign({}, TR.state) : null,
    hints: () => Object.assign({}, st.hint),
    answers: () => Object.assign({}, st.ans),
    cur: () => st.i,
    finish() { if (order[st.i]) report(order[st.i], true); st.done = true; clearInterval(tmr); removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onVis) },
    destroy() { clearInterval(tmr); removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onVis); root.textContent = '' },
    spent: () => Object.assign({}, st.spent),
    tick
  };
}
