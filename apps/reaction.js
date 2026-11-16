// Gray-Scott reaction-diffusion: two chemicals, one feeds on the other.
// Tiny changes to feed/kill give spots, worms, mazes or dividing cells.
const PRESETS = {
  coral: [0.0545, 0.062], mitosis: [0.0367, 0.0649], worms: [0.078, 0.061],
  spots: [0.03, 0.062], maze: [0.029, 0.057], waves: [0.014, 0.045],
};

export default {
  title: 'reaction',
  tagline: 'gray-scott reaction-diffusion',
  description: 'Drag to seed chemical V. Presets set feed/kill.',
  fps: 30,
  theme: 'volt',
  params: {
    preset: { type: 'choice', options: Object.keys(PRESETS), value: 'coral' },
    speed: { label: 'steps / frame', type: 'range', min: 1, max: 24, step: 1, value: 10 },
    feed: { type: 'range', min: 0.01, max: 0.09, step: 0.001, value: 0.0545 },
    kill: { type: 'range', min: 0.04, max: 0.07, step: 0.0005, value: 0.062 },
    reseed: { type: 'action', run: (ctx) => ctx.restart() },
  },

  param(ctx, key, value) {
    if (key === 'preset') { ctx.set('feed', PRESETS[value][0]); ctx.set('kill', PRESETS[value][1]); }
  },

  init(ctx) {
    const W = ctx.w, H = ctx.h * 2, n = W * H;
    const st = { W, H, u: new Float32Array(n).fill(1), v: new Float32Array(n), u2: new Float32Array(n), v2: new Float32Array(n) };
    for (let k = 0; k < Math.max(6, (W * H) / 700); k++) this.seed(st, ctx.rng() * W, ctx.rng() * H, 2 + ctx.rng() * 3);
    return st;
  },

  seed(st, cx, cy, r) {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= st.W || y >= st.H) continue;
      st.v[x + y * st.W] = 0.9; st.u[x + y * st.W] = 0.3;
    }
  },

  update(ctx) {
    const st = ctx.state, { W, H } = st, F = ctx.params.feed, K = ctx.params.kill, p = ctx.pointer;
    if (p.down && p.inside) this.seed(st, p.x, p.y * 2, 2);
    for (let it = 0; it < ctx.params.speed; it++) {
      const { u, v, u2, v2 } = st;
      for (let y = 0; y < H; y++) {
        const ym = ((y + H - 1) % H) * W, yp = ((y + 1) % H) * W, y0 = y * W;
        for (let x = 0; x < W; x++) {
          const xm = (x + W - 1) % W, xp = (x + 1) % W, i = y0 + x;
          const a = u[i], b = v[i];
          const la = 0.2 * (u[y0 + xm] + u[y0 + xp] + u[ym + x] + u[yp + x]) + 0.05 * (u[ym + xm] + u[ym + xp] + u[yp + xm] + u[yp + xp]) - a;
          const lb = 0.2 * (v[y0 + xm] + v[y0 + xp] + v[ym + x] + v[yp + x]) + 0.05 * (v[ym + xm] + v[ym + xp] + v[yp + xm] + v[yp + xp]) - b;
          const r = a * b * b;
          u2[i] = a + la - r + F * (1 - a);
          v2[i] = b + 0.5 * lb + r - (K + F) * b;
        }
      }
      st.u = u2; st.u2 = u; st.v = v2; st.v2 = v;
    }
  },

  draw(ctx, s) {
    const { W, v } = ctx.state, ramp = ctx.theme.ramp;
    s.half((x, y) => ramp(Math.min(1, v[x + y * W] * 2.6)));
  },
};
