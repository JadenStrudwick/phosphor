import { ramps, clamp } from './color.js';

/**
 * Immediate-mode widgets for micro apps. Call them from draw(); each one draws
 * itself and returns its result (clicked? / new value) for this frame.
 * Reach it through ctx.ui. Coordinates are view cells.
 */
export class UI {
  constructor(rt) { this.rt = rt; this.s = null; }
  begin(surface) { this.s = surface; }

  hot(x, y, w, h = 1) {
    const p = this.rt.pointer;
    return p.inside && p.x >= x && p.x < x + w && p.y >= y && p.y < y + h;
  }

  label(x, y, text, color) { return this.s.text(x, y, text, color ?? this.rt.theme.dim); }

  /** Returns true on the frame it is clicked. opts: { w, color, active } */
  button(x, y, label, opts = {}) {
    const th = this.rt.theme, color = opts.color ?? th.accent;
    const text = ` ${label} `, w = opts.w ?? text.length + 2;
    const hot = this.hot(x, y, w), lit = hot || opts.active;
    this.s.fill(x, y, w, 1, ' ', lit ? th.bg : color, lit ? color : th.faint);
    this.s.set(x, y, '▌', color, lit ? color : th.faint);
    this.s.set(x + w - 1, y, '▐', color, lit ? color : th.faint);
    this.s.textCenter(x + w / 2, y, text, lit ? th.bg : color);
    return hot && this.rt.pointer.pressed;
  }

  /** Returns the (possibly flipped) value. */
  toggle(x, y, label, value) {
    const th = this.rt.theme, text = `${value ? '■' : '□'} ${label}`;
    const hot = this.hot(x, y, text.length);
    this.s.text(x, y, text, value ? th.accent : hot ? th.fg : th.dim);
    return hot && this.rt.pointer.pressed ? !value : value;
  }

  /** Horizontal slider, drag to set. Returns the new value. */
  slider(x, y, w, value, min = 0, max = 1, color) {
    const th = this.rt.theme, p = this.rt.pointer;
    if (this.hot(x, y, w) && p.down) value = min + clamp((Math.floor(p.x) - x) / (w - 1)) * (max - min);
    const k = Math.round(((value - min) / (max - min || 1)) * (w - 1));
    for (let i = 0; i < w; i++) this.s.set(x + i, y, i === k ? '█' : i < k ? '━' : '─', i <= k ? color ?? th.accent : th.faint);
    return value;
  }

  /** Segmented level meter, frac in [0,1]. */
  meter(x, y, w, frac, color) {
    const th = this.rt.theme, k = Math.round(clamp(frac) * w);
    for (let i = 0; i < w; i++) this.s.set(x + i, y, i < k ? '▮' : '▯', i < k ? color ?? th.accent : th.faint);
  }

  /** Sparkline of the last w values of an array, scaled to [min,max]. */
  spark(x, y, w, data, opts = {}) {
    const th = this.rt.theme, bars = ramps.bars;
    const d = data.slice(-w);
    const min = opts.min ?? Math.min(...d), max = opts.max ?? Math.max(...d);
    d.forEach((v, i) => this.s.set(x + i, y, bars[Math.round(clamp((v - min) / (max - min || 1)) * 8)], opts.color ?? th.accent2));
  }

  /** Titled frame. Returns the inner rect { x, y, w, h }. */
  panel(x, y, w, h, title, color) {
    const th = this.rt.theme;
    this.s.box(x, y, w, h, color ?? th.faint, { title, titleFg: th.accent });
    return { x: x + 2, y: y + 1, w: w - 4, h: h - 2 };
  }
}
