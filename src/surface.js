import { ramps } from './color.js';

const cp = (c) => (typeof c === 'string' ? c.codePointAt(0) : c);
const rampCache = new Map();
const rampOf = (r) => {
  let a = rampCache.get(r);
  if (!a) rampCache.set(r, (a = Array.from(r, (c) => c.codePointAt(0))));
  return a;
};

const BOX = {
  light: '┌─┐│└┘', heavy: '┏━┓┃┗┛', double: '╔═╗║╚╝', round: '╭─╮│╰╯',
};

// 3x5 block font. Each glyph is five rows, each digit is a 3-bit row mask.
const FONT = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755',
  I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644',
  Q: '25563', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255',
  Y: '55222', Z: '71247', 0: '75557', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616',
  6: '34652', 7: '71222', 8: '25252', 9: '25316', '-': '00700', '/': '11244', '.': '00002',
  ':': '02020', '+': '02720', _: '00007', ' ': '00000', '!': '22202', '>': '42124', '<': '12421',
};

/**
 * A grid of cells. Each cell has a glyph (code point), a foreground color and a
 * background color. Everything in Phosphor draws to a Surface; hosts present it.
 */
export class Surface {
  constructor(w, h) {
    this.w = Math.max(1, w | 0);
    this.h = Math.max(1, h | 0);
    const n = this.w * this.h;
    this.ch = new Uint32Array(n);
    this.fg = new Int32Array(n);
    this.bg = new Int32Array(n);
    this.clear();
  }

  clear(bg = -1, fg = 0xffffff) {
    this.ch.fill(32); this.fg.fill(fg); this.bg.fill(bg);
    return this;
  }

  /** Set one cell. Pass null/undefined for ch, fg or bg to leave it unchanged. */
  set(x, y, ch, fg, bg) {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = x + y * this.w;
    if (ch != null) this.ch[i] = cp(ch);
    if (fg != null) this.fg[i] = fg;
    if (bg != null) this.bg[i] = bg;
  }

  /** Draw a string. Returns the x after the last glyph. */
  text(x, y, str, fg, bg) {
    x = Math.floor(x);
    for (const c of String(str)) this.set(x++, y, c, fg, bg);
    return x;
  }
  /** Draw a string ending just before x. */
  textRight(x, y, str, fg, bg) {
    str = String(str);
    return this.text(x - [...str].length, y, str, fg, bg);
  }
  textCenter(cx, y, str, fg, bg) {
    str = String(str);
    return this.text(Math.round(cx - [...str].length / 2), y, str, fg, bg);
  }

