/* مداد — واجهة الاستوديو: الحالة، المعرض، التصدير، اللغة */
(function () {
  'use strict';

  const D = window.MIDAD;
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  const STORE = 'midad.gallery.v1';
  const LANG = 'midad.lang';

  const state = {
    text: 'سلام',
    font: 'Amiri',
    fontId: 'amiri',
    style: 'ink',
    paletteId: 'paper',
    density: 6000,
    dot: 1.7,
    lang: 'ar'
  };

  const palette = function (id) {
    return D.palettes.filter(function (p) { return p.id === id; })[0] || D.palettes[0];
  };

  /* ---------- اللغة ---------- */
  function t(key) {
    const dict = D.i18n[state.lang] || D.i18n.ar;
    return dict[key] || (D.i18n.ar[key] || key);
  }

  function applyLang(lang) {
    state.lang = lang;
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $$('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    $$('[data-i18n-ph]').forEach(function (el) {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph')));
    });
    $$('[data-i18n-title]').forEach(function (el) {
      el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-title')));
    });
    const btn = $('#lang-toggle');
    if (btn) btn.textContent = lang === 'ar' ? 'EN' : 'ع';
    try { localStorage.setItem(LANG, lang); } catch (e) {}
    paintStats();
  }

  /* ---------- توست ---------- */
  let toastTimer;
  function toast(msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  /* ---------- الخطوط ---------- */
  function loadFont(family) {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return document.fonts.load('700 120px "' + family + '"').catch(function () {});
  }

  /* ---------- محرّك الاستوديو ---------- */
  let stage = null;
  let hero = null;
  const stageCanvas = $('#stage');

  function stageCfg() {
    return {
      text: state.text,
      font: state.font,
      style: state.style,
      density: state.density,
      dot: state.dot,
      palette: palette(state.paletteId)
    };
  }

  function draw(announce) {
    if (!stage) return;
    const word = (state.text || '').trim();
    if (!word) { toast(t('toast.empty')); return; }
    loadFont(state.font).then(function () {
      const n = stage.set(stageCfg());
      paintStats(n);
      if (announce) toast(t('toast.exported').replace('اللوحة نزلت', 'اتحدثت'));
    });
  }

  function paintStats(n) {
    const el = $('#stage-stats');
    if (!el) return;
    const count = (typeof n === 'number' ? n : (stage ? stage.count : 0)) || 0;
    const fps = stage && stage.fps ? stage.fps : 0;
    el.textContent = count.toLocaleString(state.lang === 'ar' ? 'ar-EG' : 'en-US') + ' ' + t('stats.points') + ' · ' + fps + ' ' + t('stats.fps');
  }

  /* ---------- الرقائق ---------- */
  function buildChips() {
    const fontWrap = $('#font-chips');
    fontWrap.innerHTML = '';
    D.fonts.forEach(function (f) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (f.id === state.fontId ? ' is-active' : '');
      b.dataset.id = f.id;
      b.innerHTML = '<span class="chip-ar" style="font-family:\'' + f.family + '\'">' + f.label + '</span><span class="chip-note">' + f.note + '</span>';
      b.addEventListener('click', function () {
        state.fontId = f.id;
        state.font = f.family;
        $$('#font-chips .chip').forEach(function (x) { x.classList.toggle('is-active', x === b); });
        draw();
      });
      fontWrap.appendChild(b);
    });

    const styleWrap = $('#style-chips');
    styleWrap.innerHTML = '';
    D.styles.forEach(function (s) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (s.id === state.style ? ' is-active' : '');
      b.textContent = state.lang === 'ar' ? s.label : s.en;
      b.dataset.id = s.id;
      b.addEventListener('click', function () {
        state.style = s.id;
        $$('#style-chips .chip').forEach(function (x) { x.classList.toggle('is-active', x === b); });
        draw();
      });
      styleWrap.appendChild(b);
    });

    const palWrap = $('#palette-chips');
    palWrap.innerHTML = '';
    D.palettes.forEach(function (p) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch' + (p.id === state.paletteId ? ' is-active' : '');
      b.dataset.id = p.id;
      b.title = p.label;
      b.setAttribute('aria-label', p.label);
      b.style.setProperty('--sw-bg', p.bg);
      b.style.setProperty('--sw-c1', 'rgb(' + p.colors[0].join(',') + ')');
      b.style.setProperty('--sw-c2', 'rgb(' + p.colors[p.colors.length - 1].join(',') + ')');
      b.addEventListener('click', function () {
        state.paletteId = p.id;
        $$('#palette-chips .swatch').forEach(function (x) { x.classList.toggle('is-active', x === b); });
        draw();
      });
      palWrap.appendChild(b);
    });
  }

  /* ---------- المعرض ---------- */
  function readGallery() {
    try {
      const raw = localStorage.getItem(STORE);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function writeGallery(items) {
    try {
      localStorage.setItem(STORE, JSON.stringify(items.slice(0, 24)));
    } catch (e) {
      toast('المساحة امتلت — امسح لوحة قديمة');
    }
  }

  function renderGallery() {
    const grid = $('#gallery-grid');
    const items = readGallery();
    grid.innerHTML = '';
    $('#gallery-empty').hidden = items.length > 0;
    items.forEach(function (it) {
      const card = document.createElement('figure');
      card.className = 'card';
      const img = document.createElement('img');
      img.src = it.thumb;
      img.alt = it.word;
      img.loading = 'lazy';
      const cap = document.createElement('figcaption');
      const name = document.createElement('span');
      name.className = 'card-word';
      name.textContent = it.word;
      const meta = document.createElement('span');
      meta.className = 'card-meta';
      meta.textContent = (it.fontLabel || it.font) + ' · ' + (it.styleLabel || it.style);
      cap.appendChild(name);
      cap.appendChild(meta);
      const del = document.createElement('button');
      del.className = 'card-del';
      del.type = 'button';
      del.setAttribute('aria-label', 'حذف');
      del.textContent = '×';
      del.addEventListener('click', function (ev) {
        ev.stopPropagation();
        writeGallery(readGallery().filter(function (x) { return x.id !== it.id; }));
        renderGallery();
      });
      card.appendChild(img);
      card.appendChild(cap);
      card.appendChild(del);
      card.addEventListener('click', function () {
        state.text = it.word;
        state.font = it.font;
        state.fontId = it.fontId || 'amiri';
        state.style = it.style;
        state.paletteId = it.palette;
        $('#word-input').value = it.word;
        syncChips();
        draw();
        document.getElementById('studio').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      grid.appendChild(card);
    });
  }

  function syncChips() {
    $$('#font-chips .chip').forEach(function (x) { x.classList.toggle('is-active', x.dataset.id === state.fontId); });
    $$('#style-chips .chip').forEach(function (x) { x.classList.toggle('is-active', x.dataset.id === state.style); });
    $$('#palette-chips .swatch').forEach(function (x) { x.classList.toggle('is-active', x.dataset.id === state.paletteId); });
  }

  function savePiece() {
    if (!stage || !stage.count) { toast(t('toast.empty')); return; }
    const thumbCanvas = document.createElement('canvas');
    const w = 420;
    thumbCanvas.width = w;
    thumbCanvas.height = Math.round((stage.canvas.height / stage.canvas.width) * w);
    const c = thumbCanvas.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(stage.canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
    const fontObj = D.fonts.filter(function (f) { return f.family === state.font; })[0] || D.fonts[0];
    const styleObj = D.styles.filter(function (s) { return s.id === state.style; })[0] || D.styles[0];
    const items = readGallery();
    items.unshift({
      id: 'p' + Date.now().toString(36),
      word: state.text,
      font: state.font,
      fontId: fontObj.id,
      fontLabel: fontObj.label,
      style: state.style,
      styleLabel: styleObj.label,
      palette: state.paletteId,
      ts: Date.now(),
      thumb: thumbCanvas.toDataURL('image/jpeg', 0.72)
    });
    writeGallery(items);
    renderGallery();
    toast(t('toast.saved'));
  }

  function exportPNG() {
    if (!stage || !stage.count) { toast(t('toast.empty')); return; }
    const out = stage.snapshot(2);
    const a = document.createElement('a');
    a.download = 'midad-' + (state.text || 'piece').replace(/\s+/g, '-') + '.png';
    a.href = out.toDataURL('image/png');
    a.click();
    toast(t('toast.exported'));
  }

  /* ---------- الرابط ---------- */
  function shareLink() {
    const q = '#w=' + encodeURIComponent(state.text) +
      '&f=' + state.fontId +
      '&s=' + state.style +
      '&p=' + state.paletteId;
    const url = location.origin + location.pathname + q;
    const done = function () { toast(t('toast.shared')); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function () { toast(url); });
    } else {
      toast(url);
    }
  }

  function readHash() {
    const h = location.hash.replace(/^#/, '');
    if (!h) return false;
    const params = {};
    h.split('&').forEach(function (kv) {
      const i = kv.indexOf('=');
      if (i > 0) params[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1));
    });
    if (!params.w) return false;
    state.text = params.w;
    if (params.f) {
      const f = D.fonts.filter(function (x) { return x.id === params.f; })[0];
      if (f) { state.fontId = f.id; state.font = f.family; }
    }
    if (params.s && D.styles.some(function (x) { return x.id === params.s; })) state.style = params.s;
    if (params.p && D.palettes.some(function (x) { return x.id === params.p; })) state.paletteId = params.p;
    return true;
  }

  /* ---------- البطل ---------- */
  function heroShape() {
    const narrow = window.innerWidth < 760;
    return narrow
      ? { anchor: 0.26, fillW: 0.88, fillH: 0.34, dot: 1.3 }
      : { anchor: 0.23, fillW: 0.58, fillH: 0.34, dot: 1.5 };
  }

  function heroDraw(text) {
    if (!hero) return;
    hero.set(Object.assign({ text: text, font: 'Aref Ruqaa', style: 'gold', density: 6200, palette: palette('gold') }, heroShape()));
  }

  function heroLoop() {
    if (!hero) return;
    const picks = ['مداد', 'سلام', 'نور', 'حنين', 'وطن', 'إبداع'];
    let i = 0;
    setInterval(function () {
      if (document.hidden) return;
      i = (i + 1) % picks.length;
      const label = $('#hero-word-label');
      const cv = hero.canvas;
      cv.classList.add('is-fading');
      setTimeout(function () {
        heroDraw(picks[i]);
        if (label) label.textContent = picks[i];
        cv.classList.remove('is-fading');
      }, 620);
    }, 7200);
  }

  /* ---------- التهيئة ---------- */
  function init() {
    let saved = 'ar';
    try { saved = localStorage.getItem(LANG) || 'ar'; } catch (e) {}
    applyLang(saved);

    buildChips();
    renderGallery();

    const stageWrap = $('#stage-wrap');
    stage = new InkEngine(stageCanvas, {
      text: state.text,
      font: state.font,
      style: state.style,
      density: state.density,
      dot: state.dot,
      palette: palette(state.paletteId)
    });

    const heroCanvas = $('#hero-canvas');
    hero = new InkEngine(heroCanvas, Object.assign({
      text: 'مداد',
      font: 'Aref Ruqaa',
      style: 'gold',
      density: 6200,
      dot: 1.5,
      palette: palette('gold')
    }, heroShape()));

    readHash();
    $('#word-input').value = state.text;
    syncChips();

    Promise.all(D.fonts.map(function (f) { return loadFont(f.family); })).then(function () {
      draw();
      heroDraw('مداد');
      heroLoop();
    });

    // إدخال الكلمة
    let typing;
    $('#word-input').addEventListener('input', function (e) {
      state.text = e.target.value;
      clearTimeout(typing);
      typing = setTimeout(function () { draw(); }, 320);
    });

    // المنزلقات
    const dens = $('#density'), dot = $('#size');
    dens.value = state.density;
    dot.value = state.dot;
    $('#density-val').textContent = state.density;
    $('#size-val').textContent = state.dot;
    dens.addEventListener('input', function (e) {
      state.density = +e.target.value;
      $('#density-val').textContent = state.density;
      clearTimeout(typing);
      typing = setTimeout(function () { draw(); }, 220);
    });
    dot.addEventListener('input', function (e) {
      state.dot = +e.target.value;
      $('#size-val').textContent = state.dot;
      if (stage) { stage.opts.dot = state.dot; stage.particles.forEach(function (p) { p.r = state.dot * (0.65 + Math.random() * 0.85); }); }
    });

    // أزرار
    $('#btn-render').addEventListener('click', function () { draw(); });
    $('#btn-export').addEventListener('click', exportPNG);
    $('#btn-save').addEventListener('click', savePiece);
    $('#btn-share').addEventListener('click', shareLink);
    $('#btn-shuffle').addEventListener('click', randomize);
    $('#hero-random').addEventListener('click', function () { randomize(); document.getElementById('studio').scrollIntoView({ behavior: 'smooth' }); });

    function randomize() {
      const w = D.words[(Math.random() * D.words.length) | 0];
      const f = D.fonts[(Math.random() * D.fonts.length) | 0];
      const s = D.styles[(Math.random() * D.styles.length) | 0];
      const p = D.palettes[(Math.random() * D.palettes.length) | 0];
      state.text = w.ar;
      state.font = f.family;
      state.fontId = f.id;
      state.style = s.id;
      state.paletteId = p.id;
      $('#word-input').value = w.ar;
      syncChips();
      draw();
    }

    $('#lang-toggle').addEventListener('click', function () {
      applyLang(state.lang === 'ar' ? 'en' : 'ar');
      buildChips();
      syncChips();
      renderGallery();
    });

    $('#btn-immersive').addEventListener('click', function () {
      stageWrap.classList.toggle('is-immersive');
      const on = stageWrap.classList.contains('is-immersive');
      if (on && stageWrap.requestFullscreen) {
        stageWrap.requestFullscreen().catch(function () {});
      } else if (!on && document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(function () {});
      }
      setTimeout(function () { draw(); }, 320);
    });
    document.addEventListener('fullscreenchange', function () {
      if (!document.fullscreenElement) stageWrap.classList.remove('is-immersive');
      setTimeout(function () { draw(); }, 240);
    });

    // كلمات
    const wordWrap = $('#word-list');
    D.words.forEach(function (w) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'word-chip';
      b.innerHTML = '<span>' + w.ar + '</span><em>' + w.en + '</em>';
      b.addEventListener('click', function () {
        state.text = w.ar;
        $('#word-input').value = w.ar;
        draw();
        document.getElementById('studio').scrollIntoView({ behavior: 'smooth' });
      });
      wordWrap.appendChild(b);
    });

    // اختصارات
    document.addEventListener('keydown', function (e) {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') { e.preventDefault(); randomize(); }
      else if (e.key === 'e' || e.key === 'E') exportPNG();
      else if (e.key === 's' || e.key === 'S') savePiece();
    });

    // إحصائيات
    setInterval(function () { paintStats(); }, 900);

    // ظهور العناصر
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
        });
      }, { threshold: 0.14 });
      $$('.reveal').forEach(function (el) { io.observe(el); });
    } else {
      $$('.reveal').forEach(function (el) { el.classList.add('in'); });
    }

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () {});
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
