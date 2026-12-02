/* Fejezetolvasó: tartalomjegyzék, betűméret, könyvjelzők, olvasási pozíció.
   Biztonság: az innerHTML-be kerülő szöveg mind SB.esc()-en megy át, vagy a
   build által generált azonosító (s7-4, cl-0-8); felhasználói bevitel nem kerül HTML-be. */
(function () {
  'use strict';
  var D = SB.data;
  SB.ready(function () {
    var art = document.getElementById('article');
    if (!art) return;
    var chNum = +art.getAttribute('data-chapter');
    var chap = chNum >= 0 ? SB.chapter(chNum) : null;

    // ---- Képletek kliensoldali renderelése (csak ha a build nem renderelte elő)
    if (window.katex) {
      SB.$$('.math-tex', art).forEach(function (el) {
        try {
          window.katex.render(el.textContent, el, { displayMode: el.getAttribute('data-display') === '1', throwOnError: false });
        } catch (e) { /* marad a forrásszöveg */ }
      });
    }

    // ---- Lenyíló panel (sheet) -----------------------------------------------
    var openSheet = null;
    function closeSheet() {
      if (!openSheet) return;
      openSheet.panel.remove(); openSheet.backdrop.remove();
      openSheet.btn.setAttribute('aria-expanded', 'false');
      var b = openSheet.btn; openSheet = null; b.focus();
    }
    function sheet(btn, id, title, contentFn) {
      if (openSheet) { var same = openSheet.btn === btn; closeSheet(); if (same) return; }
      var bd = document.createElement('div'); bd.className = 'sheet-backdrop';
      var p = document.createElement('div');
      p.className = 'sheet'; p.id = id; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true');
      p.setAttribute('aria-label', title);
      p.innerHTML = '<div class="sheet-head"><h2>' + SB.esc(title) + '</h2><button type="button" class="icon-btn" aria-label="Bezárás">' +
        '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M18.3 5.7 16.9 4.3 12 9.2 7.1 4.3 5.7 5.7 10.6 12l-4.9 4.9 1.4 1.4 4.9-4.9 4.9 4.9 1.4-1.4-4.9-4.9z"/></svg></button></div>';
      contentFn(p);
      document.body.appendChild(bd); document.body.appendChild(p);
      bd.addEventListener('click', closeSheet);
      p.querySelector('.sheet-head .icon-btn').addEventListener('click', closeSheet);
      btn.setAttribute('aria-expanded', 'true');
      openSheet = { panel: p, backdrop: bd, btn: btn };
      var f = p.querySelector('.cur a, a, button'); if (f) f.focus();
    }
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

    // ---- Tartalomjegyzék ---------------------------------------------------------
    var chev = '<svg class="chev" aria-hidden="true" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6-1.4-1.4 4.6-4.6-4.6-4.6z"/></svg>';
    var tocBtn = document.getElementById('toc-btn');
    if (tocBtn && chap) {
      tocBtn.addEventListener('click', function () {
        sheet(tocBtn, 'toc-panel', chap.short + ' – tartalom', function (p) {
          var cur = currentSection();
          var h = '<ul class="toc">';
          h += '<li class="plain"><span class="chev-sp"></span><a href="#article">' + SB.esc(chap.title) + '</a></li>';
          chap.sections.forEach(function (s) {
            var isCur = cur === s.id || s.sub.some(function (x) { return x.id === cur; });
            var label = SB.esc(s.t);
            if (s.sub.length) {
              h += '<li><details' + (isCur ? ' open class="cur"' : '') + '><summary>' + chev +
                '<a href="#' + s.id + '">' + label + '</a></summary><ul class="sub">';
              s.sub.forEach(function (x) {
                h += '<li><a href="#' + x.id + '"' + (x.id === cur ? ' class="cur"' : '') + '>' + SB.esc(x.t) + '</a></li>';
              });
              h += '</ul></details></li>';
            } else {
              h += '<li class="plain' + (isCur ? ' cur' : '') + '"><span class="chev-sp"></span><a href="#' + s.id + '"' + (isCur ? ' class="cur"' : '') + '>' + label + '</a></li>';
            }
          });
          h += '</ul>';
          p.insertAdjacentHTML('beforeend', h);
          SB.$$('.toc summary', p).forEach(function (sm) {
            sm.addEventListener('click', function (e) {
              if (e.target.closest('a')) return; // a link navigál, a nyíl nyit/zár
            });
          });
          SB.$$('.toc a', p).forEach(function (a) { a.addEventListener('click', function () { setTimeout(closeSheet, 0); }); });
          var c = p.querySelector('.cur'); if (c && c.scrollIntoView) c.scrollIntoView({ block: 'center' });
        });
      });
    }

    // ---- Betűméret + téma -----------------------------------------------------------
    var fontBtn = document.getElementById('font-btn');
    if (fontBtn) {
      fontBtn.addEventListener('click', function () {
        sheet(fontBtn, 'font-panel', 'Megjelenés', function (p) {
          var t = SB.load().settings.theme || 'auto';
          p.insertAdjacentHTML('beforeend',
            '<div class="font-ctrl"><span class="setting-label">Betűméret</span><div class="stepper">' +
            '<button type="button" class="btn" data-font="-1" aria-label="Kisebb betű">A−</button>' +
            '<output aria-live="polite">' + SB.fontPct() + '</output>' +
            '<button type="button" class="btn" data-font="1" aria-label="Nagyobb betű">A+</button></div></div>' +
            '<div class="seg" role="radiogroup" aria-label="Megjelenés">' +
            ['auto:Rendszer', 'light:Világos', 'dark:Sötét'].map(function (x) {
              var kv = x.split(':');
              return '<button type="button" role="radio" data-theme-val="' + kv[0] + '" aria-checked="' + (t === kv[0]) + '">' + kv[1] + '</button>';
            }).join('') + '</div>');
          SB.$$('[data-font]', p).forEach(function (b) {
            b.addEventListener('click', function () {
              var y = anchorY();
              SB.stepFont(+b.getAttribute('data-font'));
              p.querySelector('output').textContent = SB.fontPct();
              restoreAnchor(y);
            });
          });
          SB.$$('[data-theme-val]', p).forEach(function (b) {
            b.addEventListener('click', function () {
              SB.setTheme(b.getAttribute('data-theme-val'));
              SB.$$('[data-theme-val]', p).forEach(function (o) { o.setAttribute('aria-checked', String(o === b)); });
            });
          });
        });
      });
    }
    // betűméret-váltáskor ugyanaz a bekezdés maradjon a képernyőn
    function anchorY() {
      var els = SB.$$('h1,h2,h3,h4,p,li,pre,blockquote,table', art);
      for (var i = 0; i < els.length; i++) {
        var r = els[i].getBoundingClientRect();
        if (r.bottom > 60) return { el: els[i], off: r.top };
      }
      return null;
    }
    function restoreAnchor(a) {
      if (!a) return;
      window.scrollTo(0, a.el.getBoundingClientRect().top + window.pageYOffset - a.off);
    }

    if (!chap) return; // a forrásjegyzéken nincs több funkció

    // ---- Aktuális alfejezet ------------------------------------------------------
    var heads = SB.$$('h2[id], h3[id]', art);
    function currentSection() {
      var cur = null, lim = 90;
      for (var i = 0; i < heads.length; i++) {
        if (heads[i].getBoundingClientRect().top <= lim) cur = heads[i].id; else break;
      }
      return cur;
    }
    function currentH2() {
      var h2s = SB.$$('h2[id]', art), cur = null;
      for (var i = 0; i < h2s.length; i++) { if (h2s[i].getBoundingClientRect().top <= 90) cur = h2s[i]; else break; }
      return cur;
    }

    // ---- Olvasási pozíció ------------------------------------------------------------
    var saveT = null;
    function savePos() {
      var h = currentSection();
      var el = h && document.getElementById(h);
      var off = el ? Math.round(90 - el.getBoundingClientRect().top) : Math.round(window.pageYOffset);
      var h2 = currentH2();
      var doc = document.documentElement;
      var pct = Math.min(100, Math.round(100 * (window.pageYOffset + window.innerHeight) / doc.scrollHeight));
      SB.update(function (s) {
        s.pos[chNum] = { id: h, off: off, pct: pct, ts: Date.now() };
        s.last = { ch: chNum, id: h2 ? h2.id : null, t: h2 ? h2.textContent.trim() : chap.title, ts: Date.now() };
      });
    }
    window.addEventListener('scroll', function () { clearTimeout(saveT); saveT = setTimeout(savePos, 400); }, { passive: true });
    window.addEventListener('pagehide', savePos);

    var st = SB.load();
    var pos = st.pos[chNum];
    var q = SB.param('q');
    if (!location.hash && pos && (pos.id || pos.off > 200)) {
      var target = pos.id && document.getElementById(pos.id);
      var y = target ? target.getBoundingClientRect().top + window.pageYOffset - 90 + (pos.off || 0) : pos.off;
      window.scrollTo(0, Math.max(0, y));
      SB.toast('Folytatás ott, ahol abbahagytad');
    } else if (!location.hash) {
      savePos();
    }

    // ---- Keresési találat kiemelése ----------------------------------------------
    if (q && location.hash) {
      var sec = document.getElementById(location.hash.slice(1));
      if (sec) highlight(sec, q);
    }
    function highlight(startEl, term) {
      var words = SB.fold(term).split(/\s+/).filter(function (w) { return w.length >= 2; });
      if (!words.length) return;
      var nodes = [], el = startEl, first = null;
      // a szakasz a következő azonos/magasabb szintű fejlécig tart
      var lvl = +startEl.tagName.slice(1);
      for (el = startEl.nextElementSibling; el; el = el.nextElementSibling) {
        if (/^H[1-6]$/.test(el.tagName) && +el.tagName.slice(1) <= lvl) break;
        nodes.push(el);
      }
      nodes.forEach(function (n) {
        var walker = document.createTreeWalker(n, NodeFilter.SHOW_TEXT, null);
        var tn, list = [];
        while ((tn = walker.nextNode())) { if (!tn.parentNode.closest('.katex')) list.push(tn); }
        list.forEach(function (t) {
          var f = SB.fold(t.nodeValue), hit = -1, len = 0;
          for (var i = 0; i < words.length; i++) { var k = f.indexOf(words[i]); if (k >= 0 && (hit < 0 || k < hit)) { hit = k; len = words[i].length; } }
          if (hit < 0) return;
          var r = document.createRange(); r.setStart(t, hit); r.setEnd(t, hit + len);
          var m = document.createElement('mark'); r.surroundContents(m);
          if (!first) first = m;
        });
      });
      if (first) setTimeout(function () { first.scrollIntoView({ block: 'center' }); }, 50);
    }

    // ---- Könyvjelzők ------------------------------------------------------------------
    function isBm(id) { return SB.load().bookmarks.some(function (b) { return b.ch === chNum && b.id === id; }); }
    SB.$$('.bm-btn', art).forEach(function (b) {
      var id = b.getAttribute('data-sec');
      b.setAttribute('aria-pressed', String(isBm(id)));
      b.addEventListener('click', function () {
        var on = !isBm(id);
        var h = document.getElementById(id);
        SB.update(function (s) {
          s.bookmarks = s.bookmarks.filter(function (x) { return !(x.ch === chNum && x.id === id); });
          if (on) s.bookmarks.unshift({ ch: chNum, id: id, t: h ? h.textContent.trim() : id, ts: Date.now() });
        });
        b.setAttribute('aria-pressed', String(on));
        SB.toast(on ? 'Könyvjelző hozzáadva' : 'Könyvjelző törölve');
      });
    });

    // ---- Ellenőrzőlista-alfejezetek: átjárás a Listák fülre ------------------------------
    (D.checklists || []).forEach(function (cl) {
      if (cl.chapter !== chNum) return;
      var h = document.getElementById('s' + cl.ref.replace('.', '-'));
      if (!h) return;
      h.insertAdjacentHTML('afterend', '<a class="btn cl-open" href="lists.html?id=' + cl.id + '">Kipipálható változat a Listák fülön ›</a>');
    });

    // ---- Olvasottnak jelölés -----------------------------------------------------------
    var mr = document.getElementById('mark-read');
    function paintRead() {
      var on = !!SB.load().read[chNum];
      mr.setAttribute('aria-pressed', String(on));
      mr.textContent = on ? '✓ Olvasottnak jelölve (visszavonás)' : 'Fejezet olvasottnak jelölése';
    }
    if (mr) {
      paintRead();
      mr.addEventListener('click', function () {
        SB.update(function (s) { if (s.read[chNum]) delete s.read[chNum]; else s.read[chNum] = Date.now(); });
        paintRead();
      });
    }
    var cq = document.getElementById('chap-quiz');
    if (cq && !chap.quiz) { cq.textContent = 'Ehhez a fejezethez még nincs kvíz'; cq.setAttribute('aria-disabled', 'true'); cq.removeAttribute('href'); }
  });
})();