  fill(x, y, w, h, ch, fg, bg) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, ch, fg, bg);
  }
  hline(x, y, w, ch = '─', fg) { for (let i = 0; i < w; i++) this.set(x + i, y, ch, fg); }
  vline(x, y, h, ch = '│', fg) { for (let i = 0; i < h; i++) this.set(x, y + i, ch, fg); }

  /** Box outline. opts: { style: light|heavy|double|round, title, titleFg, bg } */
  box(x, y, w, h, fg, opts = {}) {
    const b = BOX[opts.style] ?? BOX.light;
    if (opts.bg != null) this.fill(x, y, w, h, ' ', fg, opts.bg);
    this.hline(x + 1, y, w - 2, b[1], fg); this.hline(x + 1, y + h - 1, w - 2, b[1], fg);
    this.vline(x, y + 1, h - 2, b[3], fg); this.vline(x + w - 1, y + 1, h - 2, b[3], fg);
    this.set(x, y, b[0], fg); this.set(x + w - 1, y, b[2], fg);
    this.set(x, y + h - 1, b[4], fg); this.set(x + w - 1, y + h - 1, b[5], fg);
    if (opts.title) this.text(x + 2, y, ` ${opts.title} `.slice(0, Math.max(0, w - 4)), opts.titleFg ?? fg);
  }

  line(x0, y0, x1, y1, ch = '█', fg) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (let n = 0; n < 4096; n++) {
      this.set(x0, y0, ch, fg);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }

  /** Copy another surface onto this one. Source bg of -1 is transparent. */
  blit(src, dx = 0, dy = 0) {
    for (let y = 0; y < src.h; y++) {
      const ty = y + dy;
      if (ty < 0 || ty >= this.h) continue;
      for (let x = 0; x < src.w; x++) {
        const tx = x + dx;
        if (tx < 0 || tx >= this.w) continue;
        const i = x + y * src.w, j = tx + ty * this.w;
        this.ch[j] = src.ch[i]; this.fg[j] = src.fg[i];
        if (src.bg[i] >= 0) this.bg[j] = src.bg[i];
      }
    }
  }

  /**
   * Render a scalar field as glyphs: one sample per cell, intensity picks a
   * glyph from `ramp` and a color from `palette`.
   * src: (u, v, cx, cy) => value   — u,v in [0,1]
   *      or { data: Float32Array, w, h } sampled nearest.
   * opts: { x, y, w, h, ramp, palette, min, max, bg, transparent }
   *       bg: color or (t) => color; transparent: leave cells at zero intensity untouched
   */
  field(src, opts = {}) {
    const { x = 0, y = 0, min = 0, max = 1, palette, bg } = opts;
    const w = opts.w ?? this.w - x, h = opts.h ?? this.h - y;
    const ramp = rampOf(opts.ramp ?? ramps.ascii);
    const last = ramp.length - 1, inv = 1 / (max - min || 1);
    const isFn = typeof src === 'function';
    for (let cy = 0; cy < h; cy++) {
      for (let cx = 0; cx < w; cx++) {
        const u = (cx + 0.5) / w, v = (cy + 0.5) / h;
        let t = isFn ? src(u, v, cx, cy) : src.data[Math.min(src.w - 1, (u * src.w) | 0) + Math.min(src.h - 1, (v * src.h) | 0) * src.w];
        t = (t - min) * inv;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        if (t === 0 && opts.transparent) continue;
        this.set(x + cx, y + cy, ramp[Math.round(t * last)], palette ? palette(t) : null,
          typeof bg === 'function' ? bg(t) : bg);
      }
    }
  }

  /**
   * Half-block pixels: doubles vertical resolution, giving near-square pixels.
   * fn(px, py) => color, over a pixel grid of w × 2h.
   */
  half(fn, x = 0, y = 0, w = this.w - x, h = this.h - y) {
    for (let cy = 0; cy < h; cy++) {
      for (let cx = 0; cx < w; cx++) {
        const top = fn(cx, cy * 2), bot = fn(cx, cy * 2 + 1);
        if (top === bot) this.set(x + cx, y + cy, 32, top, top);
        else this.set(x + cx, y + cy, 0x2580, top, bot);
      }
    }
  }

  /** Chunky 3×5 block lettering. opts: { sx, sy, ch, gap }. Returns end x. */
  bigText(x, y, str, fg, opts = {}) {
    const { sx = 2, sy = 1, ch = '█', gap = 1, bg } = opts;
    for (const c of String(str).toUpperCase()) {
      const g = FONT[c] ?? FONT[' '];
      for (let r = 0; r < 5; r++) {
        const bits = +g[r];
        for (let k = 0; k < 3; k++) {
          if (bits & (4 >> k)) this.fill(x + k * sx, y + r * sy, sx, sy, ch, fg, bg);
        }
      }
      x += 3 * sx + gap * sx;
    }
    return x;
  }
  static bigTextWidth(str, sx = 2, gap = 1) { return [...String(str)].length * (3 + gap) * sx - gap * sx; }

  toString() {
    const rows = [];
    for (let y = 0; y < this.h; y++) {
      let r = '';
      for (let x = 0; x < this.w; x++) r += String.fromCodePoint(this.ch[x + y * this.w]);
      rows.push(r.replace(/\s+$/, ''));
    }
    return rows.join('\n');
  }

  /**
   * Export as a standalone SVG (crisp at any size; good for static posters and
   * no-JS fallbacks). opts: { cell: glyph width in px (default 9), bg: default background, font }
   */
  toSVG(opts = {}) {
    const cw = opts.cell ?? 9, ch = cw * 2, bg0 = opts.bg ?? 0;
    const hex = (c) => '#' + (c & 0xffffff).toString(16).padStart(6, '0');
    const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const W = this.w * cw, H = this.h * ch, out = [];
    const rect = (x, y, w, h, c, a) => out.push(`<rect x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" width="${+w.toFixed(2)}" height="${+h.toFixed(2)}" fill="${hex(c)}"${a ? ` opacity="${a}"` : ''}/>`);
    for (let y = 0; y < this.h; y++) {
      // backgrounds: merge horizontal runs
      for (let x = 0; x < this.w;) {
        const b = this.bg[x + y * this.w];
        let n = 1;
        while (x + n < this.w && this.bg[x + n + y * this.w] === b) n++;
        if (b >= 0 && b !== bg0) rect(x * cw, y * ch, n * cw, ch, b);
        x += n;
      }
      for (let x = 0; x < this.w; x++) {
        const i = x + y * this.w, c = this.ch[i], f = this.fg[i], px = x * cw, py = y * ch;
        if (c === 32) continue;
        if (c === 0x2588) rect(px, py, cw, ch, f);
        else if (c === 0x2580) rect(px, py, cw, ch / 2, f);
        else if (c >= 0x2581 && c <= 0x2587) { const h = (ch * (c - 0x2580)) / 8; rect(px, py + ch - h, cw, h, f); }
        else if (c === 0x258c) rect(px, py, cw / 2, ch, f);
        else if (c === 0x2590) rect(px + cw / 2, py, cw / 2, ch, f);
        else if (c >= 0x2591 && c <= 0x2593) rect(px, py, cw, ch, f, (c - 0x2590) * 0.25);
        else if (c >= 0x2800 && c < 0x2900) {
          const r = cw * 0.3;
          for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 2; dx++) if ((c - 0x2800) & BRAILLE[dy][dx]) rect(px + dx * cw / 2 + (cw / 2 - r) / 2, py + dy * ch / 4 + (ch / 4 - r) / 2, r, r, f);
        } else out.push(`<text x="${px + cw / 2}" y="${py + ch * 0.72}" fill="${hex(f)}">${esc(String.fromCodePoint(c))}</text>`);
      }
    }
    const font = opts.font ?? "'JetBrains Mono','Cascadia Mono',Consolas,'DejaVu Sans Mono',Menlo,monospace";
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="${font}" font-size="${(cw / 0.6).toFixed(1)}" text-anchor="middle" shape-rendering="crispEdges"><rect width="${W}" height="${H}" fill="${hex(bg0)}"/>${out.join('')}</svg>`;
  }

  toANSI() {
    let o = '', lf = -2, lb = -2;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const i = x + y * this.w, f = this.fg[i], b = this.bg[i];
        if (f !== lf) { o += `\x1b[38;2;${(f >> 16) & 255};${(f >> 8) & 255};${f & 255}m`; lf = f; }
        if (b !== lb) { o += b < 0 ? '\x1b[49m' : `\x1b[48;2;${(b >> 16) & 255};${(b >> 8) & 255};${b & 255}m`; lb = b; }
        o += String.fromCodePoint(this.ch[i]);
      }
      o += '\x1b[0m\n'; lf = lb = -2;
    }
    return o;
  }
}

const BRAILLE = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]];
const ORDER = [[0, 4 / 8], [6 / 8, 2 / 8], [3 / 8, 7 / 8], [5 / 8, 1 / 8]]; // ordered-dither ranks

/**
 * Braille dot canvas: 2×4 dots per cell, with a per-dot intensity so points
 * can accumulate (density) and fade (trails).
 */
export class Dots {
  constructor(cols, rows) {
    this.cols = cols; this.rows = rows;
    this.w = cols * 2; this.h = rows * 4;
    this.v = new Float32Array(this.w * this.h);
  }
  clear() { this.v.fill(0); }
  fade(k) { const v = this.v; for (let i = 0; i < v.length; i++) v[i] *= k; }
  plot(x, y, a = 1) {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.v[x + y * this.w] += a;
  }
  line(x0, y0, x1, y1, a = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) this.plot(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, a);
  }
  /**
   * opts: { x, y, palette, color, threshold, max, log, dither }
   * palette gets intensity/max. `log` maps intensity logarithmically, which
   * keeps structure visible when densities span orders of magnitude. `dither`
   * (0..1) raises the lighting threshold in an ordered pattern across the 8
   * dots of a cell, so density also shows as dot coverage, like a halftone.
   */
  draw(s, opts = {}) {
    const { x = 0, y = 0, palette, color = 0xffffff, threshold = 0.05, max = 1, log = false, dither = 0 } = opts;
    const lk = log ? 1 / Math.log1p(max / threshold) : 0;
    const v = this.v, W = this.w;
    for (let cy = 0; cy < this.rows; cy++) {
      for (let cx = 0; cx < this.cols; cx++) {
        let bits = 0, peak = 0;
        for (let dy = 0; dy < 4; dy++) {
          const row = (cy * 4 + dy) * W + cx * 2;
          for (let dx = 0; dx < 2; dx++) {
            const a = v[row + dx];
            if (a <= threshold) continue;
            let t = log ? Math.log1p(a / threshold) * lk : a / max;
            if (t > 1) t = 1;
            if (dither && t < ORDER[dy][dx] * dither) continue;
            bits |= BRAILLE[dy][dx];
            if (t > peak) peak = t;
          }
        }
        if (bits) s.set(x + cx, y + cy, 0x2800 + bits, palette ? palette(peak) : color);
      }
    }
  }
}
