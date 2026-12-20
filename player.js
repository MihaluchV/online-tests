/* Онлайн-тести · екран проходження тесту (учень і «Пройти як учень» у редакторі).
   Не знає про Firebase: усе спілкування через колбеки opts. */
function Player(root, o) {
  const st = {
    i: 0, ans: Object.assign({}, o.answers || {}), flags: new Set(o.flags || []), locked: false, done: false, live: {}, rendered: null, curQ: o.curQ
  };
  const order = o.order.slice();
  const N = order.length;
  const teacherPace = o.pace === 'teacher';
  const fwd = !teacherPace && o.back === false;           // «лише вперед»: повертатися до попередніх питань не можна
  const answered = id => !GR.isEmpty(o.qs[id].t, st.ans[id]);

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
  const wrap = el('div', { class: 'player' + (teacherPace ? ' tpace' : '') + (fwd ? ' fwd' : '') }, head, prog, el('div', { class: 'pbody' }, main, gridWrap), foot);
  root.textContent = ''; root.append(wrap);

  function toggleGrid(force) {
    const on = force != null ? force : !wrap.classList.contains('gopen');
    wrap.classList.toggle('gopen', on); gridB.setAttribute('aria-expanded', on);
  }
  function drawGrid() {
    grid.textContent = '';
    order.forEach((id, k) => {
      const b = el('button', {
        type: 'button', class: 'qn' + (fwd && k < st.i ? ' past' : '') + (answered(id) ? ' a' : '') + (st.flags.has(id) ? ' f' : '') + (k === st.i ? ' cur' : '') + (st.live[id] ? ' l-' + st.live[id] : ''),
        'aria-label': 'Питання ' + (k + 1) + (answered(id) ? ', є відповідь' : ', без відповіді') + (st.flags.has(id) ? ', позначено' : ''),
        'aria-current': k === st.i ? 'step' : null, disabled: (teacherPace || fwd) && k !== st.i,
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
      el('span', { class: 'pts mono' }, fmtNum(pts) + ' ' + (pts === 1 ? 'бал' : pts > 1 && pts < 5 && pts % 1 === 0 ? 'бали' : 'балів')),
      teacherPace || fwd ? '' : flagB));
    qbox.append(mdEl(q.t === 'calc' ? GR.calcText(q, GR.calcVals(q, o.seed)) : q.text, 'qtext'));
    if (q.img) {
      const im = el('img', { src: q.img, alt: 'Зображення до питання', class: 'qimg', loading: 'eager', draggable: 'false' });
      im.onclick = () => zoom(q.img);
      qbox.append(el('figure', { class: 'qfig' }, im, el('button', { type: 'button', class: 'g small zoomb', onclick: () => zoom(q.img) }, '🔍 Збільшити')));
    }
    const ro = st.locked || st.done || o.ro;
    const r = QV.render(q, {
      value: st.ans[id], seed: o.seed, shuffle: o.shuffleOpts !== false, ro, key: o.reveal && o.reveal[id] ? o.reveal[id] : null,
      onChange: v => { st.ans[id] = v; o.onAnswer && o.onAnswer(id, v); drawGrid() }
    });
    st.rendered = r;
    qbox.append(el('div', { class: 'qctl' }, r.el));
    if (st.live[id]) qbox.append(el('div', { class: 'livefb st-' + st.live[id] }, ST_SYM[st.live[id]] + ' ' + ST_LBL[st.live[id]]));
    if (!teacherPace) qbox.append(el('div', { class: 'qnavd' },     // кнопки під питанням на широкому екрані (на телефоні — нижня панель)
      !fwd && st.i > 0 ? el('button', { type: 'button', class: 'g', onclick: () => go(st.i - 1) }, '← Назад') : el('span'),
      el('button', { type: 'button', onclick: () => st.i < N - 1 ? forward() : askSubmit() }, st.i < N - 1 ? 'Далі →' : 'Завершити')));
    prevB.disabled = st.i === 0 || teacherPace;
    nextB.textContent = st.i < N - 1 ? 'Далі →' : 'Завершити';
    if (teacherPace) { nextB.style.display = 'none'; prevB.style.display = 'none' }
    if (fwd) prevB.style.display = 'none';
    o.onNav && o.onNav(st.i, id);
  }
  function go(k) {
    if (teacherPace) return;
    if (k < 0 || k >= N) return;
    if (fwd && (k < st.i || k > st.i + 1)) return;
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
    go(st.i + 1);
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
  tmr = setInterval(tick, 500); tick();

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
  drawQ(); drawGrid();

  return {
    setSaved(s) { saveEl.textContent = s === 'ok' ? '✓ Збережено' : s === 'wait' ? 'Зберігаю…' : s === 'off' ? '⚠ Немає зв’язку — відповіді збережуться пізніше' : ''; saveEl.className = 'save ' + (s || '') },
    setLocked(on, msg) {
      st.locked = on; lockBox.style.display = on ? '' : 'none'; lockBox.textContent = msg || '';
      wrap.classList.toggle('locked', on); drawQ();
    },
    setCur(k) { if (k === st.i) return; st.i = Math.max(0, Math.min(N - 1, k)); drawQ(); drawGrid() },
    setLive(map) { st.live = map || {}; drawQ(); drawGrid() },
    setReveal(map) { o.reveal = map; drawQ() },
    setAnswer(id, v) { st.ans[id] = v; if (order[st.i] === id && st.rendered) st.rendered.set(v); drawGrid() },
    answers: () => Object.assign({}, st.ans),
    cur: () => st.i,
    finish() { st.done = true; clearInterval(tmr); removeEventListener('keydown', onKey) },
    destroy() { clearInterval(tmr); removeEventListener('keydown', onKey); root.textContent = '' },
    tick
  };
}
