/* Fogalomkártyák: Leitner-rendszer 5 dobozzal + kereshető fogalomtár.
   Doboz → következő ismétlés: 1 → 1 nap, 2 → 3 nap, 3 → 7 nap, 4 → 14 nap, 5 → 30 nap.
   „Tudtam” → eggyel feljebb; „Nem tudtam” → vissza az 1. dobozba, és a menet végén újra jön.
   Minden szöveg SB.esc()-en át kerül a HTML-be. */
(function () {
  'use strict';
  var D = SB.data;
  var terms, byK = {};

  SB.ready(function () {
    terms = D.glossary || [];
    terms.forEach(function (t) { byK[t.k] = t; });
    var tr = document.getElementById('tab-review'), tb = document.getElementById('tab-browse');
    function tab(which) {
      var rev = which === 'review';
      tr.setAttribute('aria-selected', String(rev)); tb.setAttribute('aria-selected', String(!rev));
      document.getElementById('cards-review').hidden = !rev; document.getElementById('cards-browse').hidden = rev;
      if (rev) Review.start(); else Browse.render();
    }
    tr.addEventListener('click', function () { tab('review'); });
    tb.addEventListener('click', function () { tab('browse'); });
    [tr, tb].forEach(function (b, i) {
      b.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { var o = i ? tr : tb; o.focus(); o.click(); }
      });
    });
    tab(SB.param('view') === 'browse' ? 'browse' : 'review');
  });

  function chapOf(t) { return t.ref ? +t.ref.split('.')[0] : 99; }
  function refLink(t) {
    if (!t.ref) return '';
    var title = SB.secTitle(t.ref);
    return '<a class="btn" href="' + SB.secHref(t.ref) + '">Ugrás a szöveghez: ' + SB.esc(title || t.ref) + '</a>';
  }

  // ---- Ismétlés -------------------------------------------------------------------------
  var Review = (function () {
    var root, queue = [], cur = null, flipped = false, done = 0, keyBound = false;

    function filterCh() { var v = SB.load().settings.cardsCh; return v === undefined || v === null || v === '' ? 'all' : String(v); }
    function inFilter(t) { var f = filterCh(); return f === 'all' || String(chapOf(t)) === f; }

    function buildQueue() {
      var s = SB.load(), today = SB.today();
      var due = terms.filter(function (t) { var c = s.cards[t.k]; return c && c.due <= today && inFilter(t); });
      due.sort(function (a, b) { var ca = s.cards[a.k], cb = s.cards[b.k]; return ca.box - cb.box || (ca.due < cb.due ? -1 : 1); });
      var nNew = SB.newLeftToday();
      var fresh = terms.filter(function (t) { return !s.cards[t.k] && inFilter(t); })
        .sort(function (a, b) { return chapOf(a) - chapOf(b) || refNum(a) - refNum(b); })
        .slice(0, nNew);
      return due.map(function (t) { return t.k; }).concat(fresh.map(function (t) { return t.k; }));
    }
    function refNum(t) { return t.ref ? +t.ref.split('.')[1] : 0; }

    function start() {
      root = document.getElementById('cards-review');
      queue = buildQueue(); done = 0;
      if (!keyBound) {
        keyBound = true;
        document.addEventListener('keydown', function (e) {
          if (document.getElementById('cards-review').hidden || !cur || e.target.closest('input,select,textarea')) return;
          if (!flipped && (e.key === ' ' || e.key === 'Enter') && !e.target.closest('button,a')) { e.preventDefault(); flip(); }
          else if (flipped && e.key === '1') answer(false);
          else if (flipped && e.key === '2') answer(true);
        });
      }
      next();
    }

    function header() {
      var st = SB.cardStats(), maxB = Math.max.apply(null, st.boxes.slice(1).concat([1]));
      var f = filterCh();
      var h = '<div class="stats"><div class="stat"><b>' + (queue.length) + '</b><span>hátra ma</span></div>' +
        '<div class="stat"><b>' + st.seen + '</b><span>tanult / ' + st.total + '</span></div>' +
        '<div class="stat"><b>' + st.mastered + '</b><span>5. dobozban</span></div></div>';
      h += '<div class="card"><div class="boxes" aria-hidden="true">' + st.boxes.slice(1).map(function (n) {
        return '<div style="height:' + Math.max(4, Math.round(52 * n / maxB)) + 'px"><span>' + n + '</span></div>';
      }).join('') + '</div><div class="box-labels" aria-hidden="true"><span>1.</span><span>2.</span><span>3.</span><span>4.</span><span>5.</span></div>' +
        '<p class="sr-only">Dobozok: ' + st.boxes.slice(1).map(function (n, i) { return (i + 1) + '. doboz ' + n; }).join(', ') + '.</p>' +
        '<div class="setting"><label class="setting-label" for="ch-filter">Fejezet</label><select id="ch-filter"><option value="all">Mind</option>' +
        D.book.chapters.map(function (c) { return '<option value="' + c.n + '"' + (String(c.n) === f ? ' selected' : '') + '>' + SB.esc(c.short) + '</option>'; }).join('') +
        '</select></div></div>';
      return h;
    }
    function bindHeader() {
      var sel = document.getElementById('ch-filter');
      sel.addEventListener('change', function () {
        SB.update(function (s) { s.settings.cardsCh = sel.value; });
        start();
      });
    }

    function next() {
      flipped = false;
      cur = queue.length ? byK[queue[0]] : null;
      if (!cur) {
        var more = SB.load().settings.newPerDay || 10;
        root.innerHTML = header() + '<section class="card" style="text-align:center"><h2>' + (done ? 'Mára kész!' : 'Nincs ismétlendő kártya') + '</h2>' +
          '<p>' + (done ? done + ' kártyát ismételtél. ' : '') + 'A következő esedékes kártyák a megfelelő napon jönnek elő újra.</p>' +
          '<button type="button" class="btn btn-block" id="extra">+ ' + more + ' új kártya most</button>' +
          '<p class="muted small">Napi új kártyák száma: Haladás › Beállítások.</p></section>';
        bindHeader();
        document.getElementById('extra').addEventListener('click', function () {
          // a napi keret növelése: a mai „felhasznált új” számláló csökkentése
          SB.update(function (s) { var used = s.cardsDay.date === SB.today() ? (s.cardsDay.new || 0) : 0; s.cardsDay = { date: SB.today(), new: used - (+more) }; });
          start();
        });
        return;
      }
      var c = SB.load().cards[cur.k];
      var label = c ? c.box + '. doboz' : 'új kártya';
      root.innerHTML =
        '<div class="flash" id="flash" aria-live="polite"><div class="meta"><span>' + label + '</span><span>' + (cur.ref ? SB.esc(cur.ref) + '. alfejezet' : '') + '</span></div>' +
        '<div class="term" id="term">' + SB.esc(cur.term) + '</div>' +
        (cur.alt ? '<div class="alt">' + SB.esc(cur.alt) + '</div>' : '<div class="alt"></div>') +
        '<div id="back"></div></div>' +
        '<div id="actions"><button type="button" class="btn btn-primary btn-block" id="flip">Megfordítás – mit jelent?</button></div>' +
        '<div style="margin-top:20px">' + header() + '</div>';
      bindHeader();
      document.getElementById('flip').addEventListener('click', flip);
    }

    function flip() {
      if (!cur || flipped) return;
      flipped = true;
      document.getElementById('back').innerHTML = '<div class="def">' + SB.esc(cur.def) + '</div>' + (cur.ref ? '<div class="btn-row">' + refLink(cur) + '</div>' : '');
      document.getElementById('actions').innerHTML = '<p class="muted small" style="text-align:center;margin:4px 0">Tudtad a jelentését?</p><div class="answer-row">' +
        '<button type="button" class="btn btn-bad" id="no">✗ Nem tudtam</button>' +
        '<button type="button" class="btn btn-ok" id="yes">✓ Tudtam</button></div>';
      document.getElementById('no').addEventListener('click', function () { answer(false); });
      document.getElementById('yes').addEventListener('click', function () { answer(true); });
      document.getElementById('yes').focus({ preventScroll: true });
    }

    function answer(ok) {
      var k = cur.k, today = SB.today();
      SB.update(function (s) {
        var c = s.cards[k];
        if (!c) {
          c = s.cards[k] = { box: 1, due: today, n: 0, ok: 0 };
          var used = s.cardsDay.date === today ? (s.cardsDay.new || 0) : 0;
          s.cardsDay = { date: today, new: used + 1 };
        }
        c.n++;
        if (ok) { c.ok++; c.box = Math.min(5, c.box + 1); c.due = SB.addDays(today, SB.BOX_DAYS[c.box]); }
        else { c.box = 1; c.due = today; }
        c.last = today;
      });
      queue.shift();
      if (!ok) queue.push(k); // a menet végén újra
      else done++;
      next();
    }
    return { start: start };
  })();

  // ---- Fogalomtár ------------------------------------------------------------------------
  var Browse = (function () {
    var bound = false, idx = null;
    function render() {
      var inp = document.getElementById('gl-q');
      if (!idx) idx = terms.map(function (t) { return SB.fold(t.term + ' ' + (t.alt || '')) + '\u0001' + SB.fold(t.def); });
      if (!bound) {
        bound = true;
        var tm; inp.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(draw, 120); });
      }
      draw();
    }
    function draw() {
      var q = SB.fold(document.getElementById('gl-q').value.trim());
      var cards = SB.load().cards, words = q.split(/\s+/).filter(Boolean);
      var hits = [];
      terms.forEach(function (t, i) {
        if (!words.length) { hits.push([0, t]); return; }
        var s = idx[i], name = s.split('\u0001')[0], score = 0;
        for (var w = 0; w < words.length; w++) {
          if (s.indexOf(words[w]) < 0) return;
          if (name.indexOf(words[w]) === 0) score += 3; else if (name.indexOf(words[w]) >= 0) score += 2; else score += 1;
        }
        hits.push([score, t]);
      });
      if (words.length) hits.sort(function (a, b) { return b[0] - a[0]; });
      document.getElementById('gl-count').textContent = words.length ? hits.length + ' találat' : terms.length + ' fogalom';
      var shown = hits.slice(0, 120);
      document.getElementById('gl-list').innerHTML = shown.map(function (h) {
        var t = h[1], c = cards[t.k];
        return '<details><summary><span><b>' + SB.esc(t.term) + '</b>' + (t.alt ? ' <small>(' + SB.esc(t.alt) + ')</small>' : '') + '</span>' +
          '<span class="gl-box">' + (c ? c.box + '. doboz' : '') + '</span></summary><div class="gl-body"><p>' + SB.esc(t.def) + '</p>' +
          (t.ref ? '<div class="btn-row">' + refLink(t) + '</div>' : '') + '</div></details>';
      }).join('') + (hits.length > shown.length ? '<p class="muted small">… és még ' + (hits.length - shown.length) + ' – szűkítsd a keresést.</p>' : '');
    }
    return { render: render };
  })();
})();
