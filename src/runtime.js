import { Surface } from './surface.js';
import { themes, themeNames, clamp } from './color.js';
import { mulberry32 } from './util.js';
import { layout, drawHud } from './hud.js';
import { UI } from './ui.js';

/** Validate an app spec and fill in defaults. An app is just an object. */
export function defineApp(spec) {
  if (!spec || typeof spec.draw !== 'function') throw new Error('a phosphor app must have a draw(ctx, s) function');
  return { name: 'untitled', fps: 30, params: {}, ...spec };
}

function normParams(spec = {}) {
  return Object.entries(spec).map(([key, p]) => {
    if (typeof p === 'number') p = { type: 'range', value: p, min: 0, max: p * 2 || 1 };
    else if (typeof p === 'boolean') p = { type: 'toggle', value: p };
    else if (Array.isArray(p)) p = { type: 'choice', options: p };
    else if (typeof p === 'function') p = { type: 'action', run: p };
    p = { key, label: key, ...p };
    p.type ??= p.options ? 'choice' : p.run ? 'action' : typeof p.value === 'boolean' ? 'toggle' : typeof p.value === 'string' ? 'text' : 'range';
    if (p.type === 'range') {
      p.min ??= 0; p.max ??= 1;
      p.step ??= (p.max - p.min) / 20;
      p.value ??= p.min;
    } else if (p.type === 'choice') p.value ??= p.options[0];
    else if (p.type === 'toggle') p.value = !!p.value;
    return p;
  });
}

/**
 * Runs one app: owns its state, clock, params, input and the composed screen.
 * Hosts (terminal, browser, headless) feed it time and events and present
 * `runtime.screen`.
 */
export class Runtime {
  constructor(app, opts = {}) {
    this.app = defineApp(app);
    this.defs = normParams(this.app.params);
    this.params = {};
    for (const d of this.defs) if (d.type !== 'action') this.params[d.key] = d.value;
    for (const [k, v] of Object.entries(opts.params ?? {})) this._assign(k, v);
    this.themeName = themes[opts.theme] ? opts.theme : themes[this.app.theme] ? this.app.theme : 'volt';
    this.hud = opts.hud ?? this.app.hud ?? true;
    this.seed = opts.seed ?? 1;
    this.sel = 0; this.paused = false; this.fps = 0; this.error = null;
    this.hits = []; this.drag = null; this.onExit = null;
    this.pointer = { x: -1, y: -1, dx: 0, dy: 0, down: false, pressed: false, released: false, inside: false };
    this.ui = new UI(this);
    const rt = this;
    this.ctx = {
      get w() { return rt.view.w; }, get h() { return rt.view.h; },
      get t() { return rt.t; }, get frame() { return rt.frame; },
      get theme() { return themes[rt.themeName]; }, get themeName() { return rt.themeName; },
      get state() { return rt.state; }, set state(v) { rt.state = v; },
      get paused() { return rt.paused; },
      dt: 0, params: this.params, pointer: this.pointer, ui: this.ui,
      rng: () => rt.rng(),
      restart: () => rt.start(),
      exit: (v) => rt.exit(v),
      set: (k, v) => rt.setParam(k, v),
    };
    this.resize(opts.cols ?? 100, opts.rows ?? 32);
  }

  get theme() { return themes[this.themeName]; }

  resize(cols, rows) {
    this.cols = Math.max(8, cols | 0); this.rows = Math.max(4, rows | 0);
    this.screen = new Surface(this.cols, this.rows);
    this.rect = layout(this);
    this.view = new Surface(this.rect.w, this.rect.h);
    this.start();
  }

  /** (Re)initialise the app: clock to zero, fresh seeded rng, init() → state. */
  start() {
    this.t = 0; this.frame = 0; this.error = null;
    this.rng = mulberry32(this.seed);
    this.state = {};
    this._guard(() => { this.state = this.app.init?.(this.ctx) ?? {}; });
    this.dirty = true;
  }

  _guard(fn) {
    try { fn(); } catch (e) { this.error ??= e; }
  }

