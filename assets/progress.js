/* Haladás: fejezetek, kvízek, kártyák, listák, könyvjelzők + beállítások, export/import, törlés.
   Minden szöveg SB.esc()-en át kerül a HTML-be (az importált adat is). */
(function () {
  'use strict';
  var D = SB.data;
  SB.ready(function () {
    render();
    settings();
  });

  function num(x) { x = +x; return isFinite(x) ? x : 0; }

  function render() {
    var root = document.getElementById('progress-root');
    var s = SB.load(), b = D.book, chs = b.chapters;
    var nread = chs.filter(function (c) { return s.read[c.n]; }).length;
    var quizChs = chs.filter(function (c) { return c.quiz; });
    var quizDone = quizChs.filter(function (c) { return s.quiz[c.n] && num(s.quiz[c.n].attempts) > 0; });
    var avg = quizDone.length ? Math.round(quizDone.reduce(function (a, c) { return a + num(s.quiz[c.n].bestPct); }, 0) / quizDone.length) : 0;
    var cs = SB.cardStats();
    var lists = D.checklists || [];
    var h = '<div class="stats">' +
      '<div class="stat"><b>' + nread + '/' + chs.length + '</b><span>fejezet olvasva</span></div>' +
      '<div class="stat"><b>' + (quizDone.length ? avg + '%' : '–') + '</b><span>kvíz átlag (' + quizDone.length + '/' + quizChs.length + ')</span></div>' +
      '<div class="stat"><b>' + cs.seen + '/' + cs.total + '</b><span>kártya tanulva</span></div></div>';

    // Könyvjelzők
    h += '<section class="card" aria-labelledby="bm-h"><h2 id="bm-h">Könyvjelzők</h2>';
    if (!s.bookmarks.length) {
      h += '<p class="muted small">Még nincs könyvjelződ. Olvasás közben az alfejezetcímek melletti szalag ikonnal tehetsz le egyet.</p>';
    } else {
      h += '<ul class="bm-list">';
      s.bookmarks.forEach(function (bm, i) {
        var c = SB.chapter(bm.ch);
        if (!c) return;
        h += '<li><a href="' + c.file + '#' + SB.esc(bm.id) + '">' + SB.esc(bm.t) + '<small>' + SB.esc(c.short) + ' · ' + SB.esc(c.title) + '</small></a>' +
          '<button type="button" class="icon-btn" data-del="' + i + '" aria-label="Könyvjelző törlése: ' + SB.esc(bm.t) + '">' +
          '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 7h12l-1 14H7zm3-4h6l1 2h4v2H4V5h4z"/></svg></button></li>';
      });
      h += '</ul>';
    }
    h += '</section>';

    // Fejezetek
    h += '<section class="card" aria-labelledby="pc-h"><h2 id="pc-h">Fejezetek</h2>';
    chs.forEach(function (c) {
      var q = s.quiz[c.n], pos = s.pos[c.n];
      var r = [];
      if (s.read[c.n]) r.push('✓ olvasva'); else if (pos && num(pos.pct) > 3) r.push(num(pos.pct) + '%');
      if (c.quiz) r.push(q && num(q.attempts) ? 'kvíz ' + num(q.bestPct) + '%' : 'kvíz –');
      h += '<div class="prog-row"><a href="' + c.file + '">' + SB.esc(c.n ? c.n + '. ' + c.title : c.title) + '</a><span class="r">' + SB.esc(r.join(' · ')) + '</span></div>';
    });
    h += '</section>';

    // Kártyák
    h += '<section class="card" aria-labelledby="pk-h"><h2 id="pk-h">Fogalomkártyák</h2>' +
      '<p>Ma esedékes: <b>' + cs.due + '</b> · ma még új: <b>' + SB.newLeftToday() + '</b> · 5. dobozban: <b>' + cs.mastered + '</b></p>' +
      '<p class="muted small">Dobozok (1–5): ' + cs.boxes.slice(1).join(' / ') + ' · még nem látott: ' + cs.boxes[0] + '</p>' +
      '<a class="btn btn-block" href="cards.html">Ismétlés indítása</a></section>';

    // Listák
    var started = lists.filter(function (cl) { return s.lists[cl.id] && Object.keys(s.lists[cl.id]).length; });
    h += '<section class="card" aria-labelledby="pl-h"><h2 id="pl-h">Ellenőrzőlisták</h2>';
    if (!started.length) h += '<p class="muted small">Egyik listán sincs pipa.</p>';
    started.forEach(function (cl) {
      var n = 0; cl.sections.forEach(function (x) { n += x.items.length; });
      var d = 0; cl.sections.forEach(function (x) { x.items.forEach(function (it) { if (s.lists[cl.id][it.k]) d++; }); });
      h += '<div class="prog-row"><a href="lists.html?id=' + cl.id + '">' + SB.esc(cl.name) + '</a><span class="r">' + d + '/' + n + '</span></div>';
    });
    h += '</section>';
    root.innerHTML = h;

    SB.$$('[data-del]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var i = +btn.getAttribute('data-del');
        SB.update(function (st) { st.bookmarks.splice(i, 1); });
        render();
        SB.toast('Könyvjelző törölve');
      });
    });
  }

  function settings() {
    var s = SB.load();
    var theme = s.settings.theme || 'auto';
    SB.$$('[data-theme-val]').forEach(function (b) {
      b.setAttribute('aria-checked', String(b.getAttribute('data-theme-val') === theme));
      b.addEventListener('click', function () {
        SB.setTheme(b.getAttribute('data-theme-val'));
        SB.$$('[data-theme-val]').forEach(function (o) { o.setAttribute('aria-checked', String(o === b)); });
      });
    });
    var fv = document.getElementById('font-val');
    fv.textContent = SB.fontPct();
    SB.$$('[data-font]').forEach(function (b) {
      b.addEventListener('click', function () { SB.stepFont(+b.getAttribute('data-font')); fv.textContent = SB.fontPct(); });
    });
    var npd = document.getElementById('new-per-day');
    npd.value = String(s.settings.newPerDay || 10);
    npd.addEventListener('change', function () { SB.update(function (st) { st.settings.newPerDay = +npd.value; }); render(); });

    document.getElementById('export-btn').addEventListener('click', function () {
      var blob = new Blob([JSON.stringify(SB.exportData(), null, 1)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'hajos-konyv-haladas-' + SB.today() + '.json';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      SB.toast('Exportálva');
    });
    var fi = document.getElementById('import-file');
    fi.addEventListener('change', function () {
      var f = fi.files && fi.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var obj = JSON.parse(rd.result);
          if (!confirm('Az import felülírja a jelenlegi haladást ezen az eszközön. Folytatod?')) return;
          SB.importData(obj);
          SB.applySettings();
          SB.toast('Importálva');
          setTimeout(function () { location.reload(); }, 600);
        } catch (e) {
          SB.toast('Hibás fájl: ' + e.message);
        } finally { fi.value = ''; }
      };
      rd.readAsText(f);
    });
    document.getElementById('wipe-btn').addEventListener('click', function () {
      if (!confirm('Biztosan törlöd az összes adatot (haladás, kvízeredmények, kártyák, pipák, könyvjelzők, beállítások)? Ez nem vonható vissza.')) return;
      SB.wipe();
      try { sessionStorage.clear(); } catch (e) {}
      SB.applySettings();
      SB.toast('Minden adat törölve');
      setTimeout(function () { location.reload(); }, 600);
    });
    var b = D.book;
    document.getElementById('about').textContent = b.title + (b.version ? ' · v' + b.version : '') + ' · build ' + b.build +
      '. Tananyag, nem helyettesíti a képzést és a hivatalos forrásokat.';
  }
})();
