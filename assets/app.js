/* Közös mag: tárolás, beállítások, segédfüggvények. Vanilla JS, nincs build. */
(function () {
  'use strict';
  var KEY = 'seabook.v1';
  var D = window.SBD || (window.SBD = {});
  var SB = window.SB = {};
  SB.data = D;

  // ---- Tárolás ------------------------------------------------------------
  var mem = null;
  function blank() {
    return { v: 1, settings: {}, read: {}, pos: {}, last: null, quiz: {}, cards: {}, cardsDay: {}, lists: {}, bookmarks: [] };
  }
  SB.load = function () {
    if (mem) return mem;
    try { mem = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { mem = null; }
    var b = blank();
    if (!mem || typeof mem !== 'object') mem = b;
    for (var k in b) if (!(k in mem) || mem[k] === undefined) mem[k] = b[k];
    return mem;
  };
  SB.save = function () {
    try { localStorage.setItem(KEY, JSON.stringify(mem)); return true; }
    catch (e) { SB.toast('Nem sikerült menteni (a böngésző tárhelye nem elérhető).'); return false; }
  };
  SB.update = function (fn) { fn(SB.load()); SB.save(); };
  SB.exportData = function () {
    var s = SB.load();
    return { app: 'seabook', format: 1, exported: new Date().toISOString(), version: (D.book || {}).version, data: s };
  };
  SB.importData = function (obj) {
    if (!obj || obj.app !== 'seabook' || !obj.data || typeof obj.data !== 'object') throw new Error('Nem a hajós tananyag exportfájlja.');
    var b = blank(), d = obj.data;
    for (var k in b) if (d[k] !== undefined) b[k] = d[k];
    if (!Array.isArray(b.bookmarks)) b.bookmarks = [];
    mem = b; SB.save();
  };
  SB.wipe = function () { mem = blank(); try { localStorage.removeItem(KEY); } catch (e) {} };
  window.addEventListener('storage', function (e) { if (e.key === KEY) mem = null; });

  // ---- Segédek -------------------------------------------------------------
  SB.$ = function (sel, root) { return (root || document).querySelector(sel); };
  SB.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  SB.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  SB.fold = function (s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  };
  SB.param = function (name) {
    var m = new RegExp('[?&]' + name + '=([^&#]*)').exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : null;
  };
  SB.today = function () {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  SB.addDays = function (iso, n) {
    var p = iso.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2] + n);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  SB.chapter = function (n) {
    var cs = (D.book || {}).chapters || [];
    for (var i = 0; i < cs.length; i++) if (cs[i].n === +n) return cs[i];
    return null;
  };
  SB.secHref = function (ref) {
    var m = /^(\d{1,2})\.(\d{1,2})$/.exec(String(ref || ''));
    if (!m) return null;
    var ch = +m[1];
    return 'ch' + String(ch).padStart(2, '0') + '.html#s' + ch + '-' + (+m[2]);
  };
  SB.secTitle = function (ref) {
    var m = /^(\d{1,2})\.(\d{1,2})$/.exec(String(ref || ''));
    if (!m) return '';
    var c = SB.chapter(+m[1]); if (!c) return '';
    var id = 's' + (+m[1]) + '-' + (+m[2]);
    for (var i = 0; i < c.sections.length; i++) if (c.sections[i].id === id) return c.sections[i].t;
    return '';
  };
  var toastTimer;
  SB.toast = function (msg) {
    var t = document.getElementById('toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  };
  SB.loadScript = function (src, ok, fail) {
    var s = document.createElement('script');
    var v = (D.book || {}).build;
    s.src = src + (v ? '?v=' + v : ''); s.async = true;
    s.onload = function () { ok && ok(); };
    s.onerror = function () { s.remove(); fail && fail(); };
    document.head.appendChild(s);
  };

  // ---- Beállítások ---------------------------------------------------------
  var FONTS = [0.85, 0.92, 1, 1.1, 1.2, 1.32, 1.45];
  SB.applySettings = function () {
    var s = SB.load().settings, d = document.documentElement;
    if (s.theme === 'light' || s.theme === 'dark') d.setAttribute('data-theme', s.theme); else d.removeAttribute('data-theme');
    d.style.setProperty('--fs-scale', s.font || 1);
  };
  SB.setTheme = function (t) { SB.update(function (st) { st.settings.theme = t; }); SB.applySettings(); };
  SB.stepFont = function (dir) {
    var cur = SB.load().settings.font || 1, i = FONTS.indexOf(cur);
    if (i < 0) i = 2;
    i = Math.max(0, Math.min(FONTS.length - 1, i + dir));
    SB.update(function (st) { st.settings.font = FONTS[i]; });
    SB.applySettings();
    return FONTS[i];
  };
  SB.fontPct = function () { return Math.round((SB.load().settings.font || 1) * 100) + '%'; };

  // ---- Kártyastatisztika (Leitner) – közös a kártya- és a haladás-nézettel --
  SB.BOX_DAYS = [0, 1, 3, 7, 14, 30]; // 1..5. doboz ismétlési intervalluma napokban
  SB.cardStats = function () {
    var terms = D.glossary || [], cards = SB.load().cards, today = SB.today();
    var st = { total: terms.length, seen: 0, due: 0, boxes: [0, 0, 0, 0, 0, 0], mastered: 0 };
    terms.forEach(function (t) {
      var c = cards[t.k];
      if (!c) { st.boxes[0]++; return; }
      st.seen++; st.boxes[c.box]++;
      if (c.box >= 5) st.mastered++;
      if (c.due <= today) st.due++;
    });
    return st;
  };
  SB.newLeftToday = function () {
    var s = SB.load(), per = +(s.settings.newPerDay || 10), day = s.cardsDay || {};
    var used = day.date === SB.today() ? (day.new || 0) : 0;
    var unseen = (D.glossary || []).filter(function (t) { return !s.cards[t.k]; }).length;
    return Math.max(0, Math.min(per - used, unseen));
  };

  // ---- Indulás ---------------------------------------------------------------
  SB.ready = function (fn) {
    // mindig aszinkron: a modul teljes kódja lefut, mielőtt a callback indul
    if (document.readyState !== 'loading') setTimeout(fn, 0); else document.addEventListener('DOMContentLoaded', fn);
  };
  SB.ready(function () {
    SB.applySettings();
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var h = function () { SB.applySettings(); };
      mq.addEventListener ? mq.addEventListener('change', h) : mq.addListener(h);
    }
  });
})();
