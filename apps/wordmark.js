// A word made of particles. Each particle is tied to a home point inside the
// block lettering by a damped spring; every few seconds the springs let go, the
// particles drift on a noise field, then snap back. The pointer scatters them.
// Built as a hero for a personal site: set `word` to a name.
import { Dots, Surface, fbm, mix } from 'phosphor';

export default {
  title: 'wordmark',
  tagline: 'spring particles // lettering',
  description: 'Sweep the pointer through the letters. Set the word with --set word=NAME.',
  fps: 30,
  theme: 'volt',
  params: {
    word: { type: 'text', value: 'PHOSPHOR', reinit: true },
    particles: { type: 'range', min: 2000, max: 14000, step: 1000, value: 8000, reinit: true },
    hold: { label: 'hold seconds', type: 'range', min: 2, max: 20, step: 1, value: 7 },
    dissolve: { label: 'auto dissolve', type: 'toggle', value: true },
    force: { label: 'pointer force', type: 'range', min: 0, max: 3, step: 0.25, value: 1 },
    release: { type: 'action', run: (ctx) => { ctx.state.t0 = ctx.t - ctx.params.hold; } },
  },

  init(ctx) {
    const n = ctx.params.particles, word = ctx.params.word || ' ', d = new Dots(ctx.w, ctx.h);
    // rasterise the word at one cell per font block, then scale blocks to any (fractional) size in dots
    const mw = Math.max(1, Surface.bigTextWidth(word, 1)), mask = new Surface(mw, 5);
    mask.clear();
    mask.bigText(0, 0, word, 1, { sx: 1, sy: 1 });
    const bw = Math.min((d.w * 0.86) / mw, (d.h * 0.56) / (5 * 1.25)), bh = bw * 1.25;
    const ox = (d.w - mw * bw) / 2, oy = (d.h - 5 * bh) / 2;
    const cells = [];
    for (let i = 0; i < mask.ch.length; i++) if (mask.ch[i] === 0x2588) cells.push(i);
    const x = new Float32Array(n), y = new Float32Array(n), vx = new Float32Array(n), vy = new Float32Array(n);
    const hx = new Float32Array(n), hy = new Float32Array(n), stiff = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const c = cells.length ? cells[Math.floor(ctx.rng() * cells.length)] : 0;
      hx[i] = ox + ((c % mw) + ctx.rng()) * bw; hy[i] = oy + (Math.floor(c / mw) + ctx.rng()) * bh;
      x[i] = ctx.rng() * d.w; y[i] = ctx.rng() * d.h;
      stiff[i] = 0.5 + ctx.rng();
    }
    return { n, d, e: new Dots(ctx.w, ctx.h), x, y, vx, vy, hx, hy, stiff, t0: ctx.t, area: cells.length * bw * bh, bind: 1 };
  },

  update(ctx) {
    const st = ctx.state, P = ctx.params, { d, e, x, y, vx, vy, hx, hy, stiff, n } = st, p = ctx.pointer;
    // cycle: held for `hold` seconds, loose for 3.5, then re-form
    const cycle = P.hold + 3.5, ph = (ctx.t - st.t0) % cycle;
    const target = !P.dissolve || ph < P.hold ? 1 : 0;
    st.bind += (target - st.bind) * Math.min(1, ctx.dt * (target ? 2.5 : 6));
    const bind = st.bind, dt = Math.min(ctx.dt, 0.05), W = d.w, H = d.h;
    const px = p.x * 2, py = p.y * 4, R = Math.min(W, H) * 0.3, k = 3 / Math.min(W, H), tt = ctx.t * 0.15;
    const damp = Math.exp(-dt * (2 + 7 * bind));
    d.fade(0.5); e.fade(0.72);
    const wt = Math.min(1.2, (st.area * 1.1) / n), sparks = Math.floor(n * 0.1);
    for (let i = 0; i < n; i++) {
      let X = x[i], Y = y[i];
      let ax = (hx[i] - X) * 42 * stiff[i] * bind, ay = (hy[i] - Y) * 42 * stiff[i] * bind;
      if (bind < 0.98) {
        const ang = fbm(X * k + 3, Y * k + tt, 2) * 12.6;
        ax += Math.cos(ang) * 150 * (1 - bind); ay += Math.sin(ang) * 150 * (1 - bind);
      }
      if (p.inside) {
        const dx = X - px, dy = Y - py, dd = Math.hypot(dx, dy);
        if (dd < R && dd > 0.01) { const f = (1 - dd / R) ** 2 * 5200 * P.force / dd; ax += dx * f; ay += dy * f; }
      }
      vx[i] = (vx[i] + ax * dt) * damp; vy[i] = (vy[i] + ay * dt) * damp;
      X += vx[i] * dt; Y += vy[i] * dt;
      // loose particles wrap around the edges
      if (bind < 0.5) { if (X < 0) X += W; else if (X >= W) X -= W; if (Y < 0) Y += H; else if (Y >= H) Y -= H; }
      x[i] = X; y[i] = Y;
      // one particle in ten belongs to a second layer in the other accent colour, with longer trails
      (i < sparks ? e : d).plot(X, Y, wt);
    }
  },

  draw(ctx, s) {
    const st = ctx.state, th = ctx.theme;
    // a braille cell has one colour, so the later layer replaces the earlier one cell by cell:
    // draw the sparks first and let the main layer win wherever it has dots
    st.e.draw(s, { palette: (t) => mix(th.bg, th.accent2, 0.4 + 0.6 * t), max: 1.5, threshold: 0.2, dither: 0.3 });
    st.d.draw(s, { palette: (t) => th.ramp(0.38 + 0.5 * t), max: 2.2, threshold: 0.05, dither: 0.25 });
    s.text(1, 0, `${st.bind > 0.5 ? 'BOUND' : 'LOOSE'} ▪ N ${st.n}`, th.dim);
  },
};
