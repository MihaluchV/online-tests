/* Онлайн-тести · надійність (етап 5.7): архів старих запусків, відновлення, резервні копії на Google Диску.
   Усе, що пише на Диск або видаляє з бази, робить Apps Script від імені власника (кабінет лише просить). */
const BK = (() => {
  /* коли запуск закрито; 0 — ще відкритий (живий урок не завершено або «Вікно часу» ще триває, зокрема без кінцевої дати) */
  const closedAt = r => r.state === 'done' ? (r.endedAt || r.closesAt || r.created || 1)
    : ((r.mode === 'window' || r.mode === 'train') && r.closesAt && r.closesAt < now() - 3600000 ? r.closesAt : 0);
  const MONTH = 30 * 864e5;
  const need = () => { if (!SCRIPT_URL) { toast('Потрібна адреса Apps Script у config.js', 'err'); return false } return true };
  const call = async (op, data) => {
    const r = await callScript(op, Object.assign({ uid: TA.uid }, data || {}), true);
    if (!r || !r.ok) throw new Error(r && r.error || 'Apps Script не відповів');
    return r;
  };

  /* ---------- «Архівувати старі» ---------- */
  function archiveDialog(my) {
    if (!need()) return;
    const months = el('select', { style: { width: 'auto' } }, [1, 3, 6, 12].map(n => el('option', { value: n, selected: n === 3 }, n === 1 ? '1 місяць' : n + (n < 5 ? ' місяці' : ' місяців'))));
    const list = el('div', { class: 'archlist' }), info = el('div', { class: 'mu small' });
    const go = el('button', {}, '🗄 Архівувати');
    let cands = [];
    const draw = () => {
      const lim = now() - (+months.value) * MONTH;
      const ids = Object.keys(my);
      const open = ids.filter(id => !closedAt(my[id])).length;
      cands = ids.filter(id => { const c = closedAt(my[id]); return c && c < lim }).sort((a, b) => closedAt(my[a]) - closedAt(my[b]));
      list.textContent = '';
      cands.forEach(id => {
        const r = my[id];
        list.append(el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: true, value: id, onchange: cnt }),
          el('span', {}, el('b', {}, r.title), ' · ', r.cls || '', ' · ', ({ window: 'вікно', train: 'тренування' })[r.mode] || 'наживо', el('span', { class: 'mu small' }, ' · закрито ' + fmtDate(closedAt(r))))));
      });
      if (!cands.length) list.append(el('p', { class: 'mu' }, 'Немає закритих запусків, старших за обраний термін.'));
      info.textContent = 'Відкриті запуски (' + open + ') не архівуються ніколи: «Вікна часу» до кінця року чи без кінцевої дати й незавершені уроки залишаться в кабінеті.';
      cnt();
    };
    function cnt() { const n = list.querySelectorAll('input:checked').length; go.textContent = '🗄 Архівувати (' + n + ')'; go.disabled = !n }
    months.onchange = draw;
    const m = modal('Архівувати старі запуски', el('div', {},
      el('p', {}, 'Кожен запуск з усіма відповідями зберігається окремим файлом у папці «Онлайн-тести — архів запусків» на Google Диску, після перевірки файлу — прибирається з бази. У розділі «Архів» його можна відновити одним кліком.'),
      el('div', { class: 'row' }, el('span', {}, 'Закриті понад'), months, el('span', {}, 'тому')),
      info, list), { cls: 'mid', foot: [el('button', { class: 'g', onclick: () => m.close() }, 'Скасувати'), go] });
    go.onclick = async () => {
      const sids = [...list.querySelectorAll('input:checked')].map(x => x.value);
      go.disabled = true; go.textContent = 'Архівую… (' + sids.length + ')';
      try {
        const r = await call('testArchive', { sids });
        const ok = r.res.filter(x => x.ok).length, bad = r.res.filter(x => !x.ok);
        m.close();
        toast('🗄 Заархівовано: ' + ok + (bad.length ? ' · не вдалося: ' + bad.length : ''), bad.length ? 'err' : 'ok', 8000);
        if (bad.length) modal('Не все заархівовано', el('ul', {}, bad.map(x => el('li', {}, ((my[x.sid] || {}).title || x.sid) + ': ' + x.error))));
      } catch (e) { toast('⚠ ' + e.message, 'err', 8000); cnt() }
    };
    draw();
  }

  /* ---------- список «Архів» ---------- */
  function archiveView(box, onCount) {
    const ref = T('arch/' + TA.uid), fn = s => {
      const v = s.val() || {}; box.textContent = '';
      const ids = Object.keys(v).sort((a, b) => (v[b].closedAt || 0) - (v[a].closedAt || 0));
      if (onCount) onCount(ids.length);
      if (!ids.length) { box.append(el('div', { class: 'panel empty' }, 'В архіві порожньо. Кнопка «🗄 Архівувати старі» переносить закриті давні запуски на Google Диск.')); return }
      ids.forEach(id => {
        const r = v[id];
        box.append(el('div', { class: 'litem' },
          el('div', { class: 'lt' }, el('b', {}, r.title), el('span', { class: 'mu small' }, [r.cls, ({ window: 'вікно', train: 'тренування' })[r.mode] || 'наживо', r.created ? fmtDate(r.created) : '', 'закрито ' + fmtDate(r.closedAt), r.n + ' уч.', r.avg != null ? 'сер. ' + fmtNum(r.avg) + ' %' : ''].filter(Boolean).join(' · '))),
          el('a', { class: 'small', href: r.url, target: '_blank', rel: 'noopener', title: 'Файл у папці «Онлайн-тести — архів запусків» на Google Диску' }, '📄 Файл ↗'),
          el('button', { class: 'g small', onclick: e => restoreArch(id, r, e.target) }, '↩ Відновити')));
      });
    };
    ref.on('value', fn); TA.cleanup.push(() => ref.off('value', fn));
  }
  async function restoreArch(id, r, btn) {
    if (!need() || !(await ask('Відновити запуск?', '«' + r.title + '» (' + r.cls + ') повернеться до списку запусків з усіма відповідями. Файл на Диску залишиться.', 'Відновити'))) return;
    btn.disabled = true; btn.textContent = 'Відновлюю…';
    try { const x = await call('testRestore', { sid: id }); toast('↩ Відновлено. Код запуску: ' + x.code, 'ok', 6000) }
    catch (e) { toast('⚠ ' + e.message, 'err', 8000); btn.disabled = false; btn.textContent = '↩ Відновити' }
  }

  /* ---------- відновлення з файлу: запуск (⬇ JSON) або тижнева резервна копія ---------- */
  function restoreFile() {
    const inp = el('input', { type: 'file', accept: '.json,application/json' });
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      let P;
      try { P = JSON.parse(await f.text()) } catch (e) { return toast('Файл не читається як JSON', 'err') }
      if (P && P.format === 'online-tests-session') return restoreRunPack(P);
      if (P && P.format === 'online-tests-backup') return restoreBackup(P);
      toast('Це не файл запуску й не резервна копія Онлайн-тестів', 'err');
    };
    inp.click();
  }
  async function restoreRunPack(P) {
    const S = P.sessions || {};
    if (S.o !== TA.uid) return toast('Цей запуск належить іншому вчителеві', 'err');
    if (!need() || !(await ask('Відновити запуск?', '«' + (S.title || '') + '» (' + (S.clsName || '') + ') з’явиться в списку запусків з усіма відповідями.', 'Відновити'))) return;
    const t = toast('Відновлюю…', '', 60000);
    try { const x = await call('testRestore', { pack: P }); t.remove(); toast('↩ Відновлено. Код запуску: ' + x.code, 'ok', 6000) }
    catch (e) { t.remove(); toast('⚠ ' + e.message, 'err', 8000) }
  }
  async function restoreBackup(P) {
    const D = P.data || {}, U = TA.uid;
    const [curDefs, curBank, curMy, curArch, curPins] = await Promise.all(['defs/' + U, 'bank/' + U, 'my/' + U, 'arch/' + U, 'pins/' + U].map(p => T(p).once('value').then(s => s.val() || {}, () => ({}))));
    const defs = (D.defs || {})[U] || {}, bank = (D.bank || {})[U] || {}, my = (D.my || {})[U] || {}, pins = (D.pins || {})[U] || {};
    const tIds = Object.keys(defs).filter(id => !curDefs[id]), bIds = Object.keys(bank).filter(id => !curBank[id]);
    const rIds = Object.keys(my).filter(id => !curMy[id] && !curArch[id] && (D.sessions || {})[id]);
    const pinNew = {}; for (const c in pins) for (const k in pins[c] || {}) if (!(curPins[c] || {})[k]) pinNew[c + '/' + k] = pins[c][k];
    const cb = (label, n) => { const x = el('input', { type: 'checkbox', checked: n > 0, disabled: !n }); return [x, el('label', { class: 'chk' }, x, label + ': ' + n)] };
    const [cT, lT] = cb('Тести, яких зараз немає', tIds.length), [cB, lB] = cb('Питання банку, яких зараз немає', bIds.length),
      [cR, lR] = cb('Запуски з відповідями, яких немає ні в списку, ні в архіві', rIds.length), [cP, lP] = cb('PIN учнів, яких зараз немає', Object.keys(pinNew).length);
    const go = el('button', { disabled: !(tIds.length + bIds.length + rIds.length + Object.keys(pinNew).length) }, '↩ Відновити');
    const m = modal('Відновлення з резервної копії', el('div', {},
      el('p', {}, 'Копія від ', el('b', {}, fmtDT(P.at)), '. Відновлюється лише те, чого зараз немає: наявні тести й запуски не змінюються.'),
      lT, lB, lR, lP), { cls: 'mid', foot: [el('button', { class: 'g', onclick: () => m.close() }, 'Скасувати'), go] });
    go.onclick = async () => {
      go.disabled = true; go.textContent = 'Відновлюю…';
      const u = {}; let done = 0, fail = 0;
      if (cT.checked) tIds.forEach(id => u['tests/defs/' + U + '/' + id] = defs[id]);
      if (cB.checked) bIds.forEach(id => u['tests/bank/' + U + '/' + id] = bank[id]);
      if (cP.checked) for (const k in pinNew) u['tests/pins/' + U + '/' + k] = pinNew[k];
      try { if (Object.keys(u).length) await db.ref().update(u) } catch (e) { toast('⚠ ' + AE(e), 'err'); go.disabled = false; go.textContent = '↩ Відновити'; return }
      if (cR.checked && rIds.length) {
        if (!need()) return;
        for (const sid of rIds) {
          go.textContent = 'Запуски: ' + (done + fail + 1) + ' з ' + rIds.length + '…';
          const pack = { format: 'online-tests-session', v: 1, sid, my: my[sid] };
          ['sessions', 'skeys', 'att', 'ctl', 'claims', 'res', 'fb', 'fbl', 'man', 'win', 'alias', 'pinp', 'hints', 'hreq', 'qzr'].forEach(p => { pack[p] = (D[p] || {})[sid] || null });
          try { await call('testRestore', { pack }); done++ } catch (e) { fail++; console.warn(sid, e) }
        }
      }
      m.close();
      toast('↩ Відновлено' + (cT.checked ? ' · тестів: ' + tIds.length : '') + (cB.checked ? ' · питань банку: ' + bIds.length : '') + (cR.checked ? ' · запусків: ' + done + (fail ? ' (не вдалося: ' + fail + ')' : '') : '') + (cP.checked ? ' · PIN: ' + Object.keys(pinNew).length : ''), fail ? 'err' : 'ok', 8000);
    };
  }

  /* ---------- панель у «Налаштуваннях» ---------- */
  function settingsPanel() {
    const st = el('div', {}, el('p', { class: 'mu' }, 'Перевіряю…'));
    const nowB = el('button', { class: 'g', onclick: async () => {
      if (!need()) return;
      nowB.disabled = true; nowB.textContent = 'Зберігаю копію…';
      try { const r = await call('testBackupNow'); toast('💾 Копію збережено: ' + r.name, 'ok', 6000) } catch (e) { toast('⚠ ' + e.message, 'err', 8000) }
      nowB.disabled = false; nowB.textContent = '💾 Зробити копію зараз';
    } }, '💾 Зробити копію зараз');
    const ref = T('meta/backup'), fn = s => {
      const b = s.val(); st.textContent = '';
      if (!b) { st.append(el('p', { class: 'banner warn' }, 'Резервних копій ще не було. В Apps Script один раз запустіть функцію setupTests — вона створить щотижневий тригер (неділя, ~3:00). Або натисніть «Зробити копію зараз».')); return }
      const old = now() - b.at > 8 * 864e5;
      st.append(el('p', { class: old ? 'banner warn' : 'banner ok' }, (old ? '⚠ Остання копія давніша за тиждень: ' : '✓ Остання копія: ') + fmtDT(b.at) + ' · ' + Math.max(1, Math.round(b.size / 1024)) + ' КБ · тестів: ' + b.tests + ', запусків: ' + b.runs + ' · зберігаються останні ' + 8 + '.'),
        el('p', {}, el('a', { href: b.folder, target: '_blank', rel: 'noopener' }, '📂 Папка «Онлайн-тести — резервні копії» на Google Диску ↗')));
    };
    ref.on('value', fn, () => { st.textContent = ''; st.append(el('p', { class: 'mu' }, 'Немає доступу до відомостей про копії (опублікуйте нові правила Firebase).')) });
    TA.cleanup.push(() => ref.off('value', fn));
    return el('div', { class: 'panel' }, el('h2', { style: { marginTop: 0 } }, 'Резервні копії'),
      el('p', { class: 'mu' }, 'Щотижня Apps Script зберігає на Google Диск усі тести, банк, PIN і всі запуски з відповідями — зокрема ще відкриті «Вікна часу». Видалене випадково можна повернути з копії.'),
      st, el('div', { class: 'row' }, nowB, el('button', { class: 'g', onclick: restoreFile }, '⬆ Відновити з файлу…')));
  }

  return { closedAt, archiveDialog, archiveView, restoreFile, settingsPanel };
})();
