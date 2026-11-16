// Metaballs drawn as hard, flat colour bands: the field is thresholded rather
// than shaded, with a checker halftone as the outermost band. The result looks
// like a moving screen print. The pointer is an extra ball.
import { mix } from 'phosphor';

export default {
  title: 'blobs',
  tagline: 'metaballs // flat colour bands',
  description: 'Move the pointer to drag a blob through the others.',
  fps: 30,
  theme: 'volt',
  params: {
    count: { type: 'range', min: 3, max: 14, step: 1, value: 8, reinit: true },
    speed: { type: 'range', min: 0, max: 3, step: 0.25, value: 1 },
    size: { type: 'range', min: 0.5, max: 2, step: 0.1, value: 1 },
    halftone: { type: 'toggle', value: true },
    grid: { type: 'toggle', value: true },
  },

  init(ctx) {
    const balls = [];
    for (let i = 0; i < ctx.params.count; i++) {
      balls.push({ ax: 0.25 + ctx.rng() * 0.75, ay: 0.25 + ctx.rng() * 0.7, fx: 0.15 + ctx.rng() * 0.4, fy: 0.15 + ctx.rng() * 0.4, px: ctx.rng() * 6.28, py: ctx.rng() * 6.28, r: 0.07 + ctx.rng() * 0.09 });
    }
    return { balls, time: 0, bx: new Float32Array(16), by: new Float32Array(16), br: new Float32Array(16) };
  },

  update(ctx) { ctx.state.time += ctx.dt * ctx.params.speed; },

  draw(ctx, s) {
    const st = ctx.state, P = ctx.params, th = ctx.theme, W = ctx.w, H = ctx.h * 2, S = Math.min(W, H), t = st.time, p = ctx.pointer;
    const { bx, by, br } = st;
    let n = 0;
    for (const b of st.balls) {
      bx[n] = W / 2 + Math.sin(t * b.fx + b.px) * b.ax * W * 0.45;
      by[n] = H / 2 + Math.cos(t * b.fy + b.py) * b.ay * H * 0.42;
      br[n++] = (b.r * S * P.size) ** 2;
    }
    if (p.inside) { bx[n] = p.x; by[n] = p.y * 2; br[n++] = (0.13 * S * P.size) ** 2; }
    const dark = mix(th.bg, th.faint, 0.55);
    s.half((px, py) => {
      let f = 0;
      for (let i = 0; i < n; i++) { const dx = px - bx[i], dy = py - by[i]; f += br[i] / (dx * dx + dy * dy + 0.5); }
      if (f >= 2.6) return th.fg;
      if (f >= 1.55) return th.accent2;
      if (f >= 1) return th.accent;
      if (P.halftone) {
        if (f >= 0.72) return (px + py) & 1 ? th.accent : th.bg;
        if (f >= 0.55) return px % 2 === 0 && py % 2 === 0 ? th.accent : th.bg;
        if (f >= 0.42) return px % 4 === 0 && py % 4 === 0 ? th.dim : th.bg;
      }
      return P.grid && (px % 12 === 0 || py % 12 === 0) ? dark : th.bg;
    });
    s.text(1, 0, `ISO 1.00 / 1.55 / 2.60 ▪ ${String(n).padStart(2, '0')} BODIES`, th.dim);
  },
};
