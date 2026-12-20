/* Онлайн-тести · кабінет учителя: вхід, оболонка, маршрути (#tests, #edit/ID, #runs, #run/ID, #settings) */
const TA = { uid: null, prof: null, classes: {}, view: null, cleanup: [] };
const tdef = (tid = '') => T('defs/' + TA.uid + (tid ? '/' + tid : ''));

function setTheme(t) { try { localStorage.setItem('ot_theme', t) } catch (e) { } document.documentElement.dataset.theme = t === 'dark' ? 'dark' : '' }
const isDark = () => document.documentElement.dataset.theme === 'dark';

/* ---------- вхід (облікові записи Клас-коду) ---------- */
function authScreen() {
  clear();
  const lg = el('input', { placeholder: 'Логін або пошта', autocomplete: 'username', autocapitalize: 'off' }),
    pw = el('input', { type: 'password', placeholder: 'Пароль', autocomplete: 'current-password' }),
    err = el('div', { class: 'err', role: 'alert' });
  const go = async () => {
    err.textContent = ''; const id = lg.value.trim().toLowerCase(), p = pw.value;
    if (!id || !p) { err.textContent = 'Введіть логін (або пошту) і пароль'; return }
    let cands = [];
    if (id.includes('@')) cands = [id];
    else { try { const m = (await db.ref('logins/' + id).once('value')).val(); if (m && m.e) cands.push(m.e) } catch (e) { } cands.push(id + EM) }
    let last;
    for (const e of cands) {
      try { await AU.signInWithEmailAndPassword(e, p); return }
      catch (x) { last = x; if (!['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'].includes(x.code)) break }
    }
    err.textContent = AE(last);
  };
  const reset = async () => {
    const id = lg.value.trim().toLowerCase();
    if (!id) { err.textContent = 'Введіть логін або пошту, потім натисніть «Забули пароль?»'; return }
    let email = id.includes('@') ? id : null;
    if (!email) { try { const m = (await db.ref('logins/' + id).once('value')).val(); if (m && m.e) email = m.e } catch (e) { } }
    try { if (email) await AU.sendPasswordResetEmail(email) } catch (e) { }
    err.textContent = ''; toast('Якщо до облікового запису прив’язано пошту, лист для нового пароля вже надіслано. Перевірте також «Спам».', 'ok', 8000);
  };
  pw.onkeydown = e => { if (e.key === 'Enter') go() };
  $app.append(el('div', { class: 'spage' }, el('div', { class: 'brand' }, el('span', { class: 'logo' }, '✓'), el('b', {}, 'Онлайн-тести · кабінет учителя')),
    el('div', { class: 'card' }, el('h1', {}, 'Вхід'), el('p', { class: 'mu' }, 'Той самий логін і пароль, що й у Клас-коді.'),
      el('label', {}, 'Логін або пошта', lg), el('label', {}, 'Пароль', pw), err,
      el('button', { class: 'wide', onclick: go }, 'Увійти'),
      el('div', { class: 'row', style: { justifyContent: 'space-between', marginTop: '10px' } },
        el('button', { class: 'g small', onclick: reset }, 'Забули пароль?'),
        el('a', { href: KLASKOD_URL, class: 'small' }, 'Реєстрація — у Клас-коді ↗')))));
  setTimeout(() => lg.focus(), 50);
}

