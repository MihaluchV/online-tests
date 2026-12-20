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
     calc (обчислюване) → число (у кожного учня свої числа: їх дає «зерно» спроби)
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
  /* ---------- відтворюваний випадковий генератор (зерно → ті самі числа в браузері й Apps Script) ---------- */
  function rng(seed) {
    var h = 1779033703 ^ String(seed).length, str = String(seed), i;
    for (i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19) }
    h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16;
    var a = h >>> 0;
    return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
  }
  function shuffle(list, seed) {
    var a = list.slice(), r = rng(seed), i, j, x;
    for (i = a.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); x = a[i]; a[i] = a[j]; a[j] = x }
    return a;
  }
  /* які питання дістались учневі: S.draw = [{ids:[…], n}] — з кожної групи n випадкових за зерном спроби */
  /* набір питань учня: персональний набір (робота над помилками, S.per[ключ учня]) і випадкова вибірка (S.draw) */
  function qset(S, seed, sk) {
    var order = arr(S && S.order), D = arr(S && S.draw), drop = {};
    if (S && S.per && sk != null) { var mine = arr(S.per[sk]); order = order.filter(function (id) { return mine.indexOf(id) >= 0 }) }
    D.forEach(function (g, gi) {
      if (!g) return;
      var ids = arr(g.ids).filter(function (id) { return order.indexOf(id) >= 0 });
      var n = Math.max(0, Math.min(+g.n || ids.length, ids.length));
      shuffle(ids, String(seed) + '|d' + gi).slice(n).forEach(function (id) { drop[id] = 1 });
    });
    return order.filter(function (id) { return !drop[id] });
  }

  /* ---------- обчислювач формул без eval ----------
     числа, змінні, + − × ÷ * / ^ ** % //, дужки, функції sqrt abs round floor ceil min max log ln lg log2 log10 exp pow sin cos tan, сталі pi, e */
  var FN = {
    sqrt: function (x) { if (x < 0) throw new Error('корінь з від’ємного числа'); return Math.sqrt(x) },
    abs: Math.abs, floor: Math.floor, ceil: Math.ceil, exp: Math.exp, sin: Math.sin, cos: Math.cos, tan: Math.tan,
    round: function (x, n) { var p = Math.pow(10, n || 0); return Math.sign(x) * Math.round(Math.abs(x) * p + 1e-9) / p },
    min: function () { return Math.min.apply(null, arguments) }, max: function () { return Math.max.apply(null, arguments) },
    log: function (x, b) { if (x <= 0) throw new Error('логарифм неплюсового числа'); return b == null ? Math.log(x) : Math.log(x) / Math.log(b) },
    ln: function (x) { return FN.log(x) }, lg: function (x) { FN.log(x); return Math.log10 ? Math.log10(x) : Math.log(x) / Math.LN10 }, log10: function (x) { return FN.lg(x) }, log2: function (x) { FN.log(x); return Math.log2 ? Math.log2(x) : Math.log(x) / Math.LN2 },
    pow: function (x, y) { return Math.pow(x, y) }
  };
  var CONST = { pi: Math.PI, e: Math.E };
  var LP = String.fromCharCode(40), RP = String.fromCharCode(41);   // ( і ) без дужок у лапках — щоб редактори коду не збивалися
  function parseExpr(src) {
    var s = String(src || '').replace(/×/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/\*\*/g, '^'), p = 0;
    function ws() { while (p < s.length && /\s/.test(s[p])) p++ }
    function err(m) { throw new Error(m + (p < s.length ? ', позиція ' + (p + 1) : '')) }
    function peek(t) { ws(); return s.substr(p, t.length) === t }
    function eat(t) { if (peek(t)) { p += t.length; return true } return false }
    function add() { var n = mul(); for (;;) { if (eat('+')) n = ['+', n, mul()]; else if (peek('-')) { p++; n = ['-', n, mul()] } else return n } }
    function mul() {
      var n = un();
      for (;;) {
        if (eat('//')) n = ['//', n, un()]; else if (eat('*')) n = ['*', n, un()]; else if (eat('/')) n = ['/', n, un()]; else if (eat('%')) n = ['%', n, un()]; else return n;
      }
    }
    function un() { if (eat('-')) return ['neg', un()]; if (eat('+')) return un(); return pw() }
    function pw() { var b = prim(); if (eat('^')) return ['^', b, un()]; return b }
    function prim() {
      ws();
      var m = /^(\d+\.?\d*|\.\d+)(e[-+]?\d+)?/i.exec(s.slice(p));
      if (m) { p += m[0].length; return ['n', parseFloat(m[0])] }
      m = /^[A-Za-z_\u0400-\u04FF][A-Za-z0-9_\u0400-\u04FF]*/.exec(s.slice(p));
      if (m) {
        p += m[0].length; var id = m[0];
        if (eat(LP)) {
          if (!FN[id.toLowerCase()]) err('невідома функція «' + id + '»');
          var args = []; if (!eat(RP)) { do { args.push(add()) } while (eat(',') || eat(';')); if (!eat(RP)) err('бракує закривальної дужки') }
          return ['f', id.toLowerCase(), args];
        }
        return ['v', id];
      }
      if (eat(LP)) { var n = add(); if (!eat(RP)) err('бракує закривальної дужки'); return n }
      err(p >= s.length ? 'формула обривається' : 'незрозумілий символ «' + s[p] + '»');
    }
    var tree = add(); ws(); if (p < s.length) err('зайвий символ «' + s[p] + '»');
    return tree;
  }
  function evalTree(t, vars) {
    switch (t[0]) {
      case 'n': return t[1];
      case 'v': if (vars && Object.prototype.hasOwnProperty.call(vars, t[1])) return +vars[t[1]]; if (CONST.hasOwnProperty(t[1].toLowerCase())) return CONST[t[1].toLowerCase()]; throw new Error('невідома змінна «' + t[1] + '»');
      case 'neg': return -evalTree(t[1], vars);
      case 'f': return FN[t[1]].apply(null, t[2].map(function (a) { return evalTree(a, vars) }));
    }
    var a = evalTree(t[1], vars), b = evalTree(t[2], vars);
    switch (t[0]) {
      case '+': return a + b; case '-': return a - b; case '*': return a * b; case '^': return Math.pow(a, b);
      case '/': if (b === 0) throw new Error('ділення на нуль'); return a / b;
      case '//': if (b === 0) throw new Error('ділення на нуль'); return Math.floor(a / b);
      case '%': if (b === 0) throw new Error('ділення на нуль'); return a - b * Math.floor(a / b);
    }
    throw new Error('помилка формули');
  }
  /* обчислити формулу; кидає помилку з поясненням українською */
  function expr(src, vars) {
    var r = evalTree(parseExpr(src), vars);
    if (typeof r !== 'number' || !isFinite(r)) throw new Error('результат не є числом');
    return r;
  }
  function exprVars(src) { var out = []; (function walk(t) { if (t[0] === 'v' && !CONST.hasOwnProperty(t[1].toLowerCase()) && out.indexOf(t[1]) < 0) out.push(t[1]); if (t[0] === 'f') t[2].forEach(walk); else if (t.length === 3 && typeof t[1] === 'object') { walk(t[1]); walk(t[2]) } else if (t[0] === 'neg') walk(t[1]) })(parseExpr(src)); return out }
  var dec = function (x) { var t = String(x); if (/e-/i.test(t)) return +t.split('e-')[1]; return t.indexOf('.') >= 0 ? t.split('.')[1].length : 0 };
  /* числа обчислюваного питання для конкретної спроби */
  function calcVals(q, seed) {
    var r = rng(String(seed) + '|' + q.id), out = {};
    arr(q.vars).forEach(function (vv) {
      if (!vv || !vv.n) return;
      var mn = +vv.min, mx = +vv.max, st = +vv.step > 0 ? +vv.step : 1;
      if (!(mx >= mn)) { out[vv.n] = mn; return }
      var cnt = Math.floor((mx - mn) / st + 1e-9) + 1, d = Math.max(dec(st), dec(mn));
      out[vv.n] = +(mn + Math.floor(r() * cnt) * st).toFixed(d);
    });
    return out;
  }
  function calcAnswer(k, vals) { var x = expr(k.f, vals); return k.dp == null || k.dp === '' ? x : FN.round(x, +k.dp) }
  function calcText(q, vals) {
    return String(q.text || '').replace(/\{([A-Za-z_\u0400-\u04FF][A-Za-z0-9_\u0400-\u04FF]*)\}/g, function (m, n) { return n in vals ? String(vals[n]).replace('.', ',') : m });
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

  /* Частка правильності 0…1 для одного питання; null — відповіді немає або чекає ручної перевірки.
     seed — зерно спроби (потрібне лише для обчислюваних питань) */
  function frac(q, k, v, man, seed) {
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
      case 'calc': {
        var c, x = num(v);
        try { c = calcAnswer(k, calcVals(q, seed == null ? '' : seed)) } catch (e) { return 0 }
        if (isNaN(x)) return 0;
        var half = k.dp == null || k.dp === '' ? 0 : 0.5 * Math.pow(10, -(+k.dp));
        var t1 = Math.max(Math.abs(+k.tol || 0), Math.abs(c) * Math.abs(+k.tp || 0) / 100, half);
        return near(x, c, { tol: t1, tol2: +k.tol2 > t1 ? +k.tol2 : 0, f2: k.f2 });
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
     man — {id: частка} (ручні оцінки), opt — {partial: true|false} типове для тесту,
     opt.hints — {id: час відкриття підказки}, opt.until — коли спробу здано: підказка, відкрита до цього моменту,
     зменшує бал питання до q.hk % (типово 70 %) */
  function attempt(qs, order, keys, ans, man, opt) {
    opt = opt || {};
    var res = { sc: 0, mx: 0, q: {}, cnt: { ok: 0, part: 0, bad: 0, none: 0, pend: 0 } };
    (order || Object.keys(qs)).forEach(function (id) {
      var q = qs[id]; if (!q || q.t === 'poll') return;           // опитування не оцінюється
      var a = ans && ans[id], v = a && typeof a === 'object' && !Array.isArray(a) && 'v' in a ? a.v : a;
      var m = man && man[id] != null ? man[id] : null;
      var f = frac(q, keys && keys[id], v, m, opt.seed);
      var st = status(q, f, v);
      var pts = q.pts == null ? 1 : +q.pts;
      var partial = q.partial == null ? opt.partial !== false : !!q.partial;
      var eff = f == null ? 0 : (partial || m != null ? f : (st === 'ok' ? 1 : 0));
      var ht = opt.hints && opt.hints[id], hinted = !!ht && (!opt.until || ht <= opt.until);
      var hk = hinted ? Math.max(0, Math.min(100, q.hk == null ? 70 : +q.hk)) / 100 : 1;
      var s = r2(eff * pts * hk);
      res.mx += pts; res.sc += s;
      res.cnt[st]++;
      res.q[id] = { f: f == null ? null : r2(f), s: s, st: st };
      if (hinted) { res.q[id].h = 1; res.hn = (res.hn || 0) + 1 }
    });
    res.sc = r2(res.sc); res.mx = r2(res.mx);
    res.pct = res.mx ? Math.round(res.sc / res.mx * 1000) / 10 : 0;
    res.gr = grade12(res.pct);
    res.pend = res.cnt.pend > 0;
    return res;
  }

  return { rng: rng, shuffle: shuffle, qset: qset, expr: expr, exprVars: exprVars, parseExpr: parseExpr, calcVals: calcVals, calcAnswer: calcAnswer, calcText: calcText, norm: norm, num: num, inShape: inShape, isEmpty: isEmpty, frac: frac, status: status, attempt: attempt, grade12: grade12 };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = GR;
