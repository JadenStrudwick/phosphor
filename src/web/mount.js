// Mount a Phosphor app on any <canvas>. This is the piece to use on a real
// website: a full-bleed hero background, a card preview, an inline figure.
//
//   import { mount } from '/src/web/mount.js';
//   import galaxy from '/apps/galaxy.js';
//   const host = mount(document.querySelector('canvas'), galaxy, { hud: false, pointer: window });
//
// The canvas is sized by CSS; the grid adapts to whatever size it is given.
import { Runtime, errorApp } from '../index.js';

const FONT = '"JetBrains Mono","Cascadia Mono","Cascadia Code",Consolas,"DejaVu Sans Mono",Menlo,monospace';
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'enter', Escape: 'escape', Backspace: 'backspace', Tab: 'tab' };
const BRAILLE = [0x01, 0x08, 0x02, 0x10, 0x04, 0x20, 0x40, 0x80];
const cssCache = new Map();
const css = (c) => {
  let s = cssCache.get(c);
  if (!s) cssCache.set(c, (s = '#' + (c & 0xffffff).toString(16).padStart(6, '0')));
  return s;
};

/**
 * opts:
 *   fontSize   glyph size in CSS px (default 15). Smaller = more cells = finer sims, more CPU.
 *   hud        show the shell chrome and params panel (default false when embedding)
 *   theme, params, seed   passed to the Runtime
 *   keyboard   listen for keys on window (default false, so the page keeps its shortcuts)
 *   pointer    element to take pointer input from (default: the canvas). Pass `window`
 *              for a background canvas that sits under other content.
 *   maxFps     cap the frame rate (default: the app's own fps, at most 60)
 *   pauseOffscreen   stop ticking when scrolled out of view or the tab is hidden (default true)
 *   reducedMotion    'respect' (default): if the visitor prefers reduced motion, run `settle`
 *                    seconds of simulation and then hold a still frame; 'ignore': always animate
 *   settle     seconds to pre-run for that still frame (default 4)
 *   onQuit()   called when the app is quit (q / escape)
 *   onExit(v)  called when the app calls ctx.exit(v)
 */
