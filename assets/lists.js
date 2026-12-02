/* Ellenőrzőlisták: kipipálható tételek (localStorage), visszaállítás, ugrás a könyvbeli helyre.
   A pipák kulcsa a tétel szövegének hash-e, így a lista bővülése nem csúsztatja el őket.
   Minden szöveg SB.esc()-en át kerül a HTML-be. */
(function () {
  'use strict';
  var D = SB.data;
  SB.ready(function () {
    var root = document.getElementById('lists-root');
    if (!root) return;
    var lists = D.checklists || [];
    var id = SB.param('id');
    var cl = null;
    lists.forEach(function (x) { if (x.id === id) cl = x; });
    if (cl) renderList(root, cl); else renderIndex(root, lists);
  });

  function countOf(cl, ticks) {
    var n = 0, done = 0;
    cl.sections.forEach(function (s) { s.items.forEach(function (it) { n++; if (ticks[it.k]) done++; }); });
    return { n: n, done: done };
  }
  function tag(cl) {
    var q = SB.data.book.quick;
    if (cl.id === q.start) return '<span class="cl-tag">Indulás előtt</span>';
    if (cl.id === q.emergency) return '<span class="cl-tag em">Vészhelyzet</span>';
    return '';
  }

  function renderIndex(root, lists) {
    var s = SB.load(), q = SB.data.book.quick;
    var ordered = lists.slice().sort(function (a, b) {
      var pa = a.id === q.start ? 0 : a.id === q.emergency ? 1 : 2, pb = b.id === q.start ? 0 : b.id === q.emergency ? 1 : 2;
      return pa - pb;
    });
    var h = '<p class="muted">A könyv fejezetvégi ellenőrzőlistái kipipálható formában. A pipák ezen az eszközön megmaradnak, amíg vissza nem állítod a listát.</p>' +
      '<section class="card"><ul class="cl-index">';
    ordered.forEach(function (cl) {
      var c = countOf(cl, s.lists[cl.id] || {});
      h += '<li><a href="lists.html?id=' + cl.id + '"><span><span class="cl-name">' + tag(cl) + SB.esc(cl.name) + '</span>' +
        '<span class="cl-sub">' + SB.esc(cl.ref) + ' · ' + SB.esc(cl.chapterTitle) + '</span></span>' +
        '<span class="cl-count' + (c.done === c.n ? ' full' : '') + '">' + c.done + '/' + c.n + '</span></a></li>';
    });
    h += '</ul></section>';
    root.innerHTML = h;
  }

  function renderList(root, cl) {
    document.getElementById('lists-h1').textContent = cl.name;
    document.getElementById('topbar-title').textContent = 'Ellenőrzőlista';
    var ticks = (SB.load().lists[cl.id]) || {};
    var c = countOf(cl, ticks);
    var h = '<div class="cl-head"><div class="quiz-head"><span id="cl-cnt">' + c.done + ' / ' + c.n + ' kész</span>' +
      (cl.refOk ? '<a href="' + SB.secHref(cl.ref) + '">A könyvben: ' + SB.esc(cl.ref) + '</a>' : '') + '</div>' +
      '<div class="progress-bar" aria-hidden="true"><span id="cl-bar" style="width:' + Math.round(100 * c.done / c.n) + '%"></span></div></div>';
    if (tag(cl)) h += '<p>' + tag(cl) + '</p>';
    cl.sections.forEach(function (sec, si) {
      h += '<section class="cl-section">' + (sec.title ? '<h2>' + SB.esc(sec.title) + '</h2>' : '') + '<ul class="cl-items">';
      sec.items.forEach(function (it, ii) {
        var iid = 'it-' + si + '-' + ii;
        h += '<li><label for="' + iid + '"><input type="checkbox" id="' + iid + '" data-k="' + it.k + '"' + (ticks[it.k] ? ' checked' : '') + '>' +
          '<span>' + SB.esc(it.t) + '</span></label></li>';
      });
      h += '</ul></section>';
    });
    h += '<button type="button" class="btn btn-danger btn-block" id="reset" style="margin-top:20px">Lista visszaállítása (pipák törlése)</button>' +
      '<a class="btn btn-block" href="lists.html">Összes lista</a>';
    root.innerHTML = h;

    function refresh() {
      var t = SB.load().lists[cl.id] || {}, cc = countOf(cl, t);
      document.getElementById('cl-cnt').textContent = cc.done + ' / ' + cc.n + ' kész';
      document.getElementById('cl-bar').style.width = Math.round(100 * cc.done / cc.n) + '%';
      if (cc.done === cc.n) SB.toast('Minden tétel kipipálva ✓');
    }
    SB.$$('input[data-k]', root).forEach(function (inp) {
      inp.addEventListener('change', function () {
        var k = inp.getAttribute('data-k');
        SB.update(function (s) {
          var t = s.lists[cl.id] || (s.lists[cl.id] = {});
          if (inp.checked) t[k] = 1; else delete t[k];
        });
        refresh();
      });
    });
    document.getElementById('reset').addEventListener('click', function () {
      if (!confirm('Biztosan törlöd a pipákat ezen a listán?')) return;
      SB.update(function (s) { delete s.lists[cl.id]; });
      SB.$$('input[data-k]', root).forEach(function (i) { i.checked = false; });
      refresh();
      SB.toast('A lista visszaállítva');
    });
  }
})();
