/* Онлайн-тести · типи питань: як їх бачить і заповнює учень, як показати відповідь текстом.
   QV.render(q, ctx) → {el, set(v)}; ctx: {value, onChange(v), seed, shuffle, ro, key, res} */
const QV = (() => {
  const optLabel = (o, i) => el('span', { class: 'olab' }, o.img ? el('img', { src: o.img, alt: o.t || ('Варіант ' + (i + 1)), loading: 'lazy', draggable: 'false' }) : '', o.t ? el('span', { class: 'otxt', html: md(o.t).replace(/^<p>|<\/p>$/g, '') }) : '');
  const ordOpts = (q, ctx) => ctx.shuffle === false || q.fix ? q.opts.slice() : shuffled(q.opts, ctx.seed + '|' + q.id);
  const keyIds = k => (k && k.c) ? [].concat(k.c) : [];

  function choice(q, ctx, multi, grid) {
    let val = multi ? [].concat(ctx.value || []) : ctx.value;
    const name = 'q_' + q.id + '_' + uid8(), C = keyIds(ctx.key);
    const box = el('div', { class: 'opts' + (grid ? ' grid' : ''), role: multi ? 'group' : 'radiogroup' });
    const items = ordOpts(q, ctx).map((o, i) => {
      const inp = el('input', { type: multi ? 'checkbox' : 'radio', name, value: o.id, disabled: ctx.ro });
      const lab = el('label', { class: 'opt' }, inp, el('span', { class: 'mark', 'aria-hidden': 'true' }), optLabel(o, i));
      inp.onchange = () => {
        if (multi) { val = items.filter(x => x.inp.checked).map(x => x.o.id) } else val = o.id;
        paint(); ctx.onChange && ctx.onChange(multi ? val.slice() : val);
      };
      if (ctx.key) lab.classList.add(C.includes(o.id) ? 'is-key' : 'not-key');
      box.append(lab);
      return { o, inp, lab };
    });
    const paint = () => items.forEach(x => { const on = multi ? val.includes(x.o.id) : val === x.o.id; x.inp.checked = on; x.lab.classList.toggle('on', on) });
    paint();
    const wrap = el('div', {}, multi ? el('div', { class: 'hint' }, 'Оберіть усі правильні варіанти') : '', box);
    return { el: wrap, set(v) { val = multi ? [].concat(v || []) : v; paint() } };
  }

  function tf(q, ctx) {
    let val = ctx.value;
    const L = q.lbl === 'tf' ? ['Правда', 'Хибність'] : ['Так', 'Ні'];
    const b1 = el('button', { type: 'button', class: 'tfb', disabled: ctx.ro }, '✓ ' + L[0]), b2 = el('button', { type: 'button', class: 'tfb', disabled: ctx.ro }, '✗ ' + L[1]);
    const paint = () => { b1.classList.toggle('on', val === true); b2.classList.toggle('on', val === false); b1.setAttribute('aria-pressed', val === true); b2.setAttribute('aria-pressed', val === false) };
    b1.onclick = () => { val = true; paint(); ctx.onChange && ctx.onChange(true) };
    b2.onclick = () => { val = false; paint(); ctx.onChange && ctx.onChange(false) };
    if (ctx.key) (ctx.key.v ? b1 : b2).classList.add('is-key');
    paint();
    return { el: el('div', { class: 'tfrow' }, b1, b2), set(v) { val = v; paint() } };
  }

  function short(q, ctx) {
    const inp = el('input', {
      type: 'text', class: 'ans', value: ctx.value || '', disabled: ctx.ro, placeholder: q.num ? 'Число' : 'Ваша відповідь',
      inputmode: q.num ? 'decimal' : 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', maxlength: 300
    });
    inp.oninput = () => ctx.onChange && ctx.onChange(inp.value);
    return { el: el('div', { class: 'shortw' }, inp), set(v) { if (document.activeElement !== inp) inp.value = v || '' } };
  }

  function essay(q, ctx) {
    const ta = el('textarea', { class: 'ans', rows: 7, disabled: ctx.ro, placeholder: 'Напишіть відповідь…', maxlength: 5000, spellcheck: 'true' });
    ta.value = ctx.value || '';
    const cnt = el('div', { class: 'mu small right' });
    const upd = () => { const w = ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0; cnt.textContent = w + ' сл. · ' + ta.value.length + ' / 5000' };
    ta.oninput = () => { upd(); ctx.onChange && ctx.onChange(ta.value) };
    upd();
    return { el: el('div', {}, ta, cnt), set(v) { if (document.activeElement !== ta) { ta.value = v || ''; upd() } } };
  }

  function match(q, ctx) {
    let val = Object.assign({}, ctx.value || {});
    const right = ctx.shuffle === false ? q.right.slice() : shuffled(q.right, ctx.seed + '|r|' + q.id);
    const left = ctx.shuffle === false || q.fix ? q.left.slice() : shuffled(q.left, ctx.seed + '|l|' + q.id);
    const km = ctx.key && ctx.key.m || null;
    const rows = left.map(l => {
      const s = el('select', { disabled: ctx.ro, 'aria-label': 'Відповідність для: ' + (l.t || '') }, el('option', { value: '' }, '— оберіть —'),
        right.map(r => el('option', { value: r.id }, r.t)));
      s.value = val[l.id] || '';
      s.onchange = () => { if (s.value) val[l.id] = s.value; else delete val[l.id]; row.classList.toggle('on', !!s.value); ctx.onChange && ctx.onChange(Object.assign({}, val)) };
      const row = el('div', { class: 'mrow' + (s.value ? ' on' : '') }, el('div', { class: 'ml' }, optLabel(l, 0)), el('div', { class: 'marrow', 'aria-hidden': 'true' }, '→'), el('div', { class: 'mr' }, s));
      if (km) { const r = q.right.find(x => x.id === km[l.id]); row.append(el('div', { class: 'keyline' }, '✓ ' + (r ? r.t : '—'))) }
      return { l, s, row };
    });
    return { el: el('div', { class: 'match' }, rows.map(r => r.row)), set(v) { val = Object.assign({}, v || {}); rows.forEach(r => { r.s.value = val[r.l.id] || ''; r.row.classList.toggle('on', !!r.s.value) }) } };
  }

  /* послідовність: стрілки ↑↓ (надійно всюди) + перетягування за ручку (миша, палець, стилус) */
  function order(q, ctx) {
    let cur = Array.isArray(ctx.value) && ctx.value.length ? ctx.value.slice() : null;
    const base = () => {
      const ids = q.items.map(x => x.id);
      for (let t = 0; t < 6; t++) { const s = shuffled(ids, ctx.seed + '|o|' + q.id + '|' + t); if (s.join() !== ids.join() || ids.length < 2) return s }
      return ids.slice().reverse();
    };
    let view = cur ? cur.slice() : base();
    const list = el('ol', { class: 'olist' });
    const confirmB = el('button', { type: 'button', class: 'g small', disabled: ctx.ro }, '✓ Залишити такий порядок');
    const note = el('div', { class: 'hint' }, 'Розташуйте у правильному порядку: перетягніть за ⋮⋮ або користуйтеся стрілками.');
    const commit = () => { cur = view.slice(); confirmB.style.display = 'none'; ctx.onChange && ctx.onChange(cur.slice()) };
    confirmB.onclick = commit;
    const mv = (i, d) => { const j = i + d; if (j < 0 || j >= view.length) return;[view[i], view[j]] = [view[j], view[i]]; draw(); commit(); const b = list.children[j] && list.children[j].querySelector(d < 0 ? '.up' : '.dn'); if (b && !b.disabled) b.focus() };
    const draw = () => {
      list.textContent = '';
      view.forEach((id, i) => {
        const it = q.items.find(x => x.id === id) || { t: '?' };
        const li = el('li', { class: 'oitem', 'data-id': id },
          el('span', { class: 'handle', 'aria-hidden': 'true' }, '⋮⋮'),
          el('span', { class: 'onum' }, (i + 1) + '.'), el('span', { class: 'otext' }, optLabel(it, i)),
          el('span', { class: 'obtns' },
            el('button', { type: 'button', class: 'ib up', 'aria-label': 'Вище', disabled: ctx.ro || i === 0, onclick: () => mv(i, -1) }, '▲'),
            el('button', { type: 'button', class: 'ib dn', 'aria-label': 'Нижче', disabled: ctx.ro || i === view.length - 1, onclick: () => mv(i, 1) }, '▼')));
        if (!ctx.ro) dragify(li, li.querySelector('.handle'));
        list.append(li);
      });
      confirmB.style.display = cur || ctx.ro ? 'none' : '';
    };
    const dragify = (li, h) => {
      h.style.touchAction = 'none';
      h.onpointerdown = e => {
        e.preventDefault(); h.setPointerCapture(e.pointerId);
        const r0 = li.getBoundingClientRect(), y0 = e.clientY; li.classList.add('drag');
        let idx = [...list.children].indexOf(li);
        const move = ev => {
          li.style.transform = 'translateY(' + (ev.clientY - y0) + 'px)';
          const mid = r0.top + r0.height / 2 + (ev.clientY - y0);
          const sib = [...list.children].filter(x => x !== li);
          let ni = sib.findIndex(x => { const b = x.getBoundingClientRect(); return mid < b.top + b.height / 2 });
          if (ni < 0) ni = sib.length;
          sib.forEach((x, k) => x.style.transform = k >= ni && k < idx ? 'translateY(' + r0.height + 'px)' : k < ni && k >= idx ? 'translateY(' + (-r0.height) + 'px)' : '');
          li._ni = ni;
        };
        const up = () => {
          h.onpointermove = h.onpointerup = h.onpointercancel = null; li.classList.remove('drag');
          [...list.children].forEach(x => x.style.transform = '');
          if (li._ni != null && li._ni !== idx) { const id = view.splice(idx, 1)[0]; view.splice(li._ni, 0, id); draw(); commit() }
          li._ni = null;
        };
        h.onpointermove = move; h.onpointerup = up; h.onpointercancel = up;
      };
    };
    draw();
    const wrap = el('div', {}, note, list, confirmB);
    if (ctx.key && ctx.key.o) wrap.append(el('div', { class: 'keyline' }, '✓ Правильно: ' + ctx.key.o.map(id => (q.items.find(x => x.id === id) || {}).t).join(' → ')));
    return { el: wrap, set(v) { if (Array.isArray(v) && v.length) { cur = v.slice(); view = v.slice(); draw() } } };
  }

  /* пропуски: текст + поля (або списки) просто в рядку */
  function gaps(q, ctx) {
    let val = Object.assign({}, ctx.value || {});
    const box = el('div', { class: 'gaps md' }), ctrls = {};
    const kg = ctx.key && ctx.key.g || null;
    (q.parts || []).forEach(p => {
      if (p.s != null) { p.s.split('\n').forEach((ln, i) => { if (i) box.append(el('br')); box.append(document.createTextNode(ln)) }); return }
      let c;
      if (p.sel) {
        c = el('select', { class: 'gap', disabled: ctx.ro, 'aria-label': 'Пропуск' }, el('option', { value: '' }, '…'), (ctx.shuffle === false ? p.sel : shuffled(p.sel, ctx.seed + '|' + q.id + p.g)).map(o => el('option', { value: o }, o)));
        c.onchange = () => { val[p.g] = c.value; ctx.onChange && ctx.onChange(Object.assign({}, val)) };
      } else {
        c = el('input', { class: 'gap', type: 'text', disabled: ctx.ro, 'aria-label': 'Пропуск', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', maxlength: 80, style: 'width:' + Math.min(16, Math.max(4, (p.w || 6) + 2)) + 'ch' });
        c.oninput = () => { val[p.g] = c.value; ctx.onChange && ctx.onChange(Object.assign({}, val)) };
      }
      c.value = val[p.g] || '';
      ctrls[p.g] = c; box.append(c);
      if (kg && kg[p.g]) box.append(el('span', { class: 'gapkey' }, '✓ ' + (kg[p.g].sel ? kg[p.g].c : [].concat(kg[p.g].a || [])[0] || '')));
    });
    return { el: box, set(v) { val = Object.assign({}, v || {}); for (const g in ctrls) if (document.activeElement !== ctrls[g]) ctrls[g].value = val[g] || '' } };
  }

  function render(q, ctx = {}) {
    ctx.seed = ctx.seed || 'x';
    switch (q.t) {
      case 'one': return choice(q, ctx, false, false);
      case 'multi': return choice(q, ctx, true, false);
      case 'img': return choice(q, ctx, !!q.multi, true);
      case 'tf': return tf(q, ctx);
      case 'short': {
        const r = short(q, ctx);
        if (ctx.key) r.el.append(el('div', { class: 'keyline' }, '✓ Правильна відповідь: ' + [].concat(ctx.key.a || []).join(' / ')));
        return r;
      }
      case 'match': return match(q, ctx);
      case 'order': return order(q, ctx);
      case 'gaps': return gaps(q, ctx);
      case 'essay': {
        const r = essay(q, ctx);
        if (ctx.key && ctx.key.sample) r.el.append(el('div', { class: 'keyline' }, '✓ Зразок: ' + ctx.key.sample));
        return r;
      }
    }
    if (typeof IX !== 'undefined' && IX.render[q.t]) return IX.render[q.t](q, ctx);
    return { el: el('div', { class: 'banner warn' }, 'Невідомий тип питання. Оновіть сторінку.'), set() { } };
  }

  /* відповідь учня текстом (для кабінету) */
  function ansText(q, v) {
    if (GR.isEmpty(q.t, v)) return '—';
    const ot = id => { const o = (q.opts || []).find(x => x.id === id); return o ? (o.t || '🖼 ' + ((q.opts.indexOf(o)) + 1)) : '?' };
    switch (q.t) {
      case 'one': return ot(v);
      case 'multi': return [].concat(v).map(ot).join('; ');
      case 'img': return [].concat(v).map(ot).join('; ');
      case 'tf': return v ? (q.lbl === 'tf' ? 'Правда' : 'Так') : (q.lbl === 'tf' ? 'Хибність' : 'Ні');
      case 'short': case 'essay': return String(v);
      case 'match': return q.left.map(l => (l.t || '?') + ' → ' + ((q.right.find(r => r.id === v[l.id]) || {}).t || '—')).join('; ');
      case 'order': return [].concat(v).map(id => (q.items.find(x => x.id === id) || {}).t || '?').join(' → ');
      case 'gaps': return (q.parts || []).filter(p => p.g).map((p, i) => (i + 1) + ') ' + (v[p.g] || '—')).join('; ');
      case 'poll': return typeof POLL !== 'undefined' ? POLL.ansText(q, v) : JSON.stringify(v);
    }
    const x = typeof IX !== 'undefined' ? IX.ansText(q, v) : null;
    return x != null ? x : JSON.stringify(v);
  }
  /* правильна відповідь текстом */
  function keyText(q, k, seed) {
    if (!k) return '';
    const ot = id => { const o = (q.opts || []).find(x => x.id === id); return o ? (o.t || '🖼 ' + (q.opts.indexOf(o) + 1)) : '?' };
    switch (q.t) {
      case 'one': case 'multi': case 'img': return [].concat(k.c || []).map(ot).join('; ');
      case 'tf': return k.v ? (q.lbl === 'tf' ? 'Правда' : 'Так') : (q.lbl === 'tf' ? 'Хибність' : 'Ні');
      case 'short': return [].concat(k.a || []).join(' / ') + (k.num && k.tol ? ' (± ' + k.tol + ')' : '');
      case 'match': return q.left.map(l => (l.t || '?') + ' → ' + ((q.right.find(r => r.id === (k.m || {})[l.id]) || {}).t || '—')).join('; ');
      case 'order': return [].concat(k.o || []).map(id => (q.items.find(x => x.id === id) || {}).t || '?').join(' → ');
      case 'gaps': return (q.parts || []).filter(p => p.g).map((p, i) => { const g = (k.g || {})[p.g] || {}; return (i + 1) + ') ' + (g.sel ? g.c : [].concat(g.a || []).join(' / ')) }).join('; ');
      case 'essay': return k.sample || '(оцінює вчитель)';
      case 'poll': return '(опитування — без правильної відповіді)';
    }
    const x = typeof IX !== 'undefined' ? IX.keyText(q, k, seed) : null;
    return x || '';
  }
  return { render, ansText, keyText };
})();