export function mount(canvas, app, opts = {}) {
  const g = canvas.getContext('2d', { alpha: false });
  const fontPx = opts.fontSize ?? 15;
  let rt = null, prev = null, raf = 0, last = 0, visible = true, dead = false, still = false;
  let cw = 9, ch = 18, ox = 0, oy = 0, cols = 80, rows = 24;

  function fit() {
    const dpr = window.devicePixelRatio || 1, box = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(box.width * dpr)), h = Math.max(1, Math.floor(box.height * dpr));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const px = Math.round(fontPx * dpr);
    g.font = `${px}px ${FONT}`;
    cw = Math.max(4, Math.round(g.measureText('M').width));
    ch = cw * 2; // 1:2 cells so half-blocks and braille dots are square
    const c = Math.max(8, Math.floor(w / cw)), r = Math.max(4, Math.floor(h / ch));
    ox = (w - c * cw) >> 1; oy = (h - r * ch) >> 1;
    g.textBaseline = 'middle'; g.textAlign = 'center';
    prev = null;
    if (c !== cols || r !== rows) { cols = c; rows = r; if (rt) { rt.resize(cols, rows); settle(); } }
    else if (rt) rt.dirty = true;
  }

  function glyph(c, px, py) {
    // Block elements, shades and braille are drawn as geometry so they tile seamlessly.
    if (c === 0x2588) return g.fillRect(px, py, cw, ch);
    if (c === 0x2580) return g.fillRect(px, py, cw, ch >> 1);
    if (c >= 0x2581 && c <= 0x2587) { const h = Math.round((ch * (c - 0x2580)) / 8); return g.fillRect(px, py + ch - h, cw, h); }
    if (c === 0x258c) return g.fillRect(px, py, cw >> 1, ch);
    if (c === 0x2590) return g.fillRect(px + (cw >> 1), py, cw - (cw >> 1), ch);
    if (c >= 0x2591 && c <= 0x2593) { g.globalAlpha = (c - 0x2590) * 0.25; g.fillRect(px, py, cw, ch); g.globalAlpha = 1; return; }
    if (c >= 0x2800 && c < 0x2900) {
      const bits = c - 0x2800, dw = cw / 2, dh = ch / 4, r = Math.max(1, Math.round(dw * 0.62));
      for (let k = 0; k < 8; k++) if (bits & BRAILLE[k]) g.fillRect(Math.round(px + (k & 1) * dw + (dw - r) / 2), Math.round(py + (k >> 1) * dh + (dh - r) / 2), r, r);
      return;
    }
    g.fillText(String.fromCodePoint(c), px + cw / 2, py + ch / 2 + 1);
  }

  function present() {
    const s = rt.screen, n = s.w * s.h, bg0 = rt.theme.bg;
    if (!prev || prev.n !== n || prev.bg0 !== bg0) {
      g.fillStyle = css(bg0); g.fillRect(0, 0, canvas.width, canvas.height);
      prev = { n, bg0, ch: new Uint32Array(n).fill(0xffffffff), fg: new Int32Array(n), bg: new Int32Array(n) };
      host.onTheme?.(rt.theme, rt.themeName);
    }
    for (let i = 0; i < n; i++) {
      const c = s.ch[i], f = s.fg[i], b = s.bg[i];
      if (prev.ch[i] === c && prev.fg[i] === f && prev.bg[i] === b) continue;
      prev.ch[i] = c; prev.fg[i] = f; prev.bg[i] = b;
      const px = ox + (i % s.w) * cw, py = oy + ((i / s.w) | 0) * ch;
      g.fillStyle = css(b < 0 ? bg0 : b); g.fillRect(px, py, cw, ch);
      if (c !== 32) { g.fillStyle = css(f); glyph(c, px, py); }
    }
  }

  // reduced motion: advance the sim off-screen, then hold one frame
  function settle() {
    if (!still || !rt) return;
    const n = rt.app.fps === 0 ? 1 : Math.round((opts.settle ?? 4) * 30);
    for (let i = 0; i < n; i++) rt.tick(1 / 30);
    rt.paused = true; rt.dirty = true;
  }

  function frame(now) {
    raf = 0;
    if (dead) return;
    if (visible) raf = requestAnimationFrame(frame);
    if (!rt) return;
    const dt = (now - last) / 1000;
    if (dt < 1 / Math.min(60, opts.maxFps ?? (rt.app.fps || 30)) - 0.003) return;
    last = now;
    if (rt.tick(Math.min(dt, 0.1))) present();
  }
  const wake = () => { if (!raf && !dead && visible) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  function load(next, keepParams = false, params) {
    if (params) opts.params = params;
    const o = { cols, rows, theme: opts.theme, hud: opts.hud ?? false, seed: opts.seed, params: opts.params };
    if (keepParams && rt) { o.params = { ...rt.params }; o.theme = rt.themeName; }
    try { rt = new Runtime(next.default ?? next, o); } catch (e) { rt = new Runtime(errorApp(next?.name ?? 'app', e), o); }
    rt.onExit = (v) => opts.onExit?.(v);
    prev = null;
    settle();
    wake();
    return rt;
  }

  // ---- input
  const at = (e) => {
    const dpr = window.devicePixelRatio || 1, box = canvas.getBoundingClientRect();
    return { x: ((e.clientX - box.left) * dpr - ox) / cw, y: ((e.clientY - box.top) * dpr - oy) / ch };
  };
  const target = opts.pointer ?? canvas;
  const onDown = (e) => { if (target === canvas) canvas.setPointerCapture?.(e.pointerId); rt?.pointerEvent({ type: 'down', ...at(e) }); };
  const onMove = (e) => rt?.pointerEvent({ type: 'move', ...at(e) });
  const onUp = (e) => rt?.pointerEvent({ type: 'up', ...at(e) });
  const onKey = (e) => {
    if (!rt || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = KEYS[e.key] ?? (e.key.length === 1 ? e.key : null);
    if (!k) return;
    e.preventDefault();
    if (rt.key(k) === 'quit') opts.onQuit?.();
  };
  target.addEventListener('pointerdown', onDown);
  target.addEventListener('pointermove', onMove);
  target.addEventListener('pointerup', onUp);
  if (opts.keyboard) window.addEventListener('keydown', onKey);

  // ---- lifecycle
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
  ro ? ro.observe(canvas) : window.addEventListener('resize', fit);
  let io = null, onScreen = true;
  const refresh = () => { visible = onScreen && !document.hidden; if (visible) wake(); };
  if (opts.pauseOffscreen !== false) {
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver((es) => { onScreen = es[es.length - 1].isIntersecting; refresh(); });
      io.observe(canvas);
    }
    document.addEventListener('visibilitychange', refresh);
  }
  const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  still = (opts.reducedMotion ?? 'respect') === 'respect' && !!mq?.matches;

  const host = {
    canvas,
    get runtime() { return rt; },
    get cols() { return cols; }, get rows() { return rows; },
    /** Swap the app. keepParams carries over current param values and theme; `params` replaces the mount's initial params. */
    load,
    /** Change a param or the theme from page code. */
    set: (key, value) => rt?.setParam(key, value),
    setTheme(name) { if (rt) { rt.themeName = name; rt.dirty = true; } },
    refit: fit,
    onTheme: opts.onTheme ?? null,
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      ro ? ro.disconnect() : window.removeEventListener('resize', fit);
      io?.disconnect();
      document.removeEventListener('visibilitychange', refresh);
      target.removeEventListener('pointerdown', onDown); target.removeEventListener('pointermove', onMove); target.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKey);
    },
  };

  fit();
  document.fonts?.ready.then(fit);
  if (app) load(app);
  return host;
}
