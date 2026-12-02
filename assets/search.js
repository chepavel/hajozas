/* Teljes szöveges keresés kliensoldalon. Az index (data/search.js) csak az első kereséskor töltődik be.
   Ékezet- és kisbetűfüggetlen; több szó esetén mindegyiknek szerepelnie kell az alfejezetben.
   Minden szöveg SB.esc()-en át kerül a HTML-be. */
(function () {
  'use strict';
  var D = SB.data;
  var idx = null, loading = false, pending = null;

  SB.ready(function () {
    var inp = document.getElementById('q'), form = document.getElementById('search-form');
    var q0 = SB.param('q');
    if (q0) inp.value = q0;
    var tm;
    inp.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { run(inp.value); }, 200); });
    form.addEventListener('submit', function (e) { e.preventDefault(); run(inp.value); inp.blur(); });
    if (q0) run(q0); else inp.focus();
  });

  function ensure(cb) {
    if (idx) return cb();
    pending = cb;
    if (loading) return;
    loading = true;
    status('Keresőindex betöltése…');
    SB.loadScript('data/search.js', function () {
      idx = (D.search || []).map(function (r) {
        return { ch: r[0], id: r[1], title: r[2], text: r[3], ft: SB.fold(r[2]), fx: SB.fold(r[3]) };
      });
      var p = pending; pending = null; p && p();
    }, function () { status('A keresőindex nem tölthető be.'); });
  }
  function status(t) { document.getElementById('search-status').textContent = t; }

  function run(raw) {
    var q = raw.trim();
    var words = SB.fold(q).split(/\s+/).filter(function (w) { return w.length >= 2; });
    var out = document.getElementById('results');
    if (!words.length) { out.innerHTML = ''; status('Írj be legalább 2 betűt. Az ékezetek nem számítanak.'); return; }
    try { history.replaceState(null, '', 'search.html?q=' + encodeURIComponent(q)); } catch (e) {}
    ensure(function () {
      var hits = [];
      idx.forEach(function (r) {
        var score = 0;
        for (var i = 0; i < words.length; i++) {
          var w = words[i], inT = r.ft.indexOf(w) >= 0, k = r.fx.indexOf(w);
          if (!inT && k < 0) return;
          if (inT) score += 10;
          if (k >= 0) { var c = 0, p = k; while (p >= 0 && c < 20) { c++; p = r.fx.indexOf(w, p + w.length); } score += c; }
        }
        hits.push({ r: r, s: score });
      });
      hits.sort(function (a, b) { return b.s - a.s || a.r.ch - b.r.ch; });
      status(hits.length ? hits.length + ' találat' + (hits.length > 50 ? ' (az első 50)' : '') : 'Nincs találat erre: „' + q + '”.');
      out.innerHTML = hits.slice(0, 50).map(function (h) {
        var r = h.r, c = SB.chapter(r.ch);
        var href = c.file + '?q=' + encodeURIComponent(q) + (r.id !== 'top' ? '#' + r.id : '');
        return '<li><a href="' + SB.esc(href) + '"><span class="r-title">' + SB.esc(r.title || c.title) + '</span>' +
          '<span class="r-ch">' + SB.esc(c.short + ' – ' + c.title) + '</span><span class="r-snip">' + snippet(r, words) + '</span></a></li>';
      }).join('');
    });
  }

  // Kivonat a első találat körül, kiemeléssel. A folded szöveg pozíciói megegyeznek az eredetiével
  // (az NFD-bontás után eltávolított ékezetek miatt nem mindig) – ezért karakterenként illesztünk.
  function snippet(r, words) {
    var text = r.text, f = r.fx;
    if (f.length !== text.length) { f = foldSameLen(text); }
    var pos = -1;
    words.forEach(function (w) { var k = f.indexOf(w); if (k >= 0 && (pos < 0 || k < pos)) pos = k; });
    if (pos < 0) pos = 0;
    var a = Math.max(0, pos - 70), b = Math.min(text.length, pos + 150);
    // szóhatárra igazítás, hogy a kivonat ne csonka szóval („let]”) kezdődjön / végződjön
    if (a > 0) { var sp = text.indexOf(' ', a); if (sp >= 0 && sp < pos) a = sp + 1; }
    if (b < text.length) { var se = text.lastIndexOf(' ', b); if (se > pos + 40) b = se; }
    var sTxt = text.slice(a, b), sF = f.slice(a, b);
    var marks = [];
    words.forEach(function (w) {
      var k = sF.indexOf(w);
      while (k >= 0) { marks.push([k, k + w.length]); k = sF.indexOf(w, k + w.length); }
    });
    marks.sort(function (x, y) { return x[0] - y[0]; });
    var h = '', p = 0;
    marks.forEach(function (m) {
      if (m[0] < p) return;
      h += SB.esc(sTxt.slice(p, m[0])) + '<mark>' + SB.esc(sTxt.slice(m[0], m[1])) + '</mark>'; p = m[1];
    });
    h += SB.esc(sTxt.slice(p));
    return (a > 0 ? '… ' : '') + h + (b < text.length ? ' …' : '');
  }
  function foldSameLen(s) {
    var o = '';
    for (var i = 0; i < s.length; i++) { var c = SB.fold(s[i]); o += c.length === 1 ? c : s[i].toLowerCase(); }
    return o;
  }
})();
