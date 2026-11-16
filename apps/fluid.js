// Real-time incompressible fluid with two dyes, on half-block pixels.
import { Fluid, mix, scale, ramps } from 'phosphor';

export default {
  title: 'fluid',
  tagline: 'stable-fluids solver, two dyes',
  description: 'Drag in the field to stir and inject dye.',
  fps: 30,
  params: {
    viscosity: { type: 'range', min: 0, max: 2, step: 0.1, value: 0 },
    vorticity: { type: 'range', min: 0, max: 30, step: 1, value: 12 },
    fade: { type: 'range', min: 0, max: 1, step: 0.05, value: 0.25 },
    jets: { type: 'toggle', value: true },
    render: { type: 'choice', options: ['blocks', 'glyphs'], value: 'blocks' },
    clear: { type: 'action', run: (ctx) => ctx.state.clear() },
  },

  init: (ctx) => new Fluid(ctx.w, ctx.h * 2, { channels: 2 }),

  update(ctx) {
    const f = ctx.state, P = ctx.params, dt = ctx.dt, t = ctx.t, { W, H } = f;
    if (P.jets) {
      const r = Math.max(2, H / 16), power = W * 17.6 * dt;
      const a1 = Math.sin(t * 0.7) * 0.6, a2 = Math.PI + Math.sin(t * 0.53 + 1) * 0.6;
      f.splat(W * 0.12, H * 0.5 + Math.sin(t * 0.9) * H * 0.2, r, Math.cos(a1) * power, Math.sin(a1) * power, 6 * dt, 0);
      f.splat(W * 0.88, H * 0.5 + Math.cos(t * 0.8) * H * 0.2, r, Math.cos(a2) * power, Math.sin(a2) * power, 6 * dt, 1);
    }
    const p = ctx.pointer;
    if (p.down && p.inside) f.splat(p.x + 1, p.y * 2 + 1, Math.max(2, H / 14), p.dx * 40, p.dy * 80, 0.9, Math.floor(t / 3) % 2);
    f.step(dt, P);
  },

  draw(ctx, s) {
    const f = ctx.state, [a, b] = f.dye, R = f.R, th = ctx.theme;
    const color = (n) => {
      const x = a[n], y = b[n], d = x + y;
      if (d < 0.02) return th.bg;
      const k = d > 1 ? 1 : d;
      return y < 0.01 ? th.ramp(k) : mix(th.ramp(k), scale(th.accent2, 0.25 + k * 0.9), y / d);
    };
    if (ctx.params.render === 'blocks') s.half((px, py) => color(px + 1 + (py + 1) * R));
    else {
      s.field((_u, _v, cx, cy) => { const n = cx + 1 + (cy * 2 + 1) * R; return a[n] + b[n]; }, { ramp: ramps.tech });
      for (let cy = 0; cy < s.h; cy++) for (let cx = 0; cx < s.w; cx++) s.set(cx, cy, null, color(cx + 1 + (cy * 2 + 1) * R));
    }
  },
};
