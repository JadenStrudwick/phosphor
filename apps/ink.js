// A wind tunnel: dye streams flow left to right around block lettering, which
// acts as a solid obstacle. Built as a candidate hero banner for a website.
import { Fluid, Surface, mix, scale } from 'phosphor';

export default {
  title: 'ink',
  tagline: 'wind tunnel // lettering as obstacle',
  description: 'Flow sheds vortices off the letters. Drag to disturb it.',
  fps: 30,
  theme: 'ion',
  params: {
    word: { type: 'text', value: 'PHOSPHOR', reinit: true }, // set from code, CLI (--set word=HELLO) or MCP
    wind: { type: 'range', min: 5, max: 80, step: 5, value: 40 },
    streams: { type: 'range', min: 2, max: 16, step: 1, value: 9 },
    vorticity: { type: 'range', min: 0, max: 40, step: 2, value: 18 },
    fade: { type: 'range', min: 0, max: 1, step: 0.05, value: 0.1 },
    letters: { label: 'show letters', type: 'toggle', value: true },
  },

  init(ctx) {
    const f = new Fluid(ctx.w, ctx.h * 2, { channels: 2, open: true });
    // rasterise the word, as large as fits, into a mask
    const word = ctx.params.word, mask = new Surface(ctx.w, ctx.h);
    let sx = 1;
    while (Surface.bigTextWidth(word, sx + 1) <= ctx.w * 0.7 && 5 * Math.ceil((sx + 1) / 2) <= ctx.h * 0.5) sx++;
    const sy = Math.ceil(sx / 2);
    const x0 = Math.round((ctx.w - Surface.bigTextWidth(word, sx)) / 2), y0 = Math.round((ctx.h - 5 * sy) / 2);
    mask.clear();
    mask.bigText(x0, y0, word, 1, { sx, sy });
    const solidAt = (cx, cy) => cx >= 0 && cy >= 0 && cx < mask.w && cy < mask.h && mask.ch[cx + cy * mask.w] === 0x2588;
    f.setSolid((x, y) => solidAt(x - 1, (y - 1) >> 1));
    for (let i = 0; i < f.u.length; i++) f.u[i] = ctx.params.wind;
    return { f, mask, x0, y0, sx, sy, word };
  },

  update(ctx) {
    const { f } = ctx.state, P = ctx.params, { W, H, R } = f, [a, b] = f.dye;
    // inflow: hold the left columns at wind speed and feed the dye streams
    const gap = H / P.streams, wob = Math.sin(ctx.t * 0.6) * gap * 0.25;
    for (let y = 1; y <= H; y++) {
      for (let x = 0; x <= 2; x++) { f.u[x + y * R] = P.wind; f.v[x + y * R] = 0; }
      const k = (y + wob) / gap, band = Math.floor(k), frac = k - band;
      const on = frac > 0.3 && frac < 0.7 ? 1 : 0;
      (band % 2 ? b : a)[1 + y * R] = on; (band % 2 ? a : b)[1 + y * R] = 0;
      a[2 + y * R] = a[1 + y * R]; b[2 + y * R] = b[1 + y * R];
    }
    const p = ctx.pointer;
    if (p.down && p.inside) f.splat(p.x + 1, p.y * 2 + 1, 4, p.dx * 60, p.dy * 120, 0);
    else if (p.inside && (p.dx || p.dy)) f.splat(p.x + 1, p.y * 2 + 1, 3, p.dx * 25, p.dy * 50, 0);
    f.step(ctx.dt, { vorticity: P.vorticity, fade: P.fade });
  },

  draw(ctx, s) {
    const { f, mask } = ctx.state, [a, b] = f.dye, R = f.R, th = ctx.theme;
    s.half((px, py) => {
      const n = px + 1 + (py + 1) * R, x = a[n], y = b[n], d = x + y;
      if (d < 0.03) return th.bg;
      const k = Math.min(1, d);
      return mix(th.ramp(0.15 + k * 0.7), scale(th.accent2, 0.2 + k * 0.8), y / d);
    });
    if (ctx.params.letters) {
      for (let i = 0; i < mask.ch.length; i++) if (mask.ch[i] === 0x2588) { s.ch[i] = 0x2588; s.fg[i] = th.fg; s.bg[i] = th.fg; }
    }
  },
};