  /** Advance by dt seconds and redraw if needed. Returns true if the screen changed. */
  tick(dt) {
    if (dt > 0) this.fps += (1 / dt - this.fps) * 0.08;
    dt = Math.min(dt, 1 / 15);
    const app = this.app, ctx = this.ctx;
    ctx.dt = dt;
    if (app.fps !== 0 && !this.paused && !this.error) {
      this.t += dt; this.frame++;
      this._guard(() => app.update?.(ctx));
      this.dirty = true;
    }
    if (!this.dirty) return false;
    const th = this.theme, v = this.view;
    if (app.clear !== false) v.clear(th.bg, th.fg);
    this.ui.begin(v);
    if (!this.error) this._guard(() => app.draw(ctx, v));
    this.screen.clear(th.bg, th.fg);
    this.screen.blit(v, this.rect.x, this.rect.y);
    drawHud(this);
    if (this.error) this._drawError();
    const p = this.pointer;
    p.pressed = p.released = false; p.dx = p.dy = 0;
    this.dirty = false;
    return true;
  }

  _drawError() {
    const s = this.screen, th = this.theme, r = this.rect;
    const lines = String(this.error?.stack ?? this.error).split('\n').slice(0, Math.max(1, r.h - 4));
    s.text(r.x + 1, r.y + 1, ' ▓ FAULT ', th.bg, th.warn);
    lines.forEach((l, i) => s.text(r.x + 1, r.y + 3 + i, l.slice(0, r.w - 2), i ? th.dim : th.warn));
  }

  exit(value) {
    queueMicrotask(() => this.onExit?.(value));
  }

  // ---- params ------------------------------------------------------------

  _assign(key, value) {
    const d = this.defs.find((x) => x.key === key);
    if (!d || d.type === 'action') return null;
    if (d.type === 'range') {
      value = Number(value);
      if (!Number.isFinite(value)) return null;
      value = clamp(d.min + Math.round((value - d.min) / d.step) * d.step, d.min, d.max);
      value = +value.toFixed(6);
    } else if (d.type === 'text') value = String(value);
    else if (d.type === 'toggle') value = value === 'false' ? false : !!value;
    else if (d.type === 'choice' && !d.options.includes(value)) return null;
    if (this.params[key] === value) return null;
    this.params[key] = value;
    return d;
  }

  setParam(key, value) {
    const d = this._assign(key, value);
    if (!d) return;
    this.dirty = true;
    if (d.reinit) this.start();
    else this._guard(() => this.app.param?.(this.ctx, key, value));
  }

  /** Nudge the selected param: dir is -1 or +1. */
  adjust(dir) {
    const d = this.defs[this.sel];
    if (!d) return;
    const v = this.params[d.key];
    if (d.type === 'range') this.setParam(d.key, v + dir * d.step);
    else if (d.type === 'toggle') this.setParam(d.key, !v);
    else if (d.type === 'choice') {
      const n = d.options.length;
      this.setParam(d.key, d.options[(d.options.indexOf(v) + dir + n) % n]);
    } else if (d.type === 'action') { this._guard(() => d.run(this.ctx)); this.dirty = true; }
  }

  // ---- input -------------------------------------------------------------

  /** Feed a key. Returns 'quit' when the host should leave the app. */
  key(k) {
    this.dirty = true;
    let used = false;
    if (!this.error) this._guard(() => { used = this.app.key?.(this.ctx, k) === true; });
    if (used) return;
    const n = this.defs.length;
    switch (k.length === 1 ? k.toLowerCase() : k) {
      case 'q': case 'escape': return 'quit';
      case ' ': this.paused = !this.paused; break;
      case 'r': this.start(); break;
      case 't': this.themeName = themeNames[(themeNames.indexOf(this.themeName) + 1) % themeNames.length]; break;
      case 'h': this.hud = !this.hud; this.resize(this.cols, this.rows); break;
      case '[': if (n) this.sel = (this.sel + n - 1) % n; break;
      case ']': if (n) this.sel = (this.sel + 1) % n; break;
      case ',': case '<': this.adjust(-1); break;
      case '.': case '>': case 'enter': this.adjust(1); break;
    }
  }

