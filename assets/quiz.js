/* Kvízek: fejezetválasztó, kérdésenkénti azonnali visszajelzés, eredmény, hibás válaszok újragyakorlása.
   A kvízadat a data/quiz/chNN.js fájlból töltődik (<script>, így file:// alatt is megy).
   Minden szöveg SB.esc()-en át kerül a HTML-be; kivétel a build által előállított
   questionHtml / explanationHtml / optionsHtml (escape-elt szöveg + előrenderelt KaTeX). */
(function () {
  'use strict';
  var D = SB.data;
  var LEVELS = { mind: 'Mind', alap: 'Alap', halado: 'Haladó' };
  var root, h1;

  function qhtml(x, key) { return x[key + 'Html'] || SB.esc(x[key] || ''); }

  SB.ready(function () {
    root = document.getElementById('quiz-root'); h1 = document.getElementById('quiz-h1');
    if (!root || !D.book) return;
    var ch = SB.param('ch');
    if (ch === null) return renderIndex();
    var c = SB.chapter(ch);
    if (!c) return renderIndex();
    h1.textContent = c.short + ' – kvíz';
    document.getElementById('topbar-title').textContent = 'Kvíz';
    if (!c.quiz) return noQuiz(c);
    root.innerHTML = '<p class="muted">Betöltés…</p>';
    SB.loadScript('data/quiz/ch' + String(c.n).padStart(2, '0') + '.js', function () {
      var q = D['quiz' + c.n];
      if (!q || !q.questions || !q.questions.length) return noQuiz(c);
      var sess = restoreSession(c.n);
      if (sess) { Quiz(c, q, sess); return; }
      renderIntro(c, q);
    }, function () { noQuiz(c); });
  });

  function level() { return SB.load().settings.quizLevel || 'mind'; }
  function pct(a, b) { return b ? Math.round(100 * a / b) : 0; }

  // ---- Fejezetválasztó -------------------------------------------------------------
  function renderIndex() {
    var s = SB.load(), any = false;
    var h = '<p class="muted">Fejezetenkénti kérdések azonnali visszajelzéssel. A magyarázat mindig a könyv egy alfejezetére hivatkozik.</p>';
    h += levelSeg();
    h += '<section class="card"><ul class="q-list">';
    D.book.chapters.forEach(function (c) {
      var r = s.quiz[c.n];
      var title = SB.esc((c.n ? c.n + '. ' : '') + (c.n ? c.title : 'Előszó és minimális biztonsági alapok'));
      if (!c.quiz) {
        h += '<li><span class="na"><span class="chap-num" aria-hidden="true">' + c.n + '</span><span><span class="chap-title">' + title +
          '</span><span class="chap-meta">Kvíz hamarosan</span></span></span></li>';
        return;
      }
      any = true;
      var badge = r ? '<span class="q-badge' + (r.bestPct >= 80 ? ' good' : '') + '">' + r.bestPct + '%</span>' : '';
      var meta = c.quiz.count + ' kérdés (' + c.quiz.alap + ' alap, ' + c.quiz.halado + ' haladó)' + (c.quiz.sample ? ' · minta' : '');
      if (r && r.wrong && r.wrong.length) meta += ' · ' + r.wrong.length + ' gyakorlandó';
      h += '<li><a href="quiz.html?ch=' + c.n + '"><span class="chap-num" aria-hidden="true">' + c.n + '</span><span><span class="chap-title">' + title +
        '</span><span class="chap-meta">' + SB.esc(meta) + '</span></span>' + badge + '</a></li>';
    });
    h += '</ul></section>';
    if (!any) h = '<div class="notice"><p>A kvízek még készülnek – ebben a kiadásban egy fejezethez sincs kérdéssor. Addig a Kártyák fülön a fogalomtárat gyakorolhatod.</p></div>' + h;
    root.innerHTML = h;
    bindLevel(renderIndex);
  }

  function levelSeg() {
    var l = level();
    return '<div class="seg" role="radiogroup" aria-label="Nehézségi szint">' + Object.keys(LEVELS).map(function (k) {
      return '<button type="button" role="radio" data-level="' + k + '" aria-checked="' + (k === l) + '">' + LEVELS[k] + '</button>';
    }).join('') + '</div>';
  }
  function bindLevel(after) {
    SB.$$('[data-level]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        SB.update(function (s) { s.settings.quizLevel = b.getAttribute('data-level'); });
        after();
      });
    });
  }

  function noQuiz(c) {
    root.innerHTML = '<div class="notice"><p>Ehhez a fejezethez még nincs kvíz. A kérdéssorok fejezetenként készülnek; addig a fejezet végi ellenőrzőlisták és a fogalomkártyák segítenek az ismétlésben.</p></div>' +
      '<a class="btn btn-block" href="' + c.file + '">Vissza a fejezethez</a><a class="btn btn-block" href="quiz.html">Összes kvíz</a>';
  }

  // ---- Bevezető ----------------------------------------------------------------------
  function filtered(q) {
    var l = level();
    return q.questions.filter(function (x) { return l === 'mind' || x.level === l; });
  }
  function renderIntro(c, q) {
    var r = SB.load().quiz[c.n] || null;
    var list = filtered(q);
    var wrongIds = (r && r.wrong) || [];
    var wrong = q.questions.filter(function (x) { return wrongIds.indexOf(x.id) >= 0; });
    var h = '';
    if (q.sample) h += '<div class="notice"><p>Ez egy <b>minta</b> kérdéssor a felület teszteléséhez; a végleges kérdések külön készülnek.</p></div>';
    h += '<section class="card"><h2>' + SB.esc(q.title || c.title) + '</h2>';
    h += '<p class="muted">' + q.questions.length + ' kérdés összesen. Válassz szintet:</p>' + levelSeg();
    if (r) h += '<p>Legjobb eredményed: <b>' + r.bestPct + '%</b> · Legutóbb: ' + r.lastPct + '% · Kitöltések: ' + r.attempts + '</p>';
    h += '<button type="button" class="btn btn-primary btn-block" id="start"' + (list.length ? '' : ' disabled') + '>' +
      (list.length ? 'Kvíz indítása (' + list.length + ' kérdés)' : 'Ezen a szinten nincs kérdés') + '</button>';
    if (wrong.length) h += '<button type="button" class="btn btn-block" id="retry">Hibás válaszok gyakorlása (' + wrong.length + ')</button>';
    h += '<a class="btn btn-block" href="' + c.file + '">Fejezet olvasása</a></section>';
    root.innerHTML = h;
    bindLevel(function () { renderIntro(c, q); });
    var sb = document.getElementById('start');
    if (sb) sb.addEventListener('click', function () { Quiz(c, q, { ids: list.map(function (x) { return x.id; }), i: 0, score: 0, wrongNow: [], mode: 'full', answered: null }); });
    var rb = document.getElementById('retry');
    if (rb) rb.addEventListener('click', function () { Quiz(c, q, { ids: wrong.map(function (x) { return x.id; }), i: 0, score: 0, wrongNow: [], mode: 'wrong', answered: null }); });
  }

  // ---- Munkamenet (sessionStorage: „Ugrás a szöveghez” után visszatérve folytatható) ----
  function sessKey(n) { return 'seabook.quiz.' + n; }
  function saveSession(n, s) { try { sessionStorage.setItem(sessKey(n), JSON.stringify(s)); } catch (e) {} }
  function clearSession(n) { try { sessionStorage.removeItem(sessKey(n)); } catch (e) {} }
  function restoreSession(n) {
    try { var s = JSON.parse(sessionStorage.getItem(sessKey(n)) || 'null'); return s && s.jumped && s.ids && s.i < s.ids.length ? s : null; }
    catch (e) { return null; }
  }

  // ---- Kérdések ------------------------------------------------------------------------
  function Quiz(c, q, sess) {
    var byId = {};
    q.questions.forEach(function (x) { byId[x.id] = x; });
    sess.ids = sess.ids.filter(function (id) { return byId[id]; });
    if (!sess.ids.length) return renderIntro(c, q);
    show();

    function show() {
      sess.jumped = false;
      saveSession(c.n, sess);
      var x = byId[sess.ids[sess.i]];
      var multi = x.type === 'multi';
      var h = '<div class="quiz-head"><span>' + (sess.mode === 'wrong' ? 'Gyakorlás · ' : '') + (sess.i + 1) + ' / ' + sess.ids.length + '</span>' +
        '<span class="level-tag ' + x.level + '">' + (x.level === 'halado' ? 'haladó' : 'alap') + '</span></div>' +
        '<div class="progress-bar" aria-hidden="true"><span style="width:' + pct(sess.i, sess.ids.length) + '%"></span></div>' +
        '<h2 class="quiz-q" id="qq" tabindex="-1">' + qhtml(x, 'question') + '</h2>';
      if (multi) h += '<p class="q-hint">Több helyes válasz is lehet – jelöld be mindet, majd ellenőrizd.</p>';
      h += '<div class="opts" role="group" aria-labelledby="qq">';
      x.options.forEach(function (o, i) {
        var letter = x.type === 'truefalse' ? (i === 0 ? 'I' : 'H') : String.fromCharCode(65 + i);
        h += '<button type="button" class="opt' + (multi ? ' multi' : '') + '" data-i="' + i + '" aria-pressed="false"><span class="mark" aria-hidden="true">' +
          letter + '</span><span>' + (x.optionsHtml ? x.optionsHtml[i] : SB.esc(o)) + '</span></button>';
      });
      h += '</div>';
      if (multi) h += '<button type="button" class="btn btn-primary btn-block" id="check" disabled>Ellenőrzés</button>';
      h += '<div id="fb" aria-live="polite"></div>';
      h += '<button type="button" class="btn btn-block" id="quit">Kilépés a kvízből</button>';
      root.innerHTML = h;
      var head = document.getElementById('qq'); if (sess.i > 0 && head) head.focus({ preventScroll: false });
      if (sess.i > 0) window.scrollTo(0, 0);
      var opts = SB.$$('.opt', root);
      document.getElementById('quit').addEventListener('click', function () { clearSession(c.n); renderIntro(c, q); });
      if (sess.answered && sess.answered.id === x.id) { evaluate(x, sess.answered.sel, true); return; }
      opts.forEach(function (b) {
        b.addEventListener('click', function () {
          if (multi) {
            b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
            document.getElementById('check').disabled = !opts.some(function (o) { return o.getAttribute('aria-pressed') === 'true'; });
          } else {
            evaluate(x, [+b.getAttribute('data-i')]);
          }
        });
      });
      if (multi) document.getElementById('check').addEventListener('click', function () {
        evaluate(x, opts.filter(function (o) { return o.getAttribute('aria-pressed') === 'true'; }).map(function (o) { return +o.getAttribute('data-i'); }));
      });
    }

    function evaluate(x, sel, replay) {
      var ans = x.answer.slice().sort(), s2 = sel.slice().sort();
      var ok = ans.length === s2.length && ans.every(function (v, i) { return v === s2[i]; });
      if (!replay) {
        if (ok) sess.score++; else sess.wrongNow.push(x.id);
        sess.answered = { id: x.id, sel: sel, ok: ok };
        SB.update(function (s) {
          var r = s.quiz[c.n] || (s.quiz[c.n] = { bestPct: 0, lastPct: 0, attempts: 0, wrong: [] });
          r.wrong = (r.wrong || []).filter(function (id) { return id !== x.id; });
          if (!ok) r.wrong.push(x.id);
        });
        saveSession(c.n, sess);
      } else {
        ok = sess.answered.ok;
      }
      SB.$$('.opt', root).forEach(function (b) {
        var i = +b.getAttribute('data-i'), isAns = x.answer.indexOf(i) >= 0, chosen = sel.indexOf(i) >= 0;
        b.disabled = true;
        b.setAttribute('aria-pressed', String(chosen));
        if (isAns && chosen) b.classList.add('correct');
        else if (isAns) b.classList.add('missed', 'correct');
        else if (chosen) b.classList.add('wrong');
        if (isAns) b.setAttribute('aria-label', (chosen ? 'Helyes, megjelölted: ' : 'Helyes válasz: ') + b.textContent.slice(1));
        else if (chosen) b.setAttribute('aria-label', 'Hibás, megjelölted: ' + b.textContent.slice(1));
      });
      var chk = document.getElementById('check'); if (chk) chk.remove();
      var last = sess.i + 1 >= sess.ids.length;
      var ref = x.refId ? '<a class="btn" href="ch' + String(x.refCh).padStart(2, '0') + '.html#' + x.refId + '">Ugrás a szöveghez (' + SB.esc(x.ref) + ')</a>' : '';
      document.getElementById('fb').innerHTML = '<div class="feedback ' + (ok ? 'ok' : 'bad') + '"><strong class="verdict">' + (ok ? '✓ Helyes!' : '✗ Nem ez a helyes válasz.') + '</strong>' +
        '<p>' + qhtml(x, 'explanation') + '</p>' + (ref ? '<div class="btn-row">' + ref + '</div>' : '') + '</div>' +
        '<button type="button" class="btn btn-primary btn-block" id="next">' + (last ? 'Eredmény' : 'Következő kérdés') + '</button>';
      var nb = document.getElementById('next');
      // „Ugrás a szöveghez” után a böngésző Vissza gombja ugyanide hozzon vissza
      SB.$$('#fb .feedback a', root).forEach(function (a) {
        a.addEventListener('click', function () { sess.jumped = true; saveSession(c.n, sess); });
      });
      nb.addEventListener('click', function () {
        sess.answered = null; sess.i++;
        if (sess.i >= sess.ids.length) finish(); else show();
      });
      if (!replay) nb.focus({ preventScroll: true });
      var fb = document.getElementById('fb'); if (fb.scrollIntoView) fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    function finish() {
      clearSession(c.n);
      var p = pct(sess.score, sess.ids.length);
      var rec;
      SB.update(function (s) {
        var r = s.quiz[c.n] || (s.quiz[c.n] = { bestPct: 0, lastPct: 0, attempts: 0, wrong: [] });
        if (sess.mode === 'full') {
          r.attempts++; r.lastPct = p; r.lastTotal = sess.ids.length; r.lastLevel = level(); r.ts = Date.now();
          if (p >= r.bestPct) r.bestPct = p;
        }
        rec = r;
      });
      var msg = p >= 90 ? 'Kiváló!' : p >= 70 ? 'Jó eredmény.' : p >= 50 ? 'Még érdemes átnézni a hivatkozott részeket.' : 'Olvasd át újra a fejezetet, és próbáld meg újra.';
      var h = '<section class="card" style="text-align:center"><h2>' + (sess.mode === 'wrong' ? 'Gyakorlás vége' : 'Eredmény') + '</h2>' +
        '<div class="score-big">' + p + '%</div><p>' + sess.score + ' / ' + sess.ids.length + ' helyes. ' + msg + '</p>' +
        (sess.mode === 'full' ? '<p class="muted small">Legjobb eredményed ebből a fejezetből: ' + rec.bestPct + '%</p>' : '') + '</section>';
      if (sess.wrongNow.length) {
        h += '<section class="card"><h2>Hibás válaszok</h2><ul>';
        sess.wrongNow.forEach(function (id) {
          var x = byId[id];
          h += '<li>' + qhtml(x, 'question') + (x.refId ? ' – <a href="ch' + String(x.refCh).padStart(2, '0') + '.html#' + x.refId + '">' + SB.esc(x.ref) + '</a>' : '') + '</li>';
        });
        h += '</ul><button type="button" class="btn btn-primary btn-block" id="retry-now">Hibás válaszok újragyakorlása (' + sess.wrongNow.length + ')</button></section>';
      }
      h += '<button type="button" class="btn btn-block" id="again">Új kitöltés</button><a class="btn btn-block" href="quiz.html">Összes kvíz</a>';
      root.innerHTML = h;
      window.scrollTo(0, 0);
      var rn = document.getElementById('retry-now');
      if (rn) rn.addEventListener('click', function () { Quiz(c, q, { ids: sess.wrongNow.slice(), i: 0, score: 0, wrongNow: [], mode: 'wrong', answered: null }); });
      document.getElementById('again').addEventListener('click', function () { renderIntro(c, q); });
    }
  }
})();
