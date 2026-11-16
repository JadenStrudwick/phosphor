// A stateless "shader" animation: every frame is a pure function of (u, v, t).
import { ramps } from 'phosphor';

export default {
  title: 'warp',
  tagline: 'procedural tunnel // pure function of time',
  description: 'No state: draw() maps (u, v, t) to intensity, the ramp and theme do the rest.',
  fps: 30,
  params: {
    speed: { type: 'range', min: 0, max: 4, step: 0.25, value: 1 },
    arms: { type: 'range', min: 0, max: 8, step: 1, value: 3 },
    depth: { type: 'range', min: 2, max: 12, step: 1, value: 6 },
    glyphs: { type: 'choice', options: ['tech', 'ascii', 'blocks', 'lines', 'binary'], value: 'tech' },
  },
  draw(ctx, s) {
    const P = ctx.params, t = ctx.t * P.speed, aspect = s.w / (s.h * 2);
    s.field((u, v) => {
      const x = (u - 0.5) * 2 * aspect, y = (v - 0.5) * 2;
      const r = Math.hypot(x, y), a = Math.atan2(y, x);
      const rings = Math.sin(P.depth / (r + 0.12) + t * 2.5 + a * P.arms);
      const spokes = Math.cos(a * 6 - t + r * 3);
      return (0.5 + 0.5 * rings * (0.75 + 0.25 * spokes)) * Math.min(1, r * 1.8);
    }, { ramp: ramps[P.glyphs], palette: ctx.theme.ramp });
  },
};
