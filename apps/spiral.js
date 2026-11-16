// A grand-design spiral galaxy. Stars ride slightly elliptical orbits, each
// rotated a little more than the one inside it (kinematic density waves), and
// light up as they pass through a rigidly rotating log-spiral arm pattern.
import { Dots } from 'phosphor';

export default {
  title: 'spiral',
  tagline: 'kinematic density waves',
  description: 'Drag to orbit the camera. Arms are a traffic jam of orbits, not a fixed set of stars.',
  fps: 30,
  theme: 'ion',
  params: {
    stars: { type: 'range', min: 2000, max: 16000, step: 1000, value: 12000, reinit: true },
    arms: { type: 'range', min: 1, max: 6, step: 1, value: 2 },
    twist: { label: 'winding', type: 'range', min: 0, max: 4, step: 0.1, value: 1.6 },
    ecc: { label: 'eccentricity', type: 'range', min: 0, max: 0.8, step: 0.05, value: 0.35 },
    speed: { type: 'range', min: 0, max: 4, step: 0.25, value: 1 },
    tilt: { type: 'range', min: 0, max: 1.5, step: 0.05, value: 0.95 },
    halftone: { type: 'range', min: 0, max: 1, step: 0.1, value: 0.6 },
    spin: { label: 'auto orbit', type: 'toggle', value: true },
  },

  init(ctx) {
    const n = ctx.params.stars, rng = ctx.rng;
    const a = new Float32Array(n), ph = new Float32Array(n), z = new Float32Array(n), w = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const bulge = rng() < 0.2;
      a[i] = bulge ? 0.04 + 0.22 * rng() ** 1.6 : 0.12 + 0.88 * Math.sqrt(rng()) * (0.6 + 0.4 * rng());
      ph[i] = rng() * Math.PI * 2;
      z[i] = (rng() + rng() - 1) * (bulge ? 0.09 : 0.02);
      w[i] = 0.55 / Math.max(0.1, a[i]); // flat rotation curve: angular speed ∝ 1/r
    }
    return { n, a, ph, z, w, dots: new Dots(ctx.w, ctx.h), yaw: 0 };
  },

  update(ctx) {
    const st = ctx.state, dt = ctx.dt * ctx.params.speed;
    for (let i = 0; i < st.n; i++) st.ph[i] += st.w[i] * dt;
    if (ctx.params.spin) st.yaw += ctx.dt * 0.05;
  },

  draw(ctx, s) {
    const st = ctx.state, P = ctx.params, d = st.dots, p = ctx.pointer;
    if (p.down) { st.yaw += p.dx * 0.05; ctx.set('tilt', P.tilt + p.dy * 0.04); }
    d.clear();
    const R = Math.min(d.w, d.h) * 0.62, ox = d.w / 2, oy = d.h / 2;
    const cy = Math.cos(st.yaw), sy = Math.sin(st.yaw), ct = Math.cos(P.tilt), stt = Math.sin(P.tilt);
    // keep brightness independent of canvas size: weight ∝ dots available per star
    const wt = Math.max(0.12, (6000 / st.n) * Math.min(1, (d.w * d.h) / 34560));
    for (let i = 0; i < st.n; i++) {
      const a = st.a[i], e = P.ecc * Math.min(1, a * 4), b = a * Math.sqrt(1 - e * e);
      const ex = a * Math.cos(st.ph[i]), ey = b * Math.sin(st.ph[i]);
      const th = a * P.twist * Math.PI, c = Math.cos(th), sn = Math.sin(th);
      const x = ex * c - ey * sn, y = ex * sn + ey * c;
      const X = x * cy - y * sy, Y = x * sy + y * cy;
      // stars brighten while crossing the arms (young hot stars form there);
      // the arm pattern is a log spiral rotating rigidly, slower than the stars
      let glow = 1;
      if (a > 0.12) {
        const phase = P.arms * (Math.atan2(y, x) - P.twist * 2.2 * Math.log(a + 0.05) - ctx.t * 0.12 * P.speed);
        glow = 0.2 + 3 * (0.5 + 0.5 * Math.cos(phase)) ** 3;
      }
      d.plot(ox + X * R, oy + (Y * ct - st.z[i] * stt) * R, wt * glow);
    }
    d.draw(s, { palette: (t) => ctx.theme.ramp(0.2 + 0.8 * t), max: 9, threshold: 0.1, log: true, dither: P.halftone });
  },
};
