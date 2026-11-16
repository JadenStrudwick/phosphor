// Buoyant plume: heat rises, cools and leaves smoke behind. Same solver as
// `fluid`, plus a buoyancy force driven by dye channel 0.
import { Fluid, mix } from 'phosphor';

export default {
  title: 'smoke',
  tagline: 'buoyant plume // heat + soot',
  description: 'Hold the pointer down to light a second fire.',
  fps: 30,
  theme: 'flare',
  params: {
    buoyancy: { type: 'range', min: 0, max: 300, step: 10, value: 140 },
    cooling: { type: 'range', min: 0.2, max: 4, step: 0.2, value: 1.4 },
    vorticity: { type: 'range', min: 0, max: 40, step: 2, value: 22 },
    width: { type: 'range', min: 0.05, max: 0.8, step: 0.05, value: 0.25 },
    wind: { type: 'range', min: -40, max: 40, step: 5, value: 0 },
    soot: { type: 'toggle', value: true },
  },

  init: (ctx) => new Fluid(ctx.w, ctx.h * 2, { channels: 2 }),

  update(ctx) {
    const f = ctx.state, P = ctx.params, dt = ctx.dt, { W, H } = f, [heat, soot] = f.dye;
    // a row of flickering burners along the floor
    const n = Math.max(1, Math.round(W * P.width / 3)), x0 = W / 2 - (n - 1) * 1.5;
    for (let i = 0; i < n; i++) {
      const k = 0.4 + ctx.rng() * 1.2;
      f.splat(x0 + i * 3 + (ctx.rng() - 0.5) * 2, H - 2, 3, P.wind * dt * 4, 0, 14 * k * dt, 0);
      if (P.soot) f.splat(x0 + i * 3, H - 3, 3, 0, 0, 5 * k * dt, 1);
    }
    const p = ctx.pointer;
    if (p.down && p.inside) { f.splat(p.x + 1, p.y * 2 + 1, 3.5, p.dx * 20, p.dy * 40, 22 * dt, 0); f.splat(p.x + 1, p.y * 2 + 1, 3.5, 0, 0, 6 * dt, 1); }
    f.step(dt, { buoyancy: P.buoyancy, vorticity: P.vorticity, fade: 0.35 });
    const keep = Math.exp(-P.cooling * dt);
    for (let i = 0; i < heat.length; i++) heat[i] *= keep;
    if (P.wind) for (let i = 0; i < f.u.length; i++) f.u[i] += P.wind * dt * 0.5 * Math.min(1, soot[i] + heat[i]);
  },

  draw(ctx, s) {
    const f = ctx.state, [heat, soot] = f.dye, R = f.R, th = ctx.theme;
    s.half((px, py) => {
      const n = px + 1 + (py + 1) * R, h = heat[n], k = soot[n];
      const base = k > 0.02 ? mix(th.bg, th.dim, Math.min(1, k * 0.9)) : th.bg;
      return h > 0.03 ? mix(base, th.ramp(Math.min(1, 0.15 + h * 0.9)), Math.min(1, h * 4)) : base;
    });
  },
};
