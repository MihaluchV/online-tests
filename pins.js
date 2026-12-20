/* Онлайн-тести · PIN учнів: постійні 4-цифрові коди.
   Потрібні для запусків «Вимагати PIN» і для входу учня з іншого пристрою, якщо його ім’я вже зайняте.
   Зберігаються в tests/pins/{учитель}/{клас}/{учень}; для гостей (поза списками) клас — «_g», ключ — g_ім’я_прізвище. */
const PINS = (() => {
  const G = '_g';
  const ref = (c, k) => T('pins/' + TA.uid + (c ? '/' + c : '') + (k ? '/' + k : ''));
  const BAD = /^(\d)\1{3}$|^(0123|1234|2345|3456|4567|5678|6789|9876|8765|7654|6543|5432|4321|3210|1111|0000)$/;
  function gen(used) {
    const u = new Set(used || []);
    for (let i = 0; i < 200; i++) {
      const a = new Uint32Array(1); crypto.getRandomValues(a);
      const p = String(a[0] % 10000).padStart(4, '0');
      if (!BAD.test(p) && !u.has(p)) return p;
    }
    return String(Math.floor(Math.random() * 9000) + 1000);
  }
  const guestKey = (fn, ln) => 'g_' + slug(String(fn).trim().replace(/\s+/g, ' ') + ' ' + String(ln).trim().replace(/\s+/g, ' '));
  const siteUrl = () => location.origin + location.pathname.replace(/teacher\.html$/, '');

  /* скільки учнів класу мають PIN (для підказки під час запуску) */
  async function count(cid) {
    const ros = (TA.classes[cid] || {}).roster || {};
    const have = (await ref(cid).once('value').catch(() => null))?.val() || {};
    const keys = Object.keys(ros);
    return { total: keys.length, have: keys.filter(k => have[k]).length };
  }

  /* PIN одного учня (з картки учня в моніторингу): показати або створити */
  async function forStudent(cid, k, name) {
    const c = k.indexOf('g_') === 0 ? G : cid;
    const all = (await ref(c).once('value')).val() || {};
    let p = all[k];
    const show = () => {
      const m = modal('PIN учня', el('div', { class: 'center' }, el('p', {}, name), el('div', { class: 'pinbig mono' }, p),
        el('p', { class: 'mu small' }, 'Учень вводить цей PIN, якщо тест вимагає PIN або якщо його ім’я вже зайняте на іншому пристрої. PIN постійний — той самий для всіх тестів.')),
        { foot: [el('button', { class: 'g', onclick: async () => { if (await ask('Змінити PIN?', 'Старий PIN перестане діяти.', 'Змінити')) { p = gen(Object.values(all)); await ref(c, k).set(p); m.close(); show() } } }, '↻ Новий PIN'),
          el('button', { class: 'g', onclick: () => printCards([{ name, cls: c === G ? 'гість' : (TA.classes[cid] || {}).name || '', p }]) }, '🖨 Друк'),
          el('button', { onclick: () => m.close() }, 'Готово')] });
    };
    if (!p) { p = gen(Object.values(all)); await ref(c, k).set(p) }
    show();
  }

  /* друк карток: ім’я, клас, PIN, адреса сайту */
  function printCards(list) {
    document.querySelectorAll('.pinprint').forEach(x => x.remove());
    const url = siteUrl();
    const box = el('div', { class: 'pinprint' }, list.map(x => el('div', { class: 'pincard' },
      el('div', { class: 'pc-n' }, x.name), el('div', { class: 'pc-c mu' }, x.cls),
      el('div', { class: 'pc-p' }, 'PIN: ', el('b', { class: 'mono' }, x.p)),
      el('div', { class: 'pc-u small' }, 'Онлайн-тести: ' + url),
      el('div', { class: 'pc-h small mu' }, 'Вводьте, якщо тест просить PIN або ваше ім’я вже зайняте. Нікому не показуйте.'))));
    document.body.append(box); document.body.classList.add('prpins');
    const off = () => { document.body.classList.remove('prpins'); box.remove(); removeEventListener('afterprint', off) };
    addEventListener('afterprint', off); setTimeout(() => { window.print(); setTimeout(off, 1500) }, 60);
  }

  /* ---------- сторінка «PIN учнів» ---------- */
  function view() {
    const cls = Object.keys(TA.classes).map(k => ({ k, name: TA.classes[k].name || k })).sort((a, b) => a.name.localeCompare(b.name, 'uk', { numeric: true }));
    let cur = (() => { try { return localStorage.getItem('ot_pincls') } catch (e) { return null } })();
    if (!cur || (cur !== G && !TA.classes[cur])) cur = cls.length ? cls[0].k : G;
    const sel = el('select', { 'aria-label': 'Клас' }, cls.map(c => el('option', { value: c.k }, c.name)), el('option', { value: G }, 'Гості (немає в списках класів)'));
    sel.value = cur;
    const box = el('div', {});
    mainEl.append(el('div', { class: 'thead' }, el('h1', {}, 'PIN учнів')),
      el('div', { class: 'panel' }, el('p', { style: { marginTop: 0 } }, 'PIN — постійний 4-цифровий код учня, однаковий для всіх тестів. Він потрібен:'),
        el('ul', {}, el('li', {}, 'на контрольних, де в запуску ввімкнено «Вимагати PIN»: ніхто не зайде під чужим ім’ям;'),
          el('li', {}, 'щоб учень сам продовжив тест з іншого пристрою, якщо його ім’я вже зайняте (зламався телефон, очистився браузер, довге «Вікно часу» для екстерна).')),
        el('div', { class: 'row' }, el('label', { style: { margin: 0 } }, 'Клас ', sel))), box);
    sel.onchange = () => { cur = sel.value; try { localStorage.setItem('ot_pincls', cur) } catch (e) { } draw() };
    let off = null;
    function draw() {
      if (off) off();
      const r = ref(cur), fn = s => render(s.val() || {});
      r.on('value', fn); off = () => r.off('value', fn); TA.cleanup.push(off);
    }
    function render(P) {
      box.textContent = '';
      const isG = cur === G, cname = isG ? 'гість' : (TA.classes[cur] || {}).name || '';
      const list = isG ? Object.keys(P).map(k => Object.assign({ k }, guestName(k))).sort(byName)
        : Object.entries((TA.classes[cur] || {}).roster || {}).map(([k, x]) => ({ k, ln: x.ln, fn: x.fn })).sort(byName);
      const without = list.filter(x => !P[x.k]);
      const tb = el('tbody');
      list.forEach(x => tb.append(el('tr', {}, el('td', {}, fullName(x) || x.k),
        el('td', { class: 'mono pinc' }, P[x.k] || el('span', { class: 'mu' }, '—')),
        el('td', { class: 'r' },
          el('button', { class: 'g small', onclick: async () => { await ref(cur, x.k).set(gen(Object.values(P))); toast((P[x.k] ? 'Новий PIN: ' : 'PIN створено: ') + fullName(x), 'ok') } }, P[x.k] ? '↻ Новий' : '＋ Створити'),
          P[x.k] ? el('button', { class: 'ib', title: 'Видалити PIN', 'aria-label': 'Видалити PIN', onclick: async () => { if (await ask('Видалити PIN?', fullName(x) + ' не зможе ввійти на тести з PIN і продовжити з іншого пристрою.', 'Видалити', true)) ref(cur, x.k).remove() } }, '🗑') : ''))));
      const genAll = el('button', { disabled: !without.length, onclick: async () => {
        const used = Object.values(P), u = {};
        without.forEach(x => { const p = gen(used); used.push(p); u[x.k] = p });
        await ref(cur).update(u); toast('PIN створено: ' + without.length, 'ok');
      } }, '＋ Створити PIN для всіх без PIN (' + without.length + ')');
      const pr = el('button', { class: 'g', disabled: list.length === without.length, onclick: () => printCards(list.filter(x => P[x.k]).map(x => ({ name: fullName(x), cls: cname, p: P[x.k] }))) }, '🖨 Друк карток');
      box.append(el('div', { class: 'panel' },
        el('div', { class: 'row', style: { marginBottom: '10px' } }, isG ? '' : genAll, pr,
          el('span', { class: 'mu small grow' }, 'Мають PIN: ' + (list.length - without.length) + ' з ' + list.length)),
        isG ? guestAdd(P) : '',
        list.length ? el('table', { class: 'tbl pintbl' }, el('thead', {}, el('tr', {}, el('th', {}, 'Учень'), el('th', {}, 'PIN'), el('th', {}, ''))), tb)
          : el('p', { class: 'mu' }, isG ? 'Гостей із PIN ще немає. Додайте учня нижче або натисніть «🔑 PIN» у картці гостя під час тесту.' : 'Список класу порожній — заповніть його в Клас-коді.')));
    }
    // гості: ім’я відновлюємо з ключа g_ім’я_прізвище
    function guestName(k) {
      const parts = k.slice(2).split('_').filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1));
      return { fn: parts[0] || '', ln: parts.slice(1).join(' ') };
    }
    function guestAdd(P) {
      const W = { width: '200px', flex: '0 1 200px' }, ln = el('input', { placeholder: 'Прізвище', style: W }), fn = el('input', { placeholder: 'Ім’я', style: W });
      return el('div', { class: 'row', style: { margin: '0 0 12px' } }, ln, fn, el('button', { class: 'g', onclick: async () => {
        if (ln.value.trim().length < 2 || fn.value.trim().length < 2) return toast('Введіть прізвище та ім’я так, як учень вводить їх при вході без списку', 'err');
        const k = guestKey(fn.value, ln.value);
        if (!P[k]) await ref(G, k).set(gen(Object.values(P)));
        ln.value = fn.value = ''; toast('PIN для гостя створено', 'ok');
      } }, '＋ Гість'), el('div', { class: 'mu small', style: { flexBasis: '100%' } }, 'Для екстернів і учнів сімейної форми, яких немає в списках. Ім’я має збігатися з тим, що учень вводить на вході.'));
    }
    draw();
  }
  return { view, forStudent, count, printCards, gen, guestKey };
})();
