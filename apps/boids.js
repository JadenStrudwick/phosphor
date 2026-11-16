// Flocking (Reynolds' boids): each bird steers by three local rules —
// separation, alignment, cohesion. The pointer is a predator.
import { Dots } from 'phosphor';

export default {
  title: 'boids',
  tagline: 'flocking // three local rules',
  description: 'Move the pointer through the flock to scatter it.',
  fps: 30,
  theme: 'volt',
  params: {
    birds: { type: 'range', min: 50, max: 900, step: 50, value: 400, reinit: true },
    separation: { type: 'range', min: 0, max: 3, step: 0.1, value: 1.4 },
    alignment: { type: 'range', min: 0, max: 3, step: 0.1, value: 1 },
    cohesion: { type: 'range', min: 0, max: 3, step: 0.1, value: 0.9 },
    sight: { type: 'range', min: 4, max: 24, step: 1, value: 11 },
    trails: { type: 'range', min: 0, max: 0.95, step: 0.05, value: 0.6 },
  },

  init(ctx) {
    const n = ctx.params.birds, d = new Dots(ctx.w, ctx.h), f = () => new Float32Array(n);
    const st = { n, d, x: f(), y: f(), vx: f(), vy: f(), drawn: -1 };
    for (let i = 0; i < n; i++) {
      st.x[i] = ctx.rng() * d.w; st.y[i] = ctx.rng() * d.h;
      const a = ctx.rng() * Math.PI * 2;
      st.vx[i] = Math.cos(a) * 30; st.vy[i] = Math.sin(a) * 30;
    }
    return st;
  },

  update(ctx) {
    const st = ctx.state, P = ctx.params, { n, x, y, vx, vy, d } = st, dt = ctx.dt;
    const W = d.w, H = d.h, r2 = P.sight * P.sight, near2 = r2 * 0.16;
    // spatial hash so neighbour search stays near-linear
    const cs = P.sight, gw = Math.ceil(W / cs), gh = Math.ceil(H / cs);
    const head = new Int32Array(gw * gh).fill(-1), next = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      const c = Math.min(gw - 1, Math.max(0, (x[i] / cs) | 0)) + Math.min(gh - 1, Math.max(0, (y[i] / cs) | 0)) * gw;
      next[i] = head[c]; head[c] = i;
    }
    const p = ctx.pointer, px = p.x * 2, py = p.y * 4;
    for (let i = 0; i < n; i++) {
      let cx = 0, cy = 0, ax = 0, ay = 0, sx = 0, sy = 0, k = 0;
      const gx = (x[i] / cs) | 0, gy = (y[i] / cs) | 0;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const qx = (gx + ox + gw) % gw, qy = (gy + oy + gh) % gh;
        for (let j = head[qx + qy * gw]; j >= 0; j = next[j]) {
          if (j === i) continue;
          let dx = x[j] - x[i], dy = y[j] - y[i];
          if (dx > W / 2) dx -= W; else if (dx < -W / 2) dx += W;
          if (dy > H / 2) dy -= H; else if (dy < -H / 2) dy += H;
          const d2 = dx * dx + dy * dy;
          if (d2 > r2 || d2 === 0) continue;
          cx += dx; cy += dy; ax += vx[j]; ay += vy[j]; k++;
          if (d2 < near2) { sx -= dx / d2; sy -= dy / d2; }
        }
      }
      let fx = 0, fy = 0;
      if (k) {
        fx += (cx / k) * P.cohesion * 1.2 + (ax / k - vx[i]) * P.alignment * 1.5 + sx * P.separation * 220;
        fy += (cy / k) * P.cohesion * 1.2 + (ay / k - vy[i]) * P.alignment * 1.5 + sy * P.separation * 220;
      }
      if (p.inside) {
        const dx = x[i] - px, dy = y[i] - py, d2 = dx * dx + dy * dy;
        if (d2 < 900) { const m = 9000 / (d2 + 20); fx += dx * m; fy += dy * m; }
      }
      vx[i] += fx * dt; vy[i] += fy * dt;
      const sp = Math.hypot(vx[i], vy[i]) || 1, want = Math.min(55, Math.max(22, sp));
      vx[i] *= want / sp; vy[i] *= want / sp;
    }
    for (let i = 0; i < n; i++) {
      x[i] = (x[i] + vx[i] * dt + W) % W; y[i] = (y[i] + vy[i] * dt + H) % H;
    }
  },

  draw(ctx, s) {
    const st = ctx.state, d = st.d;
    if (st.drawn !== ctx.frame) {
      st.drawn = ctx.frame;
      d.fade(ctx.params.trails);
      for (let i = 0; i < st.n; i++) {
        const sp = Math.hypot(st.vx[i], st.vy[i]) || 1;
        d.plot(st.x[i], st.y[i], 1);
        d.plot(st.x[i] - (st.vx[i] / sp) * 1.5, st.y[i] - (st.vy[i] / sp) * 1.5, 0.6);
      }
    }
    d.draw(s, { palette: (t) => ctx.theme.ramp(0.25 + 0.75 * t), max: 1.6, threshold: 0.12 });
  },
};
