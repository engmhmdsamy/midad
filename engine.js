/* مداد — محرّك الحبر: تحويل الحروف إلى نظام جزيئات على Canvas 2D */
(function (global) {
  'use strict';

  const TAU = Math.PI * 2;
  const spriteCache = new Map();

  function sprite(rgb, soft) {
    const key = rgb.join(',') + (soft ? ':s' : ':h');
    if (spriteCache.has(key)) return spriteCache.get(key);
    const size = 64;
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const c = cv.getContext('2d');
    const [r, g, b] = rgb;
    const grd = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grd.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',1)');
    grd.addColorStop(soft ? 0.16 : 0.4, 'rgba(' + r + ',' + g + ',' + b + ',0.88)');
    grd.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
    c.fillStyle = grd;
    c.fillRect(0, 0, size, size);
    spriteCache.set(key, cv);
    return cv;
  }

  function rgba(hex, a) {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(function (x) { return x + x; }).join('') : h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

  class InkEngine {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.opts = Object.assign({
        density: 2600,
        dot: 2.4,
        text: 'سلام',
        font: 'Amiri',
        style: 'ink',
        palette: null,
        interactive: true,
        intro: true
      }, opts || {});
      this.palette = this.opts.palette || { bg: '#0a0e13', colors: [[244, 238, 227]], accent: '#d9b968' };
      this.particles = [];
      this.links = [];
      this.pointer = { x: -9999, y: -9999, active: false };
      this.W = 1; this.H = 1; this.dpr = 1;
      this.t0 = performance.now();
      this.last = 0;
      this.running = false;
      this.fps = 0;
      this._frames = 0;
      this._fpsAt = 0;
      this.count = 0;
      this._onResize = this._onResize.bind(this);
      this._onMove = this._onMove.bind(this);
      this._onLeave = this._onLeave.bind(this);
      this._onDown = this._onDown.bind(this);
      this._tick = this._tick.bind(this);
      if (this.opts.interactive) this._bindInput();
      if (typeof ResizeObserver !== 'undefined') {
        this._ro = new ResizeObserver(function () { this._onResize(); }.bind(this));
        this._ro.observe(canvas);
      } else {
        global.addEventListener('resize', this._onResize);
      }
    }

    _bindInput() {
      const c = this.canvas;
      c.addEventListener('pointermove', this._onMove, { passive: true });
      c.addEventListener('pointerleave', this._onLeave, { passive: true });
      c.addEventListener('pointerdown', this._onDown, { passive: true });
    }

    _onMove(e) {
      const r = this.canvas.getBoundingClientRect();
      this.pointer.x = e.clientX - r.left;
      this.pointer.y = e.clientY - r.top;
      this.pointer.active = true;
    }

    _onLeave() { this.pointer.active = false; }

    _onDown(e) {
      const r = this.canvas.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      const ps = this.particles;
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        const dx = p.x - px, dy = p.y - py;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (d < 160) {
          const f = (1 - d / 160) * 120;
          p.vx += (dx / d) * f;
          p.vy += (dy / d) * f;
        }
      }
    }

    _onResize() {
      if (this._resizeTimer) clearTimeout(this._resizeTimer);
      this._resizeTimer = setTimeout(function () { this.build(this._lastCfg || {}); }.bind(this), 180);
    }

    set(cfg) {
      this.build(cfg);
    }

    build(cfg) {
      cfg = cfg || {};
      if (cfg.text !== undefined) this.opts.text = String(cfg.text).trim();
      if (cfg.font !== undefined) this.opts.font = cfg.font;
      if (cfg.style !== undefined) this.opts.style = cfg.style;
      if (cfg.density !== undefined) this.opts.density = Math.max(200, cfg.density | 0);
      if (cfg.dot !== undefined) this.opts.dot = +cfg.dot;
      if (cfg.palette) this.palette = cfg.palette;
      if (cfg.anchor !== undefined) this.opts.anchor = cfg.anchor;
      if (cfg.fillW !== undefined) this.opts.fillW = cfg.fillW;
      if (cfg.fillH !== undefined) this.opts.fillH = cfg.fillH;
      this._lastCfg = {
        text: this.opts.text, font: this.opts.font, style: this.opts.style,
        density: this.opts.density, dot: this.opts.dot, palette: this.palette
      };

      const rect = this.canvas.getBoundingClientRect();
      const W = Math.max(280, Math.round(rect.width));
      const H = Math.max(220, Math.round(rect.height));
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(W * this.dpr);
      this.canvas.height = Math.round(H * this.dpr);
      this.W = W; this.H = H;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.ctx.fillStyle = this.palette.bg;
      this.ctx.fillRect(0, 0, W, H);

      const text = this.opts.text || 'سلام';
      const family = this.opts.font || 'Amiri';

      // --- 1. ارسم الكلمة في كانفس مخفي واقرأ البكسلات ---
      const off = document.createElement('canvas');
      off.width = W; off.height = H;
      const oc = off.getContext('2d', { willReadFrequently: true });
      oc.textAlign = 'center';
      oc.textBaseline = 'middle';
      oc.fillStyle = '#fff';

      const fillW = this.opts.fillW || 0.88;
      const fillH = this.opts.fillH || 0.66;
      const anchor = this.opts.anchor == null ? 0.5 : this.opts.anchor;
      let size = Math.min(H * fillH, W * fillW);
      oc.font = '700 ' + size + 'px "' + family + '", serif';
      let m = oc.measureText(text);
      const fit = Math.min((W * fillW) / Math.max(1, m.width), (H * fillH) / Math.max(1, size));
      size = Math.max(22, size * Math.min(1, fit));
      oc.font = '700 ' + size + 'px "' + family + '", serif';
      oc.direction = 'rtl';
      oc.fillText(text, W / 2, H * anchor);

      const data = oc.getImageData(0, 0, W, H).data;
      const pts = [];
      const step = W > 1100 ? 2 : 2;
      for (let y = 0; y < H; y += step) {
        for (let x = 0; x < W; x += step) {
          if (data[(y * W + x) * 4 + 3] > 140) pts.push(x, y);
        }
      }
      const total = pts.length / 2;
      if (!total) {
        this.particles = [];
        this.count = 0;
        this._drawEmpty();
        return 0;
      }

      const want = Math.min(this.opts.density, total);
      const particles = new Array(want);
      const colors = this.palette.colors;
      const spread = 0.6;
      const intro = this.opts.intro !== false;
      const minX = 0, maxX = W;

      for (let i = 0; i < want; i++) {
        const k = (Math.random() * total) | 0;
        const hx = pts[k * 2];
        const hy = pts[k * 2 + 1];
        const nx = (hx - minX) / (maxX - minX || 1);
        const ci = Math.min(colors.length - 1, Math.floor(nx * colors.length * 0.999));
        const ang = Math.random() * TAU;
        const dist = intro ? 30 + Math.random() * 120 : 0;
        particles[i] = {
          x: hx + Math.cos(ang) * dist,
          y: hy + Math.sin(ang) * dist,
          hx: hx,
          hy: hy,
          vx: 0,
          vy: 0,
          ci: ci,
          r: this.opts.dot * (0.65 + Math.random() * 0.85),
          phase: Math.random() * TAU,
          amp: 0.4 + Math.random() * 1.5,
          tw: 0.5 + Math.random() * 1.6,
          delay: intro ? (nx * 700 + Math.random() * 320) : 0
        };
      }

      // روابط الخيوط
      if (this.opts.style === 'threads') {
        const links = [];
        const n = Math.min(particles.length, 1400);
        for (let i = 0; i < n; i++) {
          let best = -1, bestD = Infinity;
          for (let s = 0; s < 14; s++) {
            const j = (Math.random() * particles.length) | 0;
            if (j === i) continue;
            const dx = particles[i].hx - particles[j].hx;
            const dy = particles[i].hy - particles[j].hy;
            const d = dx * dx + dy * dy;
            if (d < bestD) { bestD = d; best = j; }
          }
          if (best > -1) links.push(i, best);
        }
        this.links = links;
      } else {
        this.links = [];
      }

      this.particles = particles;
      this.count = want;
      this.spread = spread;
      this.t0 = performance.now();
      if (!this.running) this.start();
      return want;
    }

    _drawEmpty() {
      const ctx = this.ctx;
      ctx.fillStyle = this.palette.bg;
      ctx.fillRect(0, 0, this.W, this.H);
      ctx.fillStyle = rgba('#8899aa', 0.6);
      ctx.font = '600 16px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('…', this.W / 2, this.H / 2);
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.last = performance.now();
      this._raf = requestAnimationFrame(this._tick);
    }

    stop() {
      this.running = false;
      if (this._raf) cancelAnimationFrame(this._raf);
    }

    destroy() {
      this.stop();
      if (this._ro) this._ro.disconnect();
      this.canvas.removeEventListener('pointermove', this._onMove);
      this.canvas.removeEventListener('pointerleave', this._onLeave);
      this.canvas.removeEventListener('pointerdown', this._onDown);
    }

    _tick(now) {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
      this.last = now;
      this._frames++;
      if (now - this._fpsAt > 500) {
        this.fps = Math.round((this._frames * 1000) / (now - this._fpsAt));
        this._frames = 0;
        this._fpsAt = now;
      }
      this.update(now, dt);
      this.render(now);
      this._raf = requestAnimationFrame(this._tick);
    }

    update(now, dt) {
      const ps = this.particles;
      const st = this.opts.style;
      const k = st === 'flow' ? 12 : 30;
      const damp = st === 'flow' ? Math.pow(0.955, dt * 60) : Math.pow(0.86, dt * 60);
      const px = this.pointer.x, py = this.pointer.y;
      const R = 120, R2 = R * R;
      const live = this.pointer.active;
      const t = now;

      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        if (now - this.t0 < p.delay) continue;
        const tx = p.hx + Math.cos(t * 0.00055 + p.phase) * p.amp;
        const ty = p.hy + Math.sin(t * 0.00068 + p.phase * 1.31) * p.amp;
        p.vx += (tx - p.x) * k * dt;
        p.vy += (ty - p.y) * k * dt;
        if (live) {
          const dx = p.x - px, dy = p.y - py;
          const d2 = dx * dx + dy * dy;
          if (d2 < R2 && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const f = (1 - d / R) * (st === 'flow' ? 620 : 1500);
            p.vx += (dx / d) * f * dt;
            p.vy += (dy / d) * f * dt;
          }
        }
        p.vx *= damp;
        p.vy *= damp;
        p.x += p.vx * dt * 60;
        p.y += p.vy * dt * 60;
      }
    }

    render(now) {
      const ctx = this.ctx;
      const st = this.opts.style;
      const W = this.W, H = this.H;

      if (st === 'flow') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = rgba(this.palette.bg, 0.085);
        ctx.fillRect(0, 0, W, H);
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = this.palette.bg;
        ctx.fillRect(0, 0, W, H);
      }

      const ps = this.particles;
      const colors = this.palette.colors;

      if (st === 'threads') {
        ctx.lineWidth = Math.max(0.6, this.opts.dot * 0.35);
        ctx.strokeStyle = rgba(this.palette.accent, 0.22);
        ctx.beginPath();
        const links = this.links;
        for (let i = 0; i < links.length; i += 2) {
          const a = ps[links[i]], b = ps[links[i + 1]];
          if (!a || !b) continue;
          if (now - this.t0 < a.delay || now - this.t0 < b.delay) continue;
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
        ctx.stroke();
      }

      if (st === 'glow' || st === 'gold') ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        if (now - this.t0 < p.delay) continue;
        const spr = sprite(colors[p.ci] || colors[0], st === 'glow' || st === 'gold');
        let r = p.r * (st === 'glow' ? 1.7 : st === 'gold' ? 1.5 : 1.15);
        if (st === 'gold') {
          const tw = 0.72 + Math.sin(now * 0.001 * p.tw + p.phase) * 0.28;
          ctx.globalAlpha = tw;
          r *= 0.9 + tw * 0.35;
        } else if (st === 'flow') {
          ctx.globalAlpha = 0.5;
        } else {
          ctx.globalAlpha = st === 'ink' ? 0.92 : 0.85;
        }
        ctx.drawImage(spr, p.x - r, p.y - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    snapshot(scale) {
      scale = scale || 2;
      const out = document.createElement('canvas');
      out.width = this.canvas.width * scale;
      out.height = this.canvas.height * scale;
      const c = out.getContext('2d');
      c.imageSmoothingQuality = 'high';
      c.drawImage(this.canvas, 0, 0, out.width, out.height);
      return out;
    }
  }

  global.InkEngine = InkEngine;
})(window);