  /** Feed a pointer event: { type: 'down'|'up'|'move', x, y } in screen cells (may be fractional). */
  pointerEvent(ev) {
    this.dirty = true;
    const r = this.rect, p = this.pointer;
    if (r.panel) {
      if (ev.type === 'down') {
        const hit = this.hits.find((h) => ev.x >= h.x && ev.x < h.x + h.w && Math.floor(ev.y) === h.y);
        if (hit) {
          this.sel = hit.i;
          if (hit.slider) { this.drag = hit; this._slide(hit, ev.x); } else if (this.defs[hit.i].type !== 'range') this.adjust(1);
          return;
        }
      } else if (this.drag) {
        if (ev.type === 'move') this._slide(this.drag, ev.x); else this.drag = null;
        return;
      }
    }
    const x = ev.x - r.x, y = ev.y - r.y;
    if (p.inside) { p.dx += x - p.x; p.dy += y - p.y; }
    p.x = x; p.y = y;
    p.inside = x >= 0 && y >= 0 && x < r.w && y < r.h;
    if (ev.type === 'down' && p.inside) { p.down = true; p.pressed = true; }
    if (ev.type === 'up') { if (p.down) p.released = true; p.down = false; }
    if (!this.error) this._guard(() => this.app.pointer?.(this.ctx, { type: ev.type, x, y }));
  }

  _slide(hit, x) {
    const d = this.defs[hit.i];
    const f = clamp((Math.floor(x) - hit.x) / Math.max(1, hit.w - 1));
    this.setParam(d.key, d.min + f * (d.max - d.min));
  }
}

/**
 * Run an app with no display and return the final screen.
 * opts: { cols, rows, seconds, fps, params, hud, theme, seed, format: 'text'|'ansi'|'svg'|'surface' }
 */
export function renderApp(app, opts = {}) {
  const { seconds = 1, fps = 30, format = 'text' } = opts;
  const rt = new Runtime(app, opts);
  const n = rt.app.fps === 0 ? 1 : Math.max(1, Math.round(seconds * fps));
  for (let i = 0; i < n; i++) rt.tick(1 / fps);
  if (rt.error) throw rt.error;
  if (format === 'svg') return rt.screen.toSVG({ bg: rt.theme.bg });
  return format === 'surface' ? rt.screen : format === 'ansi' ? rt.screen.toANSI() : rt.screen.toString();
}

/**
 * Run an app inside a region of another app (a live sim behind a hero, a
 * preview tile, ...). Call embed.draw(ctx, s, x, y) from the parent's draw().
 */
export class Embed {
  constructor(app, w, h, opts = {}) {
    this.rt = new Runtime(app, { ...opts, cols: w, rows: h, hud: false });
    this.last = -1;
  }
  get params() { return this.rt.params; }
  get state() { return this.rt.state; }
  set(key, value) { this.rt.setParam(key, value); }
  resize(w, h) { if (w !== this.rt.cols || h !== this.rt.rows) this.rt.resize(w, h); }

  /** Step (once per parent frame), then blit at (x, y). opts: { input: forward the pointer (default true) } */
  draw(ctx, s, x = 0, y = 0, opts = {}) {
    const rt = this.rt, p = rt.pointer, q = ctx.pointer;
    rt.themeName = ctx.themeName;
    if (opts.input !== false) {
      p.x = q.x - x; p.y = q.y - y; p.dx = q.dx; p.dy = q.dy;
      p.inside = q.inside && p.x >= 0 && p.y >= 0 && p.x < rt.cols && p.y < rt.rows;
      p.down = q.down && p.inside; p.pressed = q.pressed && p.inside; p.released = q.released;
    }
    const fresh = ctx.frame !== this.last;
    this.last = ctx.frame;
    rt.paused = !fresh;
    rt.dirty = true;
    rt.tick(fresh ? ctx.dt : 0);
    s.blit(rt.screen, x, y);
  }
}
