/* Онлайн-тести · контроль фокусу сторінки під час тесту.
   Вихід = сторінка прихована (інша вкладка, застосунок, згорнуте вікно), втрачено фокус (клік в інше вікно)
   або вихід із повноекранного режиму. Виходи, коротші за поріг minMs, не рахуються. */
function FocusWatch(o) {
  const minMs = o.minMs == null ? 1500 : o.minMs;
  let out = null, stopped = false, pendingBlur = null;
  const t = () => (o.now ? o.now() : Date.now());
  const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  function begin(why) {
    if (stopped || out) return;
    out = { a: t(), why };
    o.onOut && o.onOut(out);
  }
  function end() {
    if (!out) return;
    const b = t(), seg = { a: out.a, b, why: out.why };
    out = null;
    if (b - seg.a >= minMs) o.onBack && o.onBack(seg); else o.onCancel && o.onCancel(seg);
  }
  const onVis = () => { if (document.hidden) begin('hidden'); else if (document.hasFocus()) end() };
  // blur без прихованої сторінки: інше вікно, Alt+Tab, клік у панель задач. Чекаємо трохи, щоб відсіяти діалоги браузера
  const onBlur = () => { clearTimeout(pendingBlur); pendingBlur = setTimeout(() => { if (!document.hasFocus() && !stopped) begin('blur') }, 300) };
  const onFocus = () => { clearTimeout(pendingBlur); if (!document.hidden) end() };
  const onFs = () => { if (!isFs() && o.wantFs && o.wantFs()) { begin('fs'); o.onFsExit && o.onFsExit() } else if (isFs() && out && out.why === 'fs') end() };
  const onHide = () => { if (!out) begin('hidden') };
  document.addEventListener('visibilitychange', onVis);
  addEventListener('blur', onBlur); addEventListener('focus', onFocus);
  document.addEventListener('fullscreenchange', onFs); document.addEventListener('webkitfullscreenchange', onFs);
  addEventListener('pagehide', onHide);
  return {
    isOut: () => !!out,
    openSince: () => out ? out.a : 0,
    stop() {
      stopped = true; clearTimeout(pendingBlur);
      document.removeEventListener('visibilitychange', onVis); removeEventListener('blur', onBlur); removeEventListener('focus', onFocus);
      document.removeEventListener('fullscreenchange', onFs); document.removeEventListener('webkitfullscreenchange', onFs); removeEventListener('pagehide', onHide);
    },
    requestFs() {
      const d = document.documentElement, f = d.requestFullscreen || d.webkitRequestFullscreen;
      if (!f || DEV.iPhone) return Promise.resolve(false);
      try { const p = f.call(d, { navigationUI: 'hide' }); return (p && p.then ? p : Promise.resolve()).then(() => { if (out && out.why === 'fs') end(); return true }, () => false) } catch (e) { return Promise.resolve(false) }
    },
    isFs
  };
}
