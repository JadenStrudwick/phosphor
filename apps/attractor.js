// Strange attractors as density plots: iterate a tiny 2D map a few hundred
// thousand times and count where the point lands. Parameters drift slowly, so
// the form keeps morphing.
import { Dots } from 'phosphor';

const MAPS = {
  clifford: (x, y, a, b, c, d) => [Math.sin(a * y) + c * Math.cos(a * x), Math.sin(b * x) + d * Math.cos(b * y)],
  dejong: (x, y, a, b, c, d) => [Math.sin(a * y) - Math.cos(b * x), Math.sin(c * x) - Math.cos(d * y)],
};
const SEEDS = { clifford: [-1.4, 1.6, 1.0, 0.7], dejong: [1.4, -2.3, 2.4, -2.1] };

export default {
  title: 'attractor',
  tagline: 'strange attractors // density accumulation',
  description: 'A two-line formula iterated 100k times a frame.',
  fps: 30,
  theme: 'flare',
  params: {
    map: { type: 'choice', options: Object.keys(MAPS), value: 'clifford' },
    drift: { type: 'range', min: 0, max: 2, step: 0.1, value: 0.6 },
    points: { label: 'k points / frame', type: 'range', min: 20, max: 400, step: 20, value: 200 },
    persist: { type: 'range', min: 0.5, max: 0.98, step: 0.02, value: 0.86 },
    halftone: { type: 'range', min: 0, max: 1, step: 0.1, value: 0.5 },
  },

  init: (ctx) => ({ d: new Dots(ctx.w, ctx.h), x: 0.1, y: 0.1, drawn: -1 }),

  draw(ctx, s) {
    const st = ctx.state, P = ctx.params, d = st.d;
    if (st.drawn !== ctx.frame) {
      st.drawn = ctx.frame;
      const f = MAPS[P.map], [a0, b0, c0, d0] = SEEDS[P.map], t = ctx.t * P.drift * 0.25;
      const a = a0 + 0.35 * Math.sin(t), b = b0 + 0.3 * Math.cos(t * 0.8), c = c0 + 0.3 * Math.sin(t * 0.6 + 1), dd = d0 + 0.3 * Math.cos(t * 0.9 + 2);
      d.fade(P.persist);
      const kx = d.w / 5, ky = d.h / 5, ox = d.w / 2, oy = d.h / 2, n = P.points * 1000;
      const wt = 0.05 * Math.min(1, (d.w * d.h) / 34560); // scale with canvas area
      let { x, y } = st;
      for (let i = 0; i < n; i++) { [x, y] = f(x, y, a, b, c, dd); d.plot(ox + x * kx, oy + y * ky, wt); }
      st.x = x; st.y = y;
    }
    d.draw(s, { palette: ctx.theme.ramp, max: 8, threshold: 0.02, log: true, dither: P.halftone });
  },
};
