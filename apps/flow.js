// Thousands of particles riding a divergence-free (curl-noise) velocity field.
// Because the field has no sources or sinks, particles gather into ribbons
// instead of piling up. A second, sparser layer in the other accent colour
// gives the two-tone look. The pointer is a vortex.
import { Dots, fbm, mix } from 'phosphor';

export default {
  title: 'flow',
  tagline: 'curl noise // particle streams',
  description: 'Move the pointer to spin the stream; hold to push it away.',
  fps: 30,
  theme: 'volt',
  params: {
    particles: { type: 'range', min: 1000, max: 12000, step: 1000, value: 4000, reinit: true },
    detail: { type: 'range', min: 0.5, max: 4, step: 0.25, value: 1.5 },
    speed: { type: 'range', min: 0, max: 3, step: 0.25, value: 1 },
    drift: { label: 'field drift', type: 'range', min: 0, max: 1, step: 0.05, value: 0.3 },
    trails: { type: 'range', min: 0.5, max: 0.98, step: 0.02, value: 0.9 },
    twotone: { label: 'two tone', type: 'toggle', value: true },
  },

  init(ctx) {
    const n = ctx.params.particles, a = new Dots(ctx.w, ctx.h), b = new Dots(ctx.w, ctx.h);
    const x = new Float32Array(n), y = new Float32Array(n), life = new Float32Array(n);
    for (let i = 0; i < n; i++) { x[i] = ctx.rng() * a.w; y[i] = ctx.rng() * a.h; life[i] = 1 + ctx.rng() * 7; }
    return { n, a, b, x, y, life };
  },

  update(ctx) {
    const st = ctx.state, P = ctx.params, { a, b, x, y, life, n } = st, W = a.w, H = a.h, p = ctx.pointer;
    a.fade(P.trails); b.fade(P.trails);
    const k = (P.detail * 2.2) / Math.min(W, H), tau = ctx.t * P.drift * 0.12;
    // stream function: two noise layers sliding past each other, so the pattern morphs rather than scrolls
    const psi = (X, Y) => fbm(X * k, Y * k + tau, 2) + fbm(X * k + 31.7 - tau, Y * k + 11.1, 2);
    const v0 = P.speed * 55 / (2 * k), dt = Math.min(ctx.dt, 0.05);
    const px = p.x * 2, py = p.y * 4, R = Math.min(W, H) * 0.35;
    const wt = 0.5 * Math.min(1, (W * H) / 34560) * (4000 / n) ** 0.5;
    const second = P.twotone ? Math.floor(n * 0.14) : 0;
    for (let i = 0; i < n; i++) {
      const X = x[i], Y = y[i];
      // velocity = curl of the stream function; brightness follows speed², so slack water stays dark
      let vx = (psi(X, Y + 1) - psi(X, Y - 1)) * v0, vy = -(psi(X + 1, Y) - psi(X - 1, Y)) * v0;
      if (p.inside) {
        const dx = X - px, dy = Y - py, d = Math.hypot(dx, dy);
        if (d < R && d > 0.5) {
          const f = (1 - d / R) ** 2 * 160 / d;
          vx += -dy * f; vy += dx * f;
          if (p.down) { vx += dx * f * 2; vy += dy * f * 2; }
        }
      }
      const nx = X + vx * dt, ny = Y + vy * dt;
      (i < second ? b : a).line(X, Y, nx, ny, wt * Math.min(2.2, 0.04 + (vx * vx + vy * vy) / 1500));
      x[i] = nx; y[i] = ny;
      if ((life[i] -= dt) <= 0 || nx < 0 || ny < 0 || nx >= W || ny >= H) { x[i] = ctx.rng() * W; y[i] = ctx.rng() * H; life[i] = 2 + ctx.rng() * 6; }
    }
  },

  draw(ctx, s) {
    const { a, b, n } = ctx.state, th = ctx.theme;
    a.draw(s, { palette: (t) => th.ramp(0.22 + 0.7 * t), max: 3, threshold: 0.12, dither: 0.55 });
    if (ctx.params.twotone) b.draw(s, { palette: (t) => mix(th.bg, th.accent2, 0.35 + 0.65 * t), max: 2.5, threshold: 0.12, dither: 0.4 });
    s.text(1, 0, `STREAM ${String(n).padStart(5, '0')} ▪ ∇·V = 0`, th.dim);
  },
};
