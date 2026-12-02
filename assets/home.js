/* Főoldal: figyelmeztetés, gyorselérés (Indulás előtt / Vészhelyzet), folytatás, fejezetlista.
   Minden adat SB.esc()-en át kerül a HTML-be. */
(function () {
  'use strict';
  var D = SB.data;
  SB.ready(function () {
    var b = D.book, root = document.getElementById('home-root');
    if (!b || !root) return;
    var s = SB.load();
    document.getElementById('book-title').textContent = b.title;
    document.getElementById('book-sub').textContent = [b.subtitle, b.edition].filter(Boolean).join(' · ');

    var h = '';
    // Gyorselérés (elöl: vészhelyzetben ez kell elsőként)
    var cl = {};
    (D.checklists || []).forEach(function (c) { cl[c.id] = c; });
    var st = cl[b.quick.start], em = cl[b.quick.emergency];
    h += '<nav class="quick" aria-label="Gyorselérés">';
    if (st) h += '<a class="q-start" href="lists.html?id=' + st.id + '">Indulás előtt<small>' + SB.esc(st.name) + '</small></a>';
    if (em) h += '<a class="q-emerg" href="lists.html?id=' + em.id + '">Vészhelyzet<small>' + SB.esc(em.name) + '</small></a>';
    h += '</nav>';

    // Felelősségkizárás – a könyv saját megfogalmazásával (00_README.md)
    var dis = b.disclaimer;
    h += '<aside class="notice" aria-labelledby="dis-h"><h2 id="dis-h">Tananyag, nem képzés</h2><p>' + SB.esc(dis.lead) + '</p><ul>' +
      dis.items.map(function (x) { return '<li>' + SB.esc(x) + '</li>'; }).join('') + '</ul></aside>';

    // Folytatás / napi ismétlés
    var last = s.last, lc = last && SB.chapter(last.ch);
    var due = SB.cardStats().due + SB.newLeftToday();
    if (lc || due) {
      h += '<section class="card" aria-label="Folytatás">';
      if (lc) {
        h += '<a class="continue" href="' + lc.file + (last.id ? '#' + SB.esc(last.id) : '') + '"><span class="chap-num">' + (lc.n) + '</span><span><span class="chap-meta">Folytatás</span>' +
          '<span class="ttl">' + SB.esc(last.t || lc.title) + '</span></span></a>';
      }
      if (due) {
        h += '<a class="btn btn-block" href="cards.html">Ma ismétlendő kártyák: ' + due + '</a>';
      }
      h += '</section>';
    }

    // Fejezetek
    var nread = Object.keys(s.read).length;
    h += '<section class="card" aria-labelledby="ch-h"><h2 id="ch-h">Fejezetek</h2>' +
      '<p class="muted small">' + nread + ' / ' + b.chapters.length + ' fejezet olvasva</p><ul class="chap-list">';
    b.chapters.forEach(function (c) {
      var done = !!s.read[c.n], q = s.quiz[c.n], pos = s.pos[c.n];
      var meta = c.minutes + ' perc olvasás';
      if (!done && pos && pos.pct > 3) meta += ' · ' + pos.pct + '%';
      if (q && c.quiz) meta += ' · kvíz: ' + Math.round(100 * q.best / q.total) + '%';
      h += '<li><a href="' + c.file + '"><span class="chap-num' + (done ? ' done' : '') + '" aria-hidden="true">' + (done ? '✓' : c.n) + '</span>' +
        '<span><span class="chap-title">' + SB.esc(c.n ? c.title : 'Előszó és minimális biztonsági alapok') + '</span>' +
        '<span class="chap-meta">' + (done ? 'Olvasva · ' : '') + SB.esc(meta) + '</span></span></a></li>';
    });
    h += '<li><a href="forrasok.html"><span class="chap-num" aria-hidden="true">§</span><span><span class="chap-title">Forrásjegyzék</span></span></a></li>';
    h += '</ul></section>';
    h += '<p class="muted small">' + SB.esc(b.title) + (b.version ? ' · v' + SB.esc(b.version) : '') + '. A haladásod csak ezen az eszközön tárolódik (Haladás › Beállítások › Exportálás).</p>';
    root.innerHTML = h;
  });
})();
