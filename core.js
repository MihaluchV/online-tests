/* Онлайн-тести · спільні утиліти (сторінка учня і кабінет учителя).
   Звичайні скрипти зі спільною глобальною областю; порядок підключення — у index.html / teacher.html. */
'use strict';
const $app = document.getElementById('app');
const el = (t, a = {}, ...c) => {
  const e = document.createElement(t);
  for (const k in a) {
    const v = a[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on') && typeof v === 'function') e[k] = v;
    else if (k === 'html') e.innerHTML = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  c.flat(9).forEach(x => { if (x != null && x !== false) e.append(x instanceof Node ? x : String(x)) });
  return e;
};
const clear = (n = $app) => { n.textContent = '' };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* та сама функція, що й у Клас-коді: id учня у списку класу = slug("Ім'я Прізвище") */
const slug = s => String(s).trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '_');
const byName = (a, b) => (a.ln || '').localeCompare(b.ln || '', 'uk') || (a.fn || '').localeCompare(b.fn || '', 'uk');
const fullName = a => [a.ln, a.fn].filter(Boolean).join(' ');
const uid8 = () => Math.random().toString(36).slice(2, 10);
const EM = '@klas-kod.app';

/* ---------- час ---------- */
const fmtDur = ms => {
  const s = Math.max(0, Math.round((ms || 0) / 1000)), h = s / 3600 | 0, m = (s % 3600) / 60 | 0, r = s % 60;
  if (h) return h + ' год ' + m + ' хв';
  if (m) return m + ' хв' + (r ? ' ' + r + ' с' : '');
  return r + ' с';
};
const fmtClock = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000)), h = s / 3600 | 0, m = (s % 3600) / 60 | 0;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0');
};
const p2 = n => String(n).padStart(2, '0');
const fmtHM = ms => { const d = new Date(ms); return p2(d.getHours()) + ':' + p2(d.getMinutes()) };
const fmtHMS = ms => { const d = new Date(ms); return fmtHM(ms) + ':' + p2(d.getSeconds()) };
const fmtDate = ms => { const d = new Date(ms); return p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + '.' + d.getFullYear() };
const fmtNum = x => String(Math.round(x * 100) / 100).replace('.', ',');

/* ---------- випадковість зі сталим «зерном» (однаковий порядок після перезавантаження) ---------- */
const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 };
const rng = seed => { let a = (typeof seed === 'string' ? hashStr(seed) : seed) >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } };
const shuffled = (list, seed) => { const a = list.slice(), r = rng(seed); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };

/* ---------- текст питань: безпечна міні-розмітка ----------
   **жирний**, *курсив*, `код`, ```блок коду```, рядки «- » — список, порожній рядок — новий абзац */
