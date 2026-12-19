/* Онлайн-тести · зображення до питань: стиснення і завантаження в репозиторій через GitHub API.
   Токен беремо з кабінету сайту-хаба (hub/gh/{uid}: owner, token). Без токена — маленьке зображення прямо в базу. */
const IMG = (() => {
  let G = undefined;            // кеш токена
  const local = {};             // шлях → dataURL (показ одразу, поки GitHub Pages публікує файл)
  async function token() {
    if (G !== undefined) return G;
    try { const v = (await db.ref('hub/gh/' + TA.uid).once('value')).val(); G = v && v.token && v.owner ? v : null } catch (e) { G = null }
    return G;
  }
  const api = (g, path, opt = {}) => fetch('https://api.github.com/repos/' + encodeURIComponent(g.owner) + '/' + encodeURIComponent(IMG_REPO.repo) + (path ? '/' + path : ''),
    Object.assign({ cache: 'no-store' }, opt, { headers: Object.assign({ Authorization: 'Bearer ' + g.token, Accept: 'application/vnd.github+json' }, opt.headers || {}) }));
  async function check() {
    const g = await token(); if (!g) return { ok: false, msg: 'Токен не знайдено' };
    try {
      const r = await api(g, '');
      if (r.status === 404) return { ok: false, msg: 'Репозиторій ' + g.owner + '/' + IMG_REPO.repo + ' не знайдено або токен не має до нього доступу. Додайте репозиторій до токена (Repository access).' };
      if (r.status === 401) return { ok: false, msg: 'Токен недійсний або прострочений. Створіть новий у кабінеті сайту-хаба.' };
      if (!r.ok) return { ok: false, msg: 'GitHub відповів кодом ' + r.status + '. Перевірте права токена (Contents: Read and write).' };
      const j = await r.json();
      if (j.permissions && !j.permissions.push) return { ok: false, msg: 'Токен має доступ лише на читання. Потрібно: Contents — Read and write.' };
      return { ok: true };
    } catch (e) { return { ok: false, msg: 'Не вдалося звернутися до GitHub (' + (e && e.message || 'мережа') + '). Перевірте інтернет або спробуйте пізніше.' } }
  }
  /* стиснення: до 1600 px, WebP (або JPEG, якщо браузер не вміє WebP), ~200 КБ */
  function loadImg(file) {
    return new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(im) }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('Це не зображення')) }; im.src = u });
  }
  const toBlob = (c, type, q) => new Promise(r => c.toBlob(b => r(b), type, q));
  async function compress(file, maxSide = 1600, target = 210000) {
    if (file.type === 'image/svg+xml' || file.type === 'image/gif') return { blob: file, ext: file.type === 'image/gif' ? 'gif' : 'svg', w: 0, h: 0 };
    const im = await loadImg(file);
    let w = im.naturalWidth, h = im.naturalHeight; const k = Math.min(1, maxSide / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
    let type = 'image/webp', q = .85, b = await toBlob(c, type, q);
    if (!b || b.type !== 'image/webp') { type = 'image/jpeg'; b = await toBlob(c, type, q) }
    while (b && b.size > target && q > .45) { q -= .1; b = await toBlob(c, type, q) }
    let scale = 1; while (b && b.size > target * 1.5 && scale > .4) { scale -= .15; const c2 = document.createElement('canvas'); c2.width = Math.round(w * scale); c2.height = Math.round(h * scale); c2.getContext('2d').drawImage(c, 0, 0, c2.width, c2.height); b = await toBlob(c2, type, q) }
    return { blob: b, ext: type === 'image/webp' ? 'webp' : 'jpg', w, h };
  }
  const b64 = blob => new Promise(r => { const f = new FileReader(); f.onload = () => r(String(f.result)); f.readAsDataURL(blob) });
  /* завантажити: повертає адресу (відносну, з цього ж сайту) або dataURL */
  async function upload(file, tid) {
    const { blob, ext } = await compress(file);
    const data = await b64(blob);
    const g = await token();
    if (!g) {
      if (blob.size <= 62000) return data;
      throw new Error('Зображення завелике для збереження без токена GitHub (' + Math.round(blob.size / 1024) + ' КБ). Налаштуйте токен або зменште картинку.');
    }
    const name = Date.now().toString(36) + uid8().slice(0, 4) + '.' + ext;
    const path = IMG_REPO.dir + '/' + tid + '/' + name;
    const r = await api(g, 'contents/' + path.split('/').map(encodeURIComponent).join('/'), {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Зображення до тесту ' + tid, content: data.split(',')[1], branch: IMG_REPO.branch })
    });
    if (!r.ok) {
      if (blob.size <= 62000) return data;
      const t = r.status === 404 ? 'немає доступу до репозиторію ' + IMG_REPO.repo : r.status === 401 ? 'токен недійсний' : 'код ' + r.status;
      throw new Error('GitHub не прийняв файл: ' + t);
    }
    local[path] = data;
    return path;
  }
  /* показ у редакторі: свіжі файли — з пам’яті, поки сайт ще не оновився */
  const src = u => (u && local[u]) || u || '';
  /* вибір файлу (або вставка з буфера) */
  function pick() {
    return new Promise(res => {
      const inp = el('input', { type: 'file', accept: 'image/*', style: 'display:none' });
      inp.onchange = () => { res(inp.files[0] || null); inp.remove() };
      document.body.append(inp); inp.click();
      setTimeout(() => { if (!inp.files || !inp.files.length) { /* вікно закрили без файлу */ } }, 0);
    });
  }
  /* перевірити, чи доступні файли на сайті (GitHub Pages публікує 1–2 хв) */
  async function missing(urls) {
    const out = [];
    await Promise.all(urls.filter(u => u && !u.startsWith('data:')).map(async u => {
      try { const r = await fetch(u, { method: 'HEAD', cache: 'no-store' }); if (!r.ok) out.push(u) } catch (e) { out.push(u) }
    }));
    return out;
  }
  return { token, check, upload, pick, src, missing, compress };
})();

/* елемент вибору зображення в редакторі: прев'ю + кнопки; cb(url|null) */
function imgField(url, tid, cb, label = 'Зображення') {
  const box = el('div', { class: 'imgpick' });
  const draw = u => {
    box.textContent = '';
    if (u) box.append(el('img', { src: IMG.src(u), alt: '' }));
    const add = el('button', { type: 'button', class: 'g small' }, u ? '↺ Замінити' : '🖼 ' + label);
    add.onclick = async () => { const f = await IMG.pick(); if (f) put(f, add) };
    box.append(add);
    if (u) box.append(el('button', { type: 'button', class: 'g small', onclick: () => { cb(null); draw(null) } }, '✕ Прибрати'));
    box.append(el('span', { class: 'mu small' }, u ? '' : 'або вставте з буфера (Ctrl+V), коли курсор у тексті питання'));
  };
  const put = async (f, b) => {
    const o = b ? b.textContent : ''; if (b) { b.disabled = true; b.textContent = 'Завантажую…' }
    try { const u = await IMG.upload(f, tid); cb(u); draw(u) } catch (e) { toast(e.message || 'Не вдалося завантажити зображення', 'err', 7000); if (b) { b.disabled = false; b.textContent = o } }
  };
  draw(url);
  box.putFile = f => put(f, null);
  return box;
}
