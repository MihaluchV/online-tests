/* Онлайн-тести · інтерактивні типи (етап 3): класифікація, таблиця, виділення фрагментів,
   шкала/слайдер, області на зображенні, мітки на зображенні.
   Кожен тип працює мишею, пальцем і клавіатурою; де є перетягування, там є й «торкни картку → торкни місце».
   Підключається після questions.js; реєструє типи в QV.ext. */
const IX = (() => {
  const rid = () => 'x' + uid8();
  const optImg = (o, alt) => o.img ? el('img', { src: o.img, alt: alt || o.t || '', loading: 'lazy', draggable: 'false' }) : '';
  const chipBody = o => [optImg(o), o.t ? el('span', {}, o.t) : (o.img ? '' : '?')];

  /* ---------- перетягування з дотиком і автопрокручуванням ----------
     onTap() — коротке торкання/клік; onDrop(target|null) — відпущено над [data-drop] або поза ним */
  function draggable(node, { onTap, onDrop, disabled }) {
    if (disabled) return;
    node.style.touchAction = 'none';
    node.onpointerdown = e => {
      if (e.button > 0) return;
      const x0 = e.clientX, y0 = e.clientY; let ghost = null, over = null, raf = 0, lastY = y0;
      try { node.setPointerCapture(e.pointerId) } catch (_) { }
      const hit = (x, y) => { const t = document.elementFromPoint(x, y); return t && t.closest('[data-drop]') };
      const scroll = () => {
        const m = 56, v = lastY < m ? -(m - lastY) / 3 : lastY > innerHeight - m ? (lastY - innerHeight + m) / 3 : 0;
        if (v) scrollBy(0, v); raf = ghost ? requestAnimationFrame(scroll) : 0;
      };
      const move = ev => {
        lastY = ev.clientY;
        if (!ghost) {
          if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
          const r = node.getBoundingClientRect();
          ghost = node.cloneNode(true); ghost.classList.add('ghost'); ghost.removeAttribute('id');
          ghost.style.cssText = 'position:fixed;left:0;top:0;width:' + r.width + 'px;pointer-events:none;z-index:9999;margin:0';
          ghost._dx = x0 - r.left; ghost._dy = y0 - r.top;
          document.body.append(ghost); node.classList.add('dragging'); raf = requestAnimationFrame(scroll);
        }
        ghost.style.transform = 'translate(' + (ev.clientX - ghost._dx) + 'px,' + (ev.clientY - ghost._dy) + 'px) rotate(-2deg)';
        const t = hit(ev.clientX, ev.clientY);
        if (t !== over) { over && over.classList.remove('over'); over = t; over && over.classList.add('over') }
      };
      const end = (ev, cancel) => {
        node.onpointermove = node.onpointerup = node.onpointercancel = null;
        cancelAnimationFrame(raf);
        over && over.classList.remove('over');
        if (ghost) { ghost.remove(); ghost = null; node.classList.remove('dragging'); if (!cancel) onDrop(hit(ev.clientX, ev.clientY)) }
        else if (!cancel) onTap();
      };
      node.onpointermove = move; node.onpointerup = ev => end(ev, false); node.onpointercancel = ev => end(ev, true);
      e.preventDefault();
    };
    node.onclick = e => { if (e.detail === 0) onTap() };          // Enter / пробіл з клавіатури
  }

  /* ======================= 10. Класифікація ======================= */
  function cls(q, ctx) {
    let val = Object.assign({}, ctx.value || {}), pick = null;
    const cards = ctx.shuffle === false ? q.cards.slice() : shuffled(q.cards, ctx.seed + '|c|' + q.id);
    const groups = q.groups.concat(q.none ? [{ id: '_', t: 'Не належить жодній групі', none: true }] : []);
    const kg = ctx.key && ctx.key.g || null;
    const wrap = el('div', { class: 'ixcls' + (ctx.ro ? ' ro' : '') });
    const hint = el('div', { class: 'hint' }, 'Перетягніть кожну картку в потрібну групу. Або торкніться картки, а потім групи.');
    const bank = el('div', { class: 'cbank', 'data-drop': '', 'data-g': '' });
    const gbox = el('div', { class: 'cgroups' });
    const zones = {};
    groups.forEach(g => {
      const body = el('div', { class: 'cgbody' });
      const head = el('button', { type: 'button', class: 'cghead', disabled: ctx.ro, 'aria-label': 'Покласти в групу «' + g.t + '»', onclick: () => place(g.id) }, g.t);
      const z = el('div', { class: 'cgroup' + (g.none ? ' none' : ''), 'data-drop': '', 'data-g': g.id }, head, body);
      z.onclick = e => { if (pick && !e.target.closest('.chip2')) place(g.id) };
      zones[g.id] = body; gbox.append(z);
    });
    bank.onclick = e => { if (pick && !e.target.closest('.chip2')) place('') };
    const chips = {};
    cards.forEach(c => {
      const ch = el('button', { type: 'button', class: 'chip2' + (c.img ? ' wimg' : ''), 'data-id': c.id, disabled: ctx.ro }, chipBody(c));
      draggable(ch, { disabled: ctx.ro, onTap: () => { pick = pick === c.id ? null : c.id; paint() }, onDrop: t => { if (t) { pick = c.id; place(t.dataset.g || '') } } });
      chips[c.id] = ch;
    });
    function place(g) {
      if (!pick || ctx.ro) return;
      if (g) val[pick] = g; else delete val[pick];
      const was = pick; pick = null; paint(); ctx.onChange && ctx.onChange(Object.assign({}, val));
      const ch = chips[was]; if (ch) ch.focus({ preventScroll: true });
    }
    function paint() {
      let left = 0;
      cards.forEach(c => {
        const g = val[c.id], ch = chips[c.id];
        const to = g && zones[g] ? zones[g] : bank; if (ch.parentNode !== to) to.append(ch);
        if (!g || !zones[g]) left++;
        ch.classList.toggle('picked', pick === c.id); ch.setAttribute('aria-pressed', pick === c.id);
        if (kg) { ch.classList.remove('is-ok', 'is-bad'); if (g) ch.classList.add(String(kg[c.id]) === String(g) ? 'is-ok' : 'is-bad') }
      });
      bank.classList.toggle('empty', !left);
      wrap.classList.toggle('picking', !!pick);
      bank.dataset.empty = left ? '' : 'Усі картки розкладено ✓';
    }
    wrap.append(ctx.ro ? '' : hint, bank, gbox);
    if (kg) wrap.append(el('div', { class: 'keyline' }, '✓ Правильно: ' + groups.map(g => {
      const list = q.cards.filter(c => String(kg[c.id]) === g.id).map(c => c.t || '🖼');
      return list.length ? g.t + ' — ' + list.join(', ') : '';
    }).filter(Boolean).join('; ')));
    paint();
    return { el: wrap, set(v) { val = Object.assign({}, v || {}); paint() } };
  }

  /* ======================= 11. Таблиця ======================= */
  function tbl(q, ctx) {
    let val = Object.assign({}, ctx.value || {});
    const kc = ctx.key && ctx.key.c || null, cells = q.cells || {}, ctrls = {};
    const t = el('table', { class: 'itbl' });
    for (let r = 0; r < q.rows; r++) {
      const tr = el('tr');
      for (let c = 0; c < q.cols; c++) {
        const id = 'r' + r + 'c' + c, cell = cells[id] || {}, head = (q.hr && r === 0) || (q.hc && c === 0);
        const td = el(head ? 'th' : 'td', head ? { scope: q.hr && r === 0 ? 'col' : 'row' } : {});
        const name = 'рядок ' + (r + 1) + ', стовпець ' + (c + 1);
        let x = null;
        if (cell.in) {
          x = el('input', { type: 'text', class: 'tin', disabled: ctx.ro, 'aria-label': name, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', maxlength: 80, inputmode: cell.num ? 'decimal' : 'text', style: 'width:' + Math.min(16, Math.max(4, (cell.w || 5) + 2)) + 'ch' });
          x.value = val[id] == null ? '' : val[id];
          x.oninput = () => { if (x.value === '') delete val[id]; else val[id] = x.value; ctx.onChange && ctx.onChange(Object.assign({}, val)) };
        } else if (cell.sel) {
          x = el('select', { class: 'tin', disabled: ctx.ro, 'aria-label': name }, el('option', { value: '' }, '…'), (ctx.shuffle === false ? cell.sel : shuffled(cell.sel, ctx.seed + '|' + q.id + id)).map(o => el('option', { value: o }, o)));
          x.value = val[id] || '';
          x.onchange = () => { if (!x.value) delete val[id]; else val[id] = x.value; ctx.onChange && ctx.onChange(Object.assign({}, val)) };
        } else if (cell.chk) {
          x = el('button', { type: 'button', class: 'tchk', role: 'checkbox', disabled: ctx.ro, 'aria-label': name });
          x.onclick = () => { val[id] = !(val[id] === true); paintChk(x, id); ctx.onChange && ctx.onChange(Object.assign({}, val)) };
          paintChk(x, id);
        } else if (cell.s != null) td.append(cell.s);
        if (x) {
          ctrls[id] = x; td.append(x); td.classList.add('ask');
          if (kc && kc[id]) {
            const ok = GR.frac({ t: 'tbl' }, { c: { [id]: kc[id] }, cs: ctx.key.cs }, { [id]: val[id] == null ? (cell.chk ? false : '') : val[id] }) === 1;
            td.classList.add(ok ? 'is-ok' : 'is-bad');
            if (!ok) td.append(el('div', { class: 'tkey' }, '✓ ' + cellKey(kc[id])));
          }
        }
        tr.append(td);
      }
      t.append(tr);
    }
    function paintChk(x, id) { const on = val[id] === true; x.setAttribute('aria-checked', on); x.textContent = on ? '✓' : '' }
    const hint = el('div', { class: 'hint' }, 'Заповніть порожні комірки таблиці.' + (Object.values(cells).some(c => c.chk) ? ' Квадратики позначайте торканням.' : ''));
    return {
      el: el('div', {}, ctx.ro ? '' : hint, el('div', { class: 'itblw' }, t)), set(v) {
        val = Object.assign({}, v || {});
        for (const id in ctrls) { const x = ctrls[id]; if (x.classList.contains('tchk')) paintChk(x, id); else if (document.activeElement !== x) x.value = val[id] == null ? '' : val[id] }
      }
    };
  }
  const cellKey = k => 'b' in k ? (k.b ? '☑ позначити' : '☐ не позначати') : 'v' in k ? k.v : [].concat(k.a || []).join(' / ');

  /* ======================= 12. Виділення фрагментів ======================= */
  function sel(q, ctx) {
    let val = [].concat(ctx.value || []);
    const C = ctx.key ? [].concat(ctx.key.c || []) : null;
    const box = el(q.code ? 'pre' : 'div', { class: 'seltext' + (q.code ? ' code' : '') });
    const toks = [];
    (q.parts || []).forEach(p => {
      if (p.s != null) { box.append(p.s); return }
      const b = el('button', { type: 'button', class: 'tok', role: 'checkbox', 'data-id': p.id, disabled: ctx.ro }, p.t);
      b.onclick = () => { val = val.includes(p.id) ? val.filter(x => x !== p.id) : val.concat(p.id); paint(); ctx.onChange && ctx.onChange(val.slice()) };
      toks.push({ p, b }); box.append(b);
    });
    const cnt = el('span', { class: 'mu small' });
    const paint = () => {
      toks.forEach(({ p, b }) => {
        const on = val.includes(p.id); b.classList.toggle('on', on); b.setAttribute('aria-checked', on);
        if (C) { b.classList.toggle('is-key', C.includes(p.id)); b.classList.toggle('is-bad', on && !C.includes(p.id)) }
      });
      cnt.textContent = 'Виділено: ' + val.length;
    };
    paint();
    const wrap = el('div', {}, ctx.ro ? '' : el('div', { class: 'hint' }, q.hint || 'Торкніться всіх потрібних слів або фрагментів. Повторне торкання знімає виділення. ', cnt), box);
    if (C) wrap.append(el('div', { class: 'keyline' }, '✓ Правильно: ' + toks.filter(x => C.includes(x.p.id)).map(x => x.p.t).join(', ')));
    return { el: wrap, set(v) { val = [].concat(v || []); paint() } };
  }

  /* ======================= 13. Шкала / слайдер ======================= */
  const dec = s => { const t = String(s); return t.includes('.') ? t.split('.')[1].length : 0 };
  function sld(q, ctx) {
    const min = +q.min, max = +q.max, step = +q.step > 0 ? +q.step : 1, D = dec(step), unit = q.unit || '';
    const snap = x => { x = Math.min(max, Math.max(min, +x)); return +(Math.round((x - min) / step) * step + min).toFixed(D) };
    const show = x => fmtNum(x) + (unit ? ' ' + unit : '');
    let v = ctx.value, has = !GR.isEmpty('sld', v);
    let A = q.range ? (has ? [].concat(v).map(Number) : [snap(min + (max - min) * .25), snap(min + (max - min) * .75)]) : [has ? +[].concat(v)[0] : snap((min + max) / 2)];
    const track = el('div', { class: 'strack' }), fill = el('div', { class: 'sfill' }), keyBand = el('div', { class: 'skey' });
    const thumbs = A.map((_, i) => el('div', { class: 'sthumb', role: 'slider', tabindex: ctx.ro ? '-1' : '0', 'aria-valuemin': min, 'aria-valuemax': max, 'aria-label': q.range ? (i ? 'Кінець діапазону' : 'Початок діапазону') : 'Значення' }, el('span', { class: 'sbub' })));
    const nums = A.map((_, i) => el('input', { type: 'text', inputmode: 'decimal', class: 'snum', disabled: ctx.ro, 'aria-label': q.range ? (i ? 'До' : 'Від') : 'Значення числом', autocomplete: 'off' }));
    const pct = x => (max > min ? (x - min) / (max - min) * 100 : 0);
    const paint = () => {
      thumbs.forEach((t, i) => { t.style.left = pct(A[i]) + '%'; t.setAttribute('aria-valuenow', A[i]); t.setAttribute('aria-valuetext', show(A[i])); t.firstChild.textContent = show(A[i]) });
      if (q.range) { const a = Math.min(A[0], A[1]), b = Math.max(A[0], A[1]); fill.style.left = pct(a) + '%'; fill.style.width = (pct(b) - pct(a)) + '%' }
      else { fill.style.left = '0'; fill.style.width = pct(A[0]) + '%' }
      nums.forEach((n, i) => { if (document.activeElement !== n) n.value = has ? String(A[i]).replace('.', ',') : '' });
      wrap.classList.toggle('unset', !has);
    };
    const commit = () => { has = true; paint(); ctx.onChange && ctx.onChange(q.range ? A.slice() : A[0]) };
    const fromX = cx => { const r = track.getBoundingClientRect(); return snap(min + (cx - r.left) / r.width * (max - min)) };
    let active = 0;
    if (!ctx.ro) {
      track.style.touchAction = 'none';
      track.onpointerdown = e => {
        if (e.button > 0) return;
        e.preventDefault(); try { track.setPointerCapture(e.pointerId) } catch (_) { }
        const x = fromX(e.clientX);
        active = q.range ? (Math.abs(x - A[0]) <= Math.abs(x - A[1]) ? (A[0] === A[1] && x > A[0] ? 1 : 0) : 1) : 0;
        A[active] = x; paint(); thumbs[active].focus({ preventScroll: true });
        track.onpointermove = ev => { A[active] = fromX(ev.clientX); paint() };
        track.onpointerup = track.onpointercancel = () => { track.onpointermove = track.onpointerup = track.onpointercancel = null; commit() };
      };
      thumbs.forEach((t, i) => t.onkeydown = e => {
        const big = Math.max(step, (max - min) / 10);
        const d = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: big, PageDown: -big }[e.key];
        if (d != null) A[i] = snap(A[i] + d); else if (e.key === 'Home') A[i] = min; else if (e.key === 'End') A[i] = max; else return;
        e.preventDefault(); commit();
      });
      nums.forEach((n, i) => {
        const go = () => { const x = GR.num(n.value); if (isNaN(x)) { paint(); return } A[i] = snap(x); commit() };
        n.onchange = go; n.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go() } };
      });
    }
    track.append(keyBand, fill, ...thumbs);
    const ends = el('div', { class: 'sends mono' }, el('span', {}, show(min)), el('span', {}, show(max)));
    const inRow = el('div', { class: 'srow' }, q.range ? [el('span', {}, 'Від'), nums[0], el('span', {}, 'до'), nums[1]] : [el('span', {}, 'Значення'), nums[0]], unit ? el('span', { class: 'mu' }, unit) : '');
    const wrap = el('div', { class: 'ixsld' + (q.range ? ' range' : '') },
      ctx.ro ? '' : el('div', { class: 'hint' }, q.range ? 'Пересуньте обидва повзунки, щоб задати діапазон, або введіть числа.' : 'Пересуньте повзунок або введіть число.'),
      el('div', { class: 'swrap' }, track), ends, inRow);
    if (ctx.key && ctx.key.v != null) {
      const kv = [].concat(ctx.key.v).map(Number), tol = +ctx.key.tol || 0;
      const a = Math.min(...kv) - tol, b = Math.max(...kv) + tol;
      keyBand.style.display = 'block'; keyBand.style.left = pct(Math.max(min, a)) + '%'; keyBand.style.width = Math.max(.8, pct(Math.min(max, b)) - pct(Math.max(min, a))) + '%';
      wrap.append(el('div', { class: 'keyline' }, '✓ Правильно: ' + (q.range ? show(Math.min(...kv)) + ' – ' + show(Math.max(...kv)) : show(kv[0])) + (tol ? ' (± ' + fmtNum(tol) + ')' : '')));
    }
    paint();
    return { el: wrap, set(x) { if (GR.isEmpty('sld', x)) return; A = q.range ? [].concat(x).map(Number) : [+[].concat(x)[0]]; has = true; paint() } };
  }

  /* ---------- SVG-фігури у % (viewBox 0 0 100 100, розтягується разом із зображенням) ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (t, a = {}) => { const e = document.createElementNS(NS, t); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); return e };
  function shapeEl(s) {
    let e;
    if (s.sh === 'r') e = svg('rect', { x: s.x, y: s.y, width: s.w, height: s.h, rx: .6 });
    else if (s.sh === 'e') e = svg('ellipse', { cx: s.x, cy: s.y, rx: s.rx, ry: s.ry });
    else e = svg('polygon', { points: [].concat(s.pts || []).map(p => p[0] + ',' + p[1]).join(' ') });
    e.setAttribute('vector-effect', 'non-scaling-stroke');
    return e;
  }
  const center = s => s.sh === 'r' ? [s.x + s.w / 2, s.y + s.h / 2] : s.sh === 'e' ? [s.x, s.y] : (P => [P.reduce((a, p) => a + +p[0], 0) / P.length, P.reduce((a, p) => a + +p[1], 0) / P.length])([].concat(s.pts || [[0, 0]]));
  function picBox(src, alt) {
    const img = el('img', { src, alt: alt || 'Зображення', draggable: 'false' });
    const box = el('div', { class: 'ipic' }, img);
    const ov = svg('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', class: 'iov' });
    box.append(ov);
    return { box, img, ov };
  }
  const ptFrom = (img, e) => { const r = img.getBoundingClientRect(); return [Math.round(Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100)) * 10) / 10, Math.round(Math.min(100, Math.max(0, (e.clientY - r.top) / r.height * 100)) * 10) / 10] };

  /* ======================= 14. Область на зображенні ======================= */
  function area(q, ctx) {
    if (q.mode === 'pin') return pins(q, ctx);
    let val = [].concat(ctx.value || []);
    const C = ctx.key ? [].concat(ctx.key.c || []) : null;
    const { box, ov } = picBox(q.pic, 'Зображення з областями');
    const items = (q.regs || []).map((s, i) => {
      const g = shapeEl(s); g.classList.add('reg');
      g.setAttribute('tabindex', ctx.ro ? '-1' : '0'); g.setAttribute('role', q.one ? 'radio' : 'checkbox'); g.setAttribute('aria-label', s.n || 'Область ' + (i + 1));
      const tog = () => { if (ctx.ro) return; val = q.one ? (val.includes(s.id) ? [] : [s.id]) : (val.includes(s.id) ? val.filter(x => x !== s.id) : val.concat(s.id)); paint(); ctx.onChange && ctx.onChange(val.slice()) };
      g.addEventListener('click', tog);
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog() } });
      ov.append(g);
      return { s, g };
    });
    const paint = () => items.forEach(({ s, g }) => {
      const on = val.includes(s.id); g.classList.toggle('on', on); g.setAttribute('aria-checked', on);
      if (C) { g.classList.toggle('is-key', C.includes(s.id)); g.classList.toggle('is-bad', on && !C.includes(s.id)) }
    });
    paint();
    const wrap = el('div', {}, ctx.ro ? '' : el('div', { class: 'hint' }, q.one ? 'Торкніться потрібної області на зображенні.' : 'Торкніться всіх потрібних областей на зображенні. Повторне торкання знімає позначку.'), box);
    if (C) wrap.append(el('div', { class: 'keyline' }, '✓ Правильні області підсвічено зеленим.'));
    return { el: wrap, set(v) { val = [].concat(v || []); paint() } };
  }
  /* режим «позначка»: межі областей приховані, учень ставить позначки 📍 */
  function pins(q, ctx) {
    let val = [].concat(ctx.value || []).map(p => [].concat(p).map(Number));
    const max = Math.max(1, +q.max || 1);
    const { box, img, ov } = picBox(q.pic, 'Зображення для позначок');
    const layer = el('div', { class: 'pins' }); box.append(layer);
    const cnt = el('span', { class: 'mu small' });
    const clr = el('button', { type: 'button', class: 'g small', disabled: ctx.ro, onclick: () => { val = []; paint(); emit() } }, '✕ Прибрати всі');
    const cur = el('div', { class: 'pcur', 'aria-hidden': 'true' }); let cp = [50, 50];
    const emit = () => ctx.onChange && ctx.onChange(val.map(p => p.slice()));
    const R = ctx.key && ctx.key.r ? [].concat(ctx.key.r) : null;
    if (R) R.forEach(s => { const g = shapeEl(s); g.classList.add('reg', 'is-key', 'keyonly'); ov.append(g) });
    const paint = () => {
      layer.textContent = '';
      val.forEach((p, i) => {
        const okp = R ? R.some(s => GR.inShape(p, s)) : null;
        const pin = el('button', { type: 'button', class: 'pin' + (okp === true ? ' is-ok' : okp === false ? ' is-bad' : ''), style: { left: p[0] + '%', top: p[1] + '%' }, disabled: ctx.ro, 'aria-label': 'Позначка ' + (i + 1) + ' — прибрати' }, el('span', {}, String(i + 1)));
        if (!ctx.ro) {   // коротке торкання — прибрати; перетягування — пересунути
          pin.style.touchAction = 'none';
          pin.onpointerdown = e => {
            if (e.button > 0) return;
            e.preventDefault(); e.stopPropagation(); try { pin.setPointerCapture(e.pointerId) } catch (_) { }
            let moved = false;
            pin.onpointermove = ev => { if (moved || Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) >= 6) { moved = true; val[i] = ptFrom(img, ev); pin.style.left = val[i][0] + '%'; pin.style.top = val[i][1] + '%' } };
            pin.onpointerup = () => { pin.onpointermove = pin.onpointerup = pin.onpointercancel = null; if (!moved) val.splice(i, 1); paint(); emit() };
            pin.onpointercancel = () => { pin.onpointermove = pin.onpointerup = pin.onpointercancel = null; paint() };
          };
          pin.onclick = e => { e.stopPropagation(); if (e.detail === 0) { val.splice(i, 1); paint(); emit(); box.focus() } };
        }
        layer.append(pin);
      });
      cnt.textContent = 'Позначок: ' + val.length + ' з ' + max;
      box.classList.toggle('full', val.length >= max);
    };
    if (!ctx.ro) {
      img.onclick = e => {
        if (val.length >= max) { toast('Можна поставити не більше ' + max + ' ' + (max === 1 ? 'позначки' : 'позначок') + '. Торкніться зайвої, щоб прибрати.'); return }
        val.push(ptFrom(img, e)); paint(); emit();
      };
      // клавіатура: стрілки водять приціл, Enter ставить позначку
      box.tabIndex = 0; box.setAttribute('role', 'application'); box.setAttribute('aria-label', 'Зображення: стрілки рухають приціл, Enter ставить позначку');
      box.append(cur);
      const mvc = () => { cur.style.left = cp[0] + '%'; cur.style.top = cp[1] + '%' };
      box.onfocus = () => { let kv = false; try { kv = box.matches(':focus-visible') } catch (_) { } if (kv) { box.classList.add('kbd'); mvc() } }; box.onblur = () => box.classList.remove('kbd');
      box.onkeydown = e => {
        if (e.target !== box) return;
        const s = e.shiftKey ? .5 : 2, d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
        if (d) { e.preventDefault(); cp = [Math.min(100, Math.max(0, cp[0] + d[0])), Math.min(100, Math.max(0, cp[1] + d[1]))]; mvc(); return }
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (val.length < max) { val.push(cp.map(x => Math.round(x * 10) / 10)); paint(); emit() } }
      };
    }
    paint();
    const wrap = el('div', {}, ctx.ro ? '' : el('div', { class: 'hint' }, 'Торкніться на зображенні ' + (max === 1 ? 'потрібного місця' : 'потрібних місць') + ', щоб поставити позначку. Позначку можна пересунути або торкнутися, щоб прибрати.'), box, ctx.ro ? '' : el('div', { class: 'row', style: { marginTop: '8px' } }, cnt, el('div', { class: 'grow' }), clr));
    if (R) wrap.append(el('div', { class: 'keyline' }, '✓ Правильні місця обведено зеленим.'));
    return { el: wrap, set(v) { val = [].concat(v || []).map(p => [].concat(p).map(Number)); paint() } };
  }

  /* ======================= 15. Мітки на зображенні ======================= */
  function lbl(q, ctx) {
    let val = Object.assign({}, ctx.value || {}), pick = null;
    const labels = ctx.shuffle === false ? q.labels.slice() : shuffled(q.labels, ctx.seed + '|l|' + q.id);
    const kz = ctx.key && ctx.key.z || null;
    const { box } = picBox(q.pic, 'Зображення з зонами для міток');
    const bank = el('div', { class: 'cbank lbank', 'data-drop': '', 'data-z': '' });
    const wrap = el('div', { class: 'ixlbl' + (ctx.ro ? ' ro' : '') });
    const zones = {};
    (q.zones || []).forEach((z, i) => {
      const b = el('div', { class: 'zone', 'data-drop': '', 'data-z': z.id, style: { left: z.x + '%', top: z.y + '%', width: z.w + '%', height: z.h + '%' } },
        el('span', { class: 'znum' }, String(i + 1)));
      const tgt = el('button', { type: 'button', class: 'ztap', disabled: ctx.ro, 'aria-label': 'Зона ' + (i + 1) }, '');
      tgt.onclick = () => { if (pick) place(z.id) };
      b.append(tgt);
      zones[z.id] = b; box.append(b);
    });
    bank.onclick = e => { if (pick && !e.target.closest('.chip2')) place('') };
    const lab = l => l.t;
    const chips = {};
    labels.forEach(l => {
      const ch = el('button', { type: 'button', class: 'chip2', 'data-id': l.id, disabled: ctx.ro }, lab(l));
      draggable(ch, { disabled: ctx.ro, onTap: () => { pick = pick === l.id ? null : l.id; paint() }, onDrop: t => { if (t) { pick = l.id; place(t.dataset.z || '') } } });
      chips[l.id] = ch;
    });
    function place(z) {
      if (!pick || ctx.ro) return;
      for (const k in val) if (val[k] === pick) delete val[k];            // мітка була в іншій зоні
      if (z) val[z] = pick;                                               // попередня мітка зони повертається до набору
      const was = pick; pick = null; paint(); ctx.onChange && ctx.onChange(Object.assign({}, val));
      chips[was] && chips[was].focus({ preventScroll: true });
    }
    function paint() {
      const placed = {}; for (const z in val) placed[val[z]] = z;
      labels.forEach(l => {
        const ch = chips[l.id], z = placed[l.id];
        const to = z && zones[z] ? zones[z] : bank; if (ch.parentNode !== to) to.append(ch);
        ch.classList.toggle('picked', pick === l.id); ch.setAttribute('aria-pressed', pick === l.id);
      });
      for (const z in zones) {
        zones[z].classList.toggle('filled', !!val[z]);
        if (kz) { zones[z].classList.remove('is-ok', 'is-bad'); zones[z].classList.add(GR.frac({ t: 'lbl', labels: q.labels }, { z: { [z]: kz[z] } }, { [z]: val[z] }) === 1 ? 'is-ok' : 'is-bad') }
      }
      wrap.classList.toggle('picking', !!pick);
      bank.dataset.empty = 'Усі мітки розміщено ✓';
      bank.classList.toggle('empty', !labels.some(l => !placed[l.id]));
    }
    wrap.append(ctx.ro ? '' : el('div', { class: 'hint' }, 'Перетягніть мітки на пронумеровані зони зображення. Або торкніться мітки, а потім зони.'), box, bank);
    if (kz) wrap.append(el('div', { class: 'keyline' }, '✓ Правильно: ' + (q.zones || []).map((z, i) => (i + 1) + ' — ' + ((q.labels.find(l => l.id === kz[z.id]) || {}).t || '?')).join('; ')));
    paint();
    return { el: wrap, set(v) { val = Object.assign({}, v || {}); paint() } };
  }

  /* ======================= 16. Обчислювана задача ======================= */
  function calc(q, ctx) {
    const inp = el('input', { type: 'text', inputmode: 'decimal', class: 'snum calcin', disabled: ctx.ro, autocomplete: 'off', 'aria-label': 'Відповідь числом', placeholder: 'число' });
    inp.value = ctx.value == null ? '' : String(ctx.value).replace('.', ',');
    const err = el('span', { class: 'mu small' });
    const emit = () => { const t = inp.value.trim(); err.textContent = t && isNaN(GR.num(t)) ? 'Введіть число (дробову частину — через кому)' : ''; ctx.onChange && ctx.onChange(t === '' ? null : t) };
    inp.oninput = emit;
    const wrap = el('div', { class: 'ixcalc' }, el('div', { class: 'srow' }, el('span', {}, 'Відповідь:'), inp, q.unit ? el('span', { class: 'mu' }, q.unit) : '', err),
      q.dp != null && q.dp !== '' && !ctx.ro ? el('div', { class: 'mu small', style: { marginTop: '6px' } }, +q.dp ? 'Округліть до ' + q.dp + ' ' + (+q.dp === 1 ? 'знака' : 'знаків') + ' після коми.' : 'Відповідь — ціле число (округліть).') : '');
    if (ctx.key && ctx.key.f) {
      let c = null; try { c = GR.calcAnswer(ctx.key, GR.calcVals(q, ctx.seed)) } catch (e) { }
      wrap.append(el('div', { class: 'keyline' }, '✓ Правильно: ' + (c == null ? '?' : String(c).replace('.', ',')) + (q.unit ? ' ' + q.unit : '')));
    }
    return { el: wrap, set(v) { if (document.activeElement !== inp) inp.value = v == null ? '' : String(v).replace('.', ',') } };
  }

  /* ---------- відповідь і ключ текстом (кабінет, журнал, перегляд учнем) ---------- */
  const cellName = (q, id) => { const m = /^r(\d+)c(\d+)$/.exec(id) || [0, 0, 0], r = +m[1], c = +m[2], cl = q.cells || {}; const ch = q.hr && cl['r0c' + c] && cl['r0c' + c].s, rh = q.hc && cl['r' + r + 'c0'] && cl['r' + r + 'c0'].s; return (rh || 'Р' + (r + 1)) + ' × ' + (ch || 'К' + (c + 1)) };
  const show = (q, x) => fmtNum(+x) + (q.unit ? ' ' + q.unit : '');
  function ansText(q, v) {
    switch (q.t) {
      case 'cls': {
        const G = q.groups.concat(q.none ? [{ id: '_', t: 'Не належить' }] : []);
        const out = G.map(g => { const l = q.cards.filter(c => v[c.id] === g.id).map(c => c.t || '🖼'); return l.length ? g.t + ': ' + l.join(', ') : '' }).filter(Boolean);
        const rest = q.cards.filter(c => !v[c.id]).length; if (rest) out.push('не розкладено: ' + rest);
        return out.join('; ');
      }
      case 'tbl': return Object.keys(q.cells || {}).filter(id => { const c = q.cells[id]; return c.in || c.sel || c.chk }).map(id => cellName(q, id) + ': ' + (q.cells[id].chk ? (v[id] === true ? '☑' : '☐') : (v[id] == null || v[id] === '' ? '—' : v[id]))).join('; ');
      case 'sel': return [].concat(v).map(id => ((q.parts || []).find(p => p.id === id) || {}).t || '?').join(', ');
      case 'sld': return q.range ? [].concat(v).map(Number).sort((a, b) => a - b).map(x => show(q, x)).join(' – ') : show(q, [].concat(v)[0]);
      case 'area': if (q.mode === 'pin') { const n = [].concat(v).length; return '📍 ' + n + ' ' + (n === 1 ? 'позначка' : n < 5 ? 'позначки' : 'позначок') }
        return [].concat(v).map(id => { const i = (q.regs || []).findIndex(r => r.id === id); return i < 0 ? '?' : ((q.regs[i].n) || 'Область ' + (i + 1)) }).join(', ');
      case 'lbl': return (q.zones || []).map((z, i) => (i + 1) + ': ' + ((q.labels.find(l => l.id === v[z.id]) || {}).t || '—')).join('; ');
      case 'calc': return String(v).replace('.', ',') + (q.unit ? ' ' + q.unit : '');
    }
    return null;
  }
  function keyText(q, k, seed) {
    switch (q.t) {
      case 'cls': return ansText(q, k.g || {});
      case 'tbl': return Object.keys(k.c || {}).map(id => cellName(q, id) + ': ' + cellKey(k.c[id])).join('; ');
      case 'sel': return ansText(q, k.c || []);
      case 'sld': return (k.v == null ? '?' : ansText(q, k.v)) + (k.tol ? ' (± ' + fmtNum(k.tol) + ')' : '');
      case 'area': return q.mode === 'pin' ? [].concat(k.r || []).map((r, i) => r.n || 'Місце ' + (i + 1)).join(', ') : ansText(q, k.c || []);
      case 'lbl': return ansText(q, k.z || {});
      case 'calc': {
        let c = null; if (seed != null) try { c = GR.calcAnswer(k, GR.calcVals(q, seed)) } catch (e) { }
        const vals = seed != null ? GR.calcVals(q, seed) : null;
        return (c != null ? String(c).replace('.', ',') + (q.unit ? ' ' + q.unit : '') + ' · ' : '') + 'формула ' + k.f + (vals ? ' при ' + Object.keys(vals).map(n => n + ' = ' + fmtNum(vals[n])).join(', ') : '') + (k.tol ? ' (± ' + fmtNum(k.tol) + ')' : '');
      }
    }
    return null;
  }
  /* поелементна правильність для статистики: [{n: назва, ok}] */
  function items(q, k, v) {
    v = v || {}; k = k || {};
    switch (q.t) {
      case 'cls': return q.cards.map(c => ({ n: c.t || '🖼', ok: v[c.id] != null && String(v[c.id]) === String((k.g || {})[c.id]) }));
      case 'tbl': return Object.keys(k.c || {}).map(id => ({ n: cellName(q, id), ok: GR.frac({ t: 'tbl' }, { c: { [id]: k.c[id] }, cs: k.cs }, { [id]: v[id] == null ? (k.c[id] && 'b' in k.c[id] ? false : '') : v[id] }) === 1 }));
      case 'lbl': return (q.zones || []).map((z, i) => ({ n: 'Зона ' + (i + 1) + ' (' + ((q.labels.find(l => l.id === (k.z || {})[z.id]) || {}).t || '?') + ')', ok: GR.frac({ t: 'lbl', labels: q.labels }, { z: { [z.id]: (k.z || {})[z.id] } }, { [z.id]: v[z.id] }) === 1 }));
    }
    return null;
  }
  /* варіанти для підрахунку «хто що обрав» (як у типах з вибором) */
  function choices(q, k) {
    if (q.t === 'sel') {
      const T = (q.parts || []).filter(p => p.id), seen = {}, tot = {};
      T.forEach(p => tot[p.t] = (tot[p.t] || 0) + 1);
      return { opts: T.map(p => { seen[p.t] = (seen[p.t] || 0) + 1; return { id: p.id, t: tot[p.t] > 1 ? p.t + ' (' + seen[p.t] + '-е)' : p.t } }), C: [].concat(k.c || []) };
    }
    if (q.t === 'area' && q.mode !== 'pin') return { opts: (q.regs || []).map((r, i) => ({ id: r.id, t: r.n || 'Область ' + (i + 1) })), C: [].concat(k.c || []) };
    return null;
  }
  /* теплова карта позначок класу (режим «позначка») */
  function heat(q, k, answers) {
    const { box, ov } = picBox(q.pic, 'Позначки класу');
    const R = [].concat(k.r || []);
    R.forEach(s => { const g = shapeEl(s); g.classList.add('reg', 'is-key', 'keyonly'); ov.append(g) });
    const layer = el('div', { class: 'pins' }); box.append(layer);
    let n = 0, hit = 0;
    answers.forEach(v => [].concat(v || []).forEach(p => { p = [].concat(p).map(Number); const ok = R.some(s => GR.inShape(p, s)); n++; if (ok) hit++; layer.append(el('span', { class: 'hdot ' + (ok ? 'is-ok' : 'is-bad'), style: { left: p[0] + '%', top: p[1] + '%' } })) }));
    return el('div', {}, box, el('div', { class: 'mu small', style: { marginTop: '6px' } }, 'Позначок: ' + n + ' · у правильних місцях: ' + hit + ' (зелені)'));
  }

  const render = { cls, tbl, sel, sld, area, lbl, calc };
  return { render, ansText, keyText, items, choices, heat, draggable, picBox, shapeEl, center, svg, ptFrom };
})();