/* ---------- оболонка ---------- */
let mainEl = null, navBtns = {};
function shellT() {
  clear();
  const collapsed = (() => { try { return localStorage.getItem('ot_side') === '1' } catch (e) { return false } })();
  const app = el('div', { class: 'tapp' + (collapsed ? ' collapsed' : '') });
  const nav = (k, ico, txt, dis) => navBtns[k] = el('button', { class: 'nav', disabled: dis, title: txt, onclick: () => { location.hash = '#' + k } }, el('span', { class: 'ni' }, ico), el('span', {}, txt));
  const who = TA.prof ? [TA.prof.last, TA.prof.first].filter(Boolean).join(' ') || TA.prof.login : '';
  const side = el('aside', { class: 'side' },
    el('div', { class: 'brand' }, el('span', { class: 'logo' }, '✓'), el('b', {}, 'Онлайн-тести')),
    nav('tests', '📝', 'Тести'), nav('runs', '▶', 'Запуски'), nav('bank', '📚', 'Банк'), nav('journal', '📒', 'Журнал'), nav('pins', '🔑', 'PIN учнів'), nav('settings', '⚙', 'Налаштування'),
    el('div', { class: 'spacer' }),
    el('button', { class: 'nav', title: 'Тема', onclick: () => setTheme(isDark() ? 'light' : 'dark') }, el('span', { class: 'ni' }, '◐'), el('span', {}, 'Світла / темна')),
    el('button', { class: 'nav collapse', title: 'Згорнути панель', onclick: () => { app.classList.toggle('collapsed'); try { localStorage.setItem('ot_side', app.classList.contains('collapsed') ? '1' : '') } catch (e) { } } }, el('span', { class: 'ni' }, '⇤'), el('span', {}, 'Згорнути')),
    el('button', { class: 'nav', title: 'Вийти', onclick: async () => { if (await ask('Вийти з кабінету?', '', 'Вийти')) AU.signOut() } }, el('span', { class: 'ni' }, '⎋'), el('span', {}, 'Вийти')),
    el('div', { class: 'who' }, who));
  mainEl = el('main', { class: 'tmain' });
  app.append(side, mainEl);
  $app.append(app);
}
function route() {
  TA.cleanup.splice(0).forEach(f => { try { f() } catch (e) { } });
  document.querySelectorAll('.drawer,.mback').forEach(x => x.remove());
  const h = location.hash.replace(/^#/, '') || 'tests';
  const [v, id] = h.split('/');
  Object.keys(navBtns).forEach(k => navBtns[k].classList.toggle('on', k === v || (k === 'tests' && v === 'edit') || (k === 'runs' && v === 'run')));
  clear(mainEl); scrollTo(0, 0);
  if (v === 'edit' && id) return editorView(id);
  if (v === 'runs') return runsView();
  if (v === 'run' && id) return monitorView(id);
  if (v === 'settings') return settingsView();
  if (v === 'journal') return journalView();
  if (v === 'bank') return BANK.view();
  if (v === 'pins') return PINS.view();
  testsView();
}
addEventListener('hashchange', () => { if (TA.uid) route() });

/* ---------- налаштування: токен GitHub для зображень ---------- */
async function settingsView() {
  const box = el('div', { class: 'panel' }, el('h2', { style: { marginTop: 0 } }, 'Зображення до питань'), el('p', { class: 'mu' }, 'Перевіряю…'));
  mainEl.append(el('div', { class: 'thead' }, el('h1', {}, 'Налаштування')), box,
    el('div', { class: 'panel' }, el('h2', { style: { marginTop: 0 } }, 'Списки класів'),
      el('p', {}, 'Тести використовують списки класів із Клас-коду. Класів у вас: ', el('b', {}, String(Object.keys(TA.classes).length)), '.'),
      el('a', { href: KLASKOD_URL, target: '_blank', rel: 'noopener' }, 'Відкрити Клас-код, щоб додати клас або оновити список ↗')),
    BK.settingsPanel(),
    el('div', { class: 'panel' }, el('p', { class: 'mu small' }, 'Версія ' + APP_VER)));
  const g = await IMG.token();
  box.textContent = '';
  box.append(el('h2', { style: { marginTop: 0 } }, 'Зображення до питань'));
  if (!g) {
    box.append(el('p', {}, 'Токен GitHub не знайдено. Його зберігає кабінет сайту-хаба (Налаштування GitHub). Розширте доступ того самого токена на репозиторій ', el('code', {}, IMG_REPO.repo), ' (Contents: Read and write) — інструкція в README.'),
      el('p', { class: 'mu' }, 'Без токена можна додавати лише невеликі зображення (до 60 КБ після стиснення): вони зберігаються в базі.'));
    return;
  }
  const st = el('div', { class: 'mu' }, 'Перевіряю доступ до ' + g.owner + '/' + IMG_REPO.repo + '…');
  box.append(el('p', {}, 'Токен знайдено (власник ', el('b', {}, g.owner), ').'), st);
  const r = await IMG.check();
  st.className = r.ok ? 'banner ok' : 'banner warn';
  st.textContent = r.ok ? '✓ Доступ до репозиторію ' + g.owner + '/' + IMG_REPO.repo + ' на запис є. Зображення завантажуватимуться туди.' : '⚠ ' + r.msg;
}

/* ---------- старт ---------- */
(function start() {
  try { fbInit() } catch (e) { $app.textContent = 'Не вдалося завантажити Firebase'; return }
  AU.onAuthStateChanged(async u => {
    if (!u || u.isAnonymous) { TA.uid = null; return authScreen() }
    TA.uid = u.uid;
    TA.prof = (await db.ref('teachers/' + u.uid).once('value').catch(() => null))?.val?.() || { login: (u.email || '').split('@')[0] };
    db.ref('classes/' + u.uid).on('value', s => { TA.classes = s.val() || {} });
    await db.ref('classes/' + u.uid).once('value').then(s => { TA.classes = s.val() || {} }).catch(() => { });
    shellT(); route();
  });
})();