function md(src) {
  const s = String(src || '').replace(/\r\n?/g, '\n');
  const out = [], blocks = s.split(/```/);
  blocks.forEach((b, i) => {
    if (i % 2) { out.push('<pre class="code"><code>' + esc(b.replace(/^[a-z]*\n/i, '').replace(/\n$/, '')) + '</code></pre>'); return }
    b.split(/\n{2,}/).forEach(par => {
      if (!par.trim()) return;
      const lines = par.split('\n');
      if (lines.every(l => /^\s*[-•]\s+/.test(l) || !l.trim())) {
        out.push('<ul>' + lines.filter(l => l.trim()).map(l => '<li>' + inl(l.replace(/^\s*[-•]\s+/, '')) + '</li>').join('') + '</ul>');
      } else if (lines.every(l => /^\s*\d+[.)]\s+/.test(l) || !l.trim())) {
        out.push('<ol>' + lines.filter(l => l.trim()).map(l => '<li>' + inl(l.replace(/^\s*\d+[.)]\s+/, '')) + '</li>').join('') + '</ol>');
      } else out.push('<p>' + lines.map(inl).join('<br>') + '</p>');
    });
  });
  return out.join('');
  function inl(t) {
    return esc(t).replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
  }
}
const mdEl = (src, cls) => el('div', { class: 'md ' + (cls || ''), html: md(src) });

/* ---------- повідомлення, вікна ---------- */
let toastBox = null;
function toast(msg, kind = '', ms = 4000) {
  if (!toastBox) { toastBox = el('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' }); document.body.append(toastBox) }
  const t = el('div', { class: 'toast ' + kind }, msg);
  toastBox.append(t); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300) }, ms);
  return t;
}
/* модальне вікно по центру: закривається ✕, Esc і кліком поза вікном (якщо не заборонено) */
function modal(title, body, opts = {}) {
  const prev = document.activeElement;
  const box = el('div', { class: 'mbox ' + (opts.cls || ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
  const back = el('div', { class: 'mback' }, box);
  const close = () => { back.remove(); removeEventListener('keydown', onKey); if (opts.onClose) opts.onClose(); if (prev && prev.focus) prev.focus() };
  const onKey = e => { if (e.key === 'Escape' && opts.esc !== false) close() };
  box.append(el('header', {}, el('h3', {}, title), el('button', { class: 'ib', 'aria-label': 'Закрити', onclick: close }, '✕')),
    el('div', { class: 'mbody' }, body));
  if (opts.foot) box.append(el('footer', {}, opts.foot));
  back.onclick = e => { if (e.target === back && opts.outside !== false) close() };
  addEventListener('keydown', onKey);
  document.body.append(back);
  setTimeout(() => { const f = box.querySelector('input,select,textarea,button:not(.ib)'); if (f) f.focus() }, 30);
  return { close, box };
}
function ask(title, text, okLabel = 'Так', danger = false) {
  return new Promise(res => {
    let done = false;
    const m = modal(title, el('div', {}, text), {
      onClose: () => { if (!done) res(false) },
      foot: [el('button', { class: 'g', onclick: () => m.close() }, 'Скасувати'),
      el('button', { class: danger ? 'danger' : '', onclick: () => { done = true; res(true); m.close() } }, okLabel)]
    });
  });
}
const copyText = (s, btn) => {
  const o = btn ? btn.textContent : '';
  const ok = () => { if (btn) { btn.textContent = '✓ Скопійовано'; setTimeout(() => btn.textContent = o, 1500) } else toast('Скопійовано') };
  (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(s) : Promise.reject()).then(ok, () => prompt('Скопіюйте:', s));
};
function qrModal(title, link, code) {
  const wrap = el('div', { class: 'qrwrap' });
  try { const q = qrcode(0, 'M'); q.addData(link); q.make(); wrap.innerHTML = q.createSvgTag({ cellSize: 8, margin: 4, scalable: true }) }
  catch (e) { wrap.append(el('div', { class: 'banner warn' }, 'Не вдалося створити QR-код. Скористайтеся посиланням.')) }
  const lb = el('button', { class: 'g', onclick: () => copyText(link, lb) }, '🔗 Копіювати посилання');
  modal('QR-код · ' + title, el('div', { class: 'qrbody' }, wrap,
    code ? el('div', { class: 'qrcode-txt' }, el('span', {}, 'Код:'), el('b', {}, code)) : '',
    el('div', { class: 'mu small break' }, link), lb), { cls: 'qr' });
}

/* ---------- пристрій і браузер ---------- */
const DEV = (() => {
  const u = navigator.userAgent || '';
  const iPad = /iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1);
  const iPhone = /iPhone|iPod/.test(u);
  const android = /Android/.test(u);
  const mobile = iPhone || (android && /Mobile/.test(u));
  const kind = iPhone ? 'iPhone' : iPad ? 'iPad' : android ? (mobile ? 'Android-телефон' : 'Android-планшет') : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : /CrOS/.test(u) ? 'Chromebook' : /Linux/.test(u) ? 'Linux' : 'Пристрій';
  const br = /Edg\//.test(u) ? 'Edge' : /SamsungBrowser/.test(u) ? 'Samsung Internet' : /OPR\//.test(u) ? 'Opera' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /CriOS|Chrome/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : 'браузер';
  const iab = [['Viber', /Viber/i], ['Telegram', /Telegram/i], ['Instagram', /Instagram/i], ['Facebook', /FBAN|FBAV|FB_IAB/i], ['TikTok', /musical_ly|BytedanceWebview|TikTok/i], ['Messenger', /Messenger/i]].find(x => x[1].test(u));
  const fsOk = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) && !iPhone;
  return { iPad, iPhone, android, mobile, kind, br, iab: iab ? iab[0] : '', fsOk, touch: navigator.maxTouchPoints > 0, label: kind + ' · ' + br + (iab ? ' (' + iab[0] + ')' : '') };
})();

/* ---------- Firebase ---------- */
let db = null, AU = null, OFF = 0;
const SV = () => firebase.database.ServerValue.TIMESTAMP;
const now = () => Date.now() + OFF;          // серверний час (з поправкою годинника пристрою)
function fbInit(name) {
  if (db) return;
  const app = name ? firebase.initializeApp(CFG, name) : firebase.initializeApp(CFG);
  db = app.database(); AU = app.auth(); AU.languageCode = 'uk';
  if (window.__EMU) { db.useEmulator('127.0.0.1', 9000); AU.useEmulator('http://127.0.0.1:9099', { disableWarnings: true }) }   // лише для локальних тестів
  db.ref('.info/serverTimeOffset').on('value', s => { OFF = s.val() || 0 });
}
const T = p => db.ref('tests/' + p);
const winLike = S => !!S && (S.mode === 'window' || S.mode === 'train');   // учень сам починає спробу: «Вікно часу» і тренування           // усе нове лежить у розділі tests
const AE = e => ({
  'auth/invalid-credential': 'Невірний логін (пошта) або пароль', 'auth/wrong-password': 'Невірний логін (пошта) або пароль',
  'auth/user-not-found': 'Невірний логін (пошта) або пароль', 'auth/invalid-email': 'Неправильний формат пошти',
  'auth/too-many-requests': 'Забагато спроб. Зачекайте кілька хвилин', 'auth/network-request-failed': 'Немає з’єднання з інтернетом',
  'auth/operation-not-allowed': 'Вхід вимкнено в налаштуваннях Firebase', 'PERMISSION_DENIED': 'Немає дозволу (перевірте правила Firebase)'
}[e && (e.code || e.message)] || (e && e.message) || 'Помилка');

/* код доступу: 6 символів без схожих 0/O, 1/I/L */
const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const genCode = () => Array.from({ length: 6 }, () => CODE_ABC[Math.floor(Math.random() * CODE_ABC.length)]).join('');
const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

/* ---------- підписи ---------- */
const QTYPES = {
  one: { n: 'Один варіант', i: '◉' }, multi: { n: 'Кілька варіантів', i: '☑' }, tf: { n: 'Так / Ні', i: '⇄' },
  short: { n: 'Коротка відповідь', i: '✎' }, match: { n: 'Відповідності', i: '⇆' }, order: { n: 'Послідовність', i: '↕' },
  gaps: { n: 'Пропуски в тексті', i: '▭' }, essay: { n: 'Розгорнута відповідь', i: '¶' }, img: { n: 'Вибір зображення', i: '🖼' },
  cls: { n: 'Класифікація по групах', i: '🗂' }, tbl: { n: 'Заповнення таблиці', i: '▦' }, sel: { n: 'Виділення фрагментів тексту', i: '🖍' },
  sld: { n: 'Шкала / слайдер', i: '🎚' }, area: { n: 'Область на зображенні', i: '🎯' }, lbl: { n: 'Мітки на зображенні', i: '🏷' },
  calc: { n: 'Обчислювана задача (свої числа в кожного)', i: '🧮' }, poll: { n: 'Опитування / рефлексія (без оцінки)', i: '📊' }, pool: { n: 'Випадкові питання з банку', i: '🎲' }
};
const ST_LBL = { ok: 'Правильно', part: 'Частково', bad: 'Неправильно', none: 'Без відповіді', pend: 'Очікує перевірки' };
const ST_SYM = { ok: '✓', part: '½', bad: '✗', none: '—', pend: '?' };

/* ---------- виклик Apps Script (оцінювання «Вікна часу», журнал у таблиці) ---------- */
async function callScript(op, data, withToken, keepalive) {
  if (!SCRIPT_URL) throw new Error('У config.js не вказано адресу Apps Script (SCRIPT_URL)');
  const body = Object.assign({ op }, data || {});
  if (withToken) body.idToken = await AU.currentUser.getIdToken();
  const r = await fetch(SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), keepalive: !!keepalive });
  if (!r.ok) throw new Error('Apps Script: код ' + r.status);
  return r.json();
}
/* дата для <input type="datetime-local"> і назад */
const toLocalInput = ms => { const d = new Date(ms); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes()) };
const fromLocalInput = s => s ? new Date(s).getTime() : 0;
const fmtDT = ms => fmtDate(ms) + ' ' + fmtHM(ms);

/* короткий текст питання для таблиць (у «пропусках» тексту немає — збираємо з частин) */
const qTitle = q => (q.text && q.text.trim() ? q.text : (q.parts || []).map(p => p.s != null ? p.s : (p.t || '___')).join('')).replace(/[*`]/g, '').replace(/\s+/g, ' ').trim();
/* порівняння відповідей без залежності від порядку ключів (Firebase повертає ключі відсортованими) */
const canon = v => v && typeof v === 'object' ? (Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}') : JSON.stringify(v);
