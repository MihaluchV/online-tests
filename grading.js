/* Онлайн-тести · оцінювання (спільний модуль: кабінет учителя, Apps Script, тести в Node).
   Без звернень до сторінки (DOM) і без Firebase: лише чисті функції.
   Формат відповіді (v) за типами:
     one, img(одна)  → id варіанта        multi, img(кілька) → [id, …]
     tf              → true / false       short              → рядок
     match           → {idЛіворуч: idПраворуч}               order → [id, …] у порядку учня
     gaps            → {idПропуску: рядок}                   essay → рядок (оцінює вчитель)
     cls (класифікація) → {idКартки: idГрупи | '_'}         tbl (таблиця) → {r0c1: рядок | true/false}
     sel (виділення)    → [idФрагмента, …]                   sld (шкала)   → число або [від, до]
     area (області)     → [idОбласті, …] або точки [[x%, y%], …] (режим «позначка»)
     lbl (мітки)        → {idЗони: idМітки}
   Ключ (k) лежить окремо від питання й ніколи не потрапляє до учня. */
var GR = (function () {
  'use strict';
  // латинські літери, схожі на кириличні (лише в словах, де вже є кирилиця)
  var LAT2CYR = { a: 'а', e: 'е', i: 'і', o: 'о', p: 'р', c: 'с', x: 'х', y: 'у', A: 'А', B: 'В', E: 'Е', I: 'І', K: 'К', M: 'М', H: 'Н', O: 'О', P: 'Р', C: 'С', T: 'Т', X: 'Х' };
  var CYR = /[\u0400-\u04FF]/;

  function norm(s, cs) {
    var t = String(s == null ? '' : s);
    if (t.normalize) t = t.normalize('NFC');
    t = t.replace(/[\u2019\u02BC\u2018`\u00B4]/g, "'")      // апострофи
      .replace(/[\u00A0\u2007\u202F]/g, ' ')                 // нерозривні пробіли
      .replace(/[\u2010-\u2015\u2212]/g, '-')                // тире й мінуси
      .replace(/(\d),(\d)/g, '$1.$2')                        // кома в числах
      .replace(/\s+/g, ' ').trim();
    t = t.split(' ').map(function (w) {
      if (!CYR.test(w)) return w;
      return w.replace(/[aeiopcxyABEIKMHOPCTX]/g, function (ch) { return LAT2CYR[ch] || ch; });
    }).join(' ');
    return cs ? t : t.toLowerCase();
  }

  function num(s) {
    var t = String(s == null ? '' : s).replace(/[\s\u00A0]/g, '').replace(',', '.').replace(/[\u2212]/g, '-');
    if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return NaN;
    return parseFloat(t);
  }

  function isEmpty(type, v) {
    if (v == null || v === '') return true;
    if (type === 'tf') return typeof v !== 'boolean';
    if (Array.isArray(v)) return v.length === 0;
    if (typeof v === 'object') {
      for (var k in v) if (v[k] != null && String(v[k]).trim() !== '') return false;
      return true;
    }
    return String(v).trim() === '';
  }

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function arr(v) { return Array.isArray(v) ? v : (v == null ? [] : Object.keys(v).map(function (k) { return v[k]; })); }

  function choice(q, k, v, multi) {
    var C = arr(k.c);
    if (!multi) return C.indexOf(Array.isArray(v) ? v[0] : v) >= 0 ? 1 : 0;
    var sel = arr(v), all = arr(q.opts).map(function (o) { return o.id; });
    var W = all.filter(function (id) { return C.indexOf(id) < 0; });
    if (!C.length) return 0;
    if (all.length > 1 && sel.length >= all.length && W.length) return 0;  // обрано все підряд
    var good = 0, bad = 0;
    sel.forEach(function (id) { if (C.indexOf(id) >= 0) good++; else bad++; });
    var pen = k.pen == null ? 1 : +k.pen;
    return clamp01(good / C.length - (W.length ? pen * bad / W.length : 0));
  }

  function textOk(ans, accepted, cs, isNum, tol) {
    if (isNum) {
      var x = num(ans);
      if (isNaN(x)) return false;
      var t = Math.abs(+tol || 0);
      return accepted.some(function (a) { var y = num(a); return !isNaN(y) && Math.abs(x - y) <= t + 1e-9; });
    }
    var n = norm(ans, cs);
    return accepted.some(function (a) { return norm(a, cs) === n; });
  }

  /* ---------- геометрія областей (координати у % від ширини й висоти зображення) ---------- */
  function inShape(p, s) {
    var x = +p[0], y = +p[1];
    if (!s || isNaN(x) || isNaN(y)) return false;
    if (s.sh === 'r') return x >= s.x - 1e-9 && x <= s.x + s.w + 1e-9 && y >= s.y - 1e-9 && y <= s.y + s.h + 1e-9;
    if (s.sh === 'e') { var dx = (x - s.x) / (s.rx || 1e-9), dy = (y - s.y) / (s.ry || 1e-9); return dx * dx + dy * dy <= 1 + 1e-9 }
    if (s.sh === 'p') {
      var P = arr(s.pts), ins = false;
      for (var i = 0, j = P.length - 1; i < P.length; j = i++) {
        var xi = +P[i][0], yi = +P[i][1], xj = +P[j][0], yj = +P[j][1];
        if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-12) + xi)) ins = !ins;
      }
      return ins;
    }
    return false;
  }
  /* бал за одне число шкали: 1 у допуску, f2 у розширеному допуску */
  function near(x, v, k) {
    x = +x; v = +v; if (isNaN(x) || isNaN(v)) return 0;
    var d = Math.abs(x - v), t = Math.abs(+k.tol || 0), t2 = Math.abs(+k.tol2 || 0);
    if (d <= t + 1e-9) return 1;
    if (t2 > t && d <= t2 + 1e-9) return k.f2 == null ? 0.5 : clamp01(+k.f2);
    return 0;
  }
  function cellOk(ck, a, cs) {
    if (!ck) return false;
    if ('b' in ck) return (a === true || a === 'true') === !!ck.b;
    if (a == null || String(a).trim() === '') return false;
    if ('v' in ck) return String(a) === String(ck.v);
    var acc = arr(ck.a), allNum = acc.length && acc.every(function (x) { return !isNaN(num(x)) });
    return textOk(a, acc, cs, allNum && !isNaN(num(a)), ck.tol) || (allNum && textOk(a, acc, cs, false, 0));
  }

  /* Частка правильності 0…1 для одного питання; null — відповіді немає або чекає ручної перевірки */
  function frac(q, k, v, man) {
    k = k || {};
    var t = q.t;
    if (t === 'essay') return man == null ? null : clamp01(+man);
    if (man != null) return clamp01(+man);              // ручна правка вчителя має пріоритет
    if (isEmpty(t, v)) return null;
    switch (t) {
      case 'one': return choice(q, k, v, false);
      case 'multi': return choice(q, k, v, true);
      case 'img': return choice(q, k, v, !!q.multi);
      case 'tf': return v === !!k.v ? 1 : 0;
      case 'short': return textOk(v, arr(k.a), !!k.cs, !!k.num, k.tol) ? 1 : 0;
      case 'match': {
        var m = k.m || {}, ids = Object.keys(m), ok = 0;
        if (!ids.length) return 0;
        ids.forEach(function (l) { if (v && v[l] === m[l]) ok++; });
        return ok / ids.length;
      }
      case 'order': {
        var o = arr(k.o), sv = arr(v), good = 0;
        if (!o.length) return 0;
        o.forEach(function (id, i) { if (sv[i] === id) good++; });
        return good / o.length;
      }
      case 'gaps': {
        var g = k.g || {}, gids = Object.keys(g), hit = 0;
        if (!gids.length) return 0;
        gids.forEach(function (id) {
          var gk = g[id] || {}, a = v ? v[id] : null;
          if (a == null || String(a).trim() === '') return;
          if (gk.sel) { if (String(a) === String(gk.c)) hit++; }
          else if (textOk(a, arr(gk.a), !!k.cs, false, 0)) hit++;
        });
        return hit / gids.length;
      }
      case 'cls': {
        var cg = k.g || {}, cids = Object.keys(cg), cok = 0;
        if (!cids.length) return 0;
        cids.forEach(function (id) { if (v && v[id] != null && String(v[id]) === String(cg[id])) cok++; });
        return cok / cids.length;
      }
      case 'tbl': {
        var tc = k.c || {}, tids = Object.keys(tc), tok = 0;
        if (!tids.length) return 0;
        tids.forEach(function (id) { if (cellOk(tc[id], v ? v[id] : null, !!k.cs)) tok++; });
        return tok / tids.length;
      }
      case 'sel': return choice({ opts: arr(q.parts).filter(function (p) { return p && p.id; }) }, k, v, true);
      case 'sld': {
        if (q.range) {
          var rv = arr(v), rk = arr(k.v);
          if (rv.length < 2 || rk.length < 2) return 0;
          var lo = Math.min(+rv[0], +rv[1]), hi = Math.max(+rv[0], +rv[1]);
          return (near(lo, Math.min(+rk[0], +rk[1]), k) + near(hi, Math.max(+rk[0], +rk[1]), k)) / 2;
        }
        return near(Array.isArray(v) ? v[0] : v, Array.isArray(k.v) ? k.v[0] : k.v, k);
      }
      case 'area': {
        if (q.mode !== 'pin') return choice({ opts: arr(q.regs) }, k, v, true);
        var R = arr(k.r), pts = arr(v).filter(function (p) { return p && arr(p).length >= 2; }).map(arr);
        if (!R.length) return 0;
        var used = {}, hits = 0;
        pts.forEach(function (p) {
          for (var i = 0; i < R.length; i++) if (!used[i] && inShape(p, R[i])) { used[i] = 1; hits++; return; }
        });
        var pen = k.pen == null ? 1 : +k.pen, extra = Math.max(0, pts.length - R.length);
        return clamp01(hits / R.length - pen * extra / R.length);
      }
      case 'lbl': {
        var z = k.z || {}, zids = Object.keys(z), zok = 0, L = {};
        if (!zids.length) return 0;
        arr(q.labels).forEach(function (l) { if (l) L[l.id] = norm(l.t, false); });
        zids.forEach(function (id) {
          var a = v ? v[id] : null;
          if (a == null) return;
          if (String(a) === String(z[id]) || (L[a] != null && L[a] === L[z[id]])) zok++;
        });
        return zok / zids.length;
      }
    }
    return 0;
  }

  function status(q, f, v) {
    if (f == null) return q.t === 'essay' && !isEmpty('essay', v) ? 'pend' : 'none';
    if (f >= 1 - 1e-9) return 'ok';
    if (f <= 1e-9) return 'bad';
    return 'part';
  }

  function grade12(pct) { return Math.max(1, Math.min(12, Math.round(12 * pct / 100 + 1e-9))); }
  function r2(x) { return Math.round(x * 100) / 100; }

  /* Оцінювання спроби.
     qs — {id: питання}, order — [id…], keys — {id: ключ}, ans — {id: {v}} або {id: v},
     man — {id: частка} (ручні оцінки), opt — {partial: true|false} типове для тесту */
  function attempt(qs, order, keys, ans, man, opt) {
    opt = opt || {};
    var res = { sc: 0, mx: 0, q: {}, cnt: { ok: 0, part: 0, bad: 0, none: 0, pend: 0 } };
    (order || Object.keys(qs)).forEach(function (id) {
      var q = qs[id]; if (!q) return;
      var a = ans && ans[id], v = a && typeof a === 'object' && !Array.isArray(a) && 'v' in a ? a.v : a;
      var m = man && man[id] != null ? man[id] : null;
      var f = frac(q, keys && keys[id], v, m);
      var st = status(q, f, v);
      var pts = q.pts == null ? 1 : +q.pts;
      var partial = q.partial == null ? opt.partial !== false : !!q.partial;
      var eff = f == null ? 0 : (partial || m != null ? f : (st === 'ok' ? 1 : 0));
      var s = r2(eff * pts);
      res.mx += pts; res.sc += s;
      res.cnt[st]++;
      res.q[id] = { f: f == null ? null : r2(f), s: s, st: st };
    });
    res.sc = r2(res.sc); res.mx = r2(res.mx);
    res.pct = res.mx ? Math.round(res.sc / res.mx * 1000) / 10 : 0;
    res.gr = grade12(res.pct);
    res.pend = res.cnt.pend > 0;
    return res;
  }

  return { norm: norm, num: num, inShape: inShape, isEmpty: isEmpty, frac: frac, status: status, attempt: attempt, grade12: grade12 };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = GR;
