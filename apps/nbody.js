// True N-body gravity: every body attracts every other (direct summation,
// leapfrog integration). A cold, slowly rotating disc collapses into clumps
// that merge into a single cluster.
import { Dots } from 'phosphor';

export default {
  title: 'nbody',
  tagline: 'direct-sum gravity // cold collapse',
  description: 'O(N²) forces every step. Clumps form, orbit and merge.',
  fps: 30,
  theme: 'flare',
  params: {
    bodies: { type: 'range', min: 100, max: 1200, step: 50, value: 600, reinit: true },
    spin: { type: 'range', min: 0, max: 1.2, step: 0.05, value: 0.55, reinit: true },
    speed: { type: 'range', min: 0, max: 3, step: 0.25, value: 1 },
    trails: { type: 'range', min: 0, max: 0.97, step: 0.01, value: 0.8 },
    reseed: { type: 'action', run: (ctx) => ctx.restart() },
  },

  init(ctx) {
    const n = ctx.params.bodies, rng = ctx.rng, f = () => new Float32Array(n);
    const st = { n, x: f(), y: f(), vx: f(), vy: f(), ax: f(), ay: f(), dots: new Dots(ctx.w, ctx.h), drawn: -1, energy: 0 };
    for (let i = 0; i < n; i++) {
      const r = Math.sqrt(rng()), a = rng() * Math.PI * 2;
      st.x[i] = r * Math.cos(a); st.y[i] = r * Math.sin(a);
      // solid-body spin as a fraction of circular speed, plus a little noise
      const v = ctx.params.spin * r;
      st.vx[i] = -v * Math.sin(a) + (rng() - 0.5) * 0.1; st.vy[i] = v * Math.cos(a) + (rng() - 0.5) * 0.1;
    }
    this.forces(st);
    return st;
  },

  forces(st) {
    const { n, x, y, ax, ay } = st, m = 1 / n, e2 = 0.004;
    ax.fill(0); ay.fill(0);
    for (let i = 0; i < n; i++) {
      const xi = x[i], yi = y[i];
      let fx = 0, fy = 0;
      for (let j = i + 1; j < n; j++) {
        const dx = x[j] - xi, dy = y[j] - yi, d2 = dx * dx + dy * dy + e2;
        const k = m / (d2 * Math.sqrt(d2));
        fx += dx * k; fy += dy * k;
        ax[j] -= dx * k; ay[j] -= dy * k;
      }
      ax[i] += fx; ay[i] += fy;
    }
  },

  update(ctx) {
    const st = ctx.state, { n, x, y, vx, vy, ax, ay } = st;
    const steps = 2, dt = (ctx.dt * ctx.params.speed * 0.35) / steps;
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < n; i++) { vx[i] += ax[i] * dt * 0.5; vy[i] += ay[i] * dt * 0.5; x[i] += vx[i] * dt; y[i] += vy[i] * dt; }
      this.forces(st);
      for (let i = 0; i < n; i++) { vx[i] += ax[i] * dt * 0.5; vy[i] += ay[i] * dt * 0.5; }
    }
  },

  draw(ctx, s) {
    const st = ctx.state, d = st.dots;
    if (st.drawn !== ctx.frame) {
      st.drawn = ctx.frame;
      d.fade(ctx.params.trails);
      const k = Math.min(d.w, d.h) * 0.36, ox = d.w / 2, oy = d.h / 2;
      for (let i = 0; i < st.n; i++) d.plot(ox + st.x[i] * k, oy + st.y[i] * k, 1);
    }
    d.draw(s, { palette: (t) => ctx.theme.ramp(0.18 + 0.82 * t), max: 12, threshold: 0.08, log: true, dither: 0.5 });
    s.text(1, 0, `N ${st.n} ▪ ${(st.n * (st.n - 1)) / 2} PAIRS/STEP`, ctx.theme.dim);
  },
};
