// Aurora curtains over a mountain silhouette. Each curtain is a wavy base line
// with fine vertical rays above it; light falls off slowly upward and sharply
// downward, the way real curtains have a hard lower edge.
import { fbm, noise2, hash1, mix, scale } from 'phosphor';

export default {
  title: 'aurora',
  tagline: 'curtains of light // half-block sky',
  description: 'Calm enough to sit behind text.',
  fps: 30,
  theme: 'ion',
  params: {
    curtains: { type: 'range', min: 1, max: 5, step: 1, value: 3 },
    speed: { type: 'range', min: 0, max: 3, step: 0.25, value: 1 },
    reach: { label: 'ray length', type: 'range', min: 0.3, max: 2, step: 0.1, value: 1 },
    stars: { type: 'toggle', value: true },
    mountains: { type: 'toggle', value: true },
  },

  init(ctx) {
    const W = ctx.w, n = 5;
    const ridge = new Float32Array(W);
    for (let x = 0; x < W; x++) ridge[x] = 0.07 + 0.2 * fbm((x / W) * 3.2 + 5, 2.2, 4) ** 1.4;
    return { base: new Float32Array(W * n), ray: new Float32Array(W * n), ridge, time: 0 };
  },

  update(ctx) { ctx.state.time += ctx.dt * ctx.params.speed; },

  draw(ctx, s) {
    const st = ctx.state, P = ctx.params, th = ctx.theme, W = ctx.w, H = ctx.h * 2, t = st.time, n = P.curtains;
    const { base, ray, ridge } = st, len = H * 0.34 * P.reach;
    for (let c = 0; c < n; c++) {
      for (let x = 0; x < W; x++) {
        const u = x / W;
        base[c * W + x] = H * (0.5 + 0.09 * c) + (fbm(u * 2.2 + c * 13.1 + t * 0.03, t * 0.05 + c * 7.7, 2) - 0.5) * H * 0.75;
        const fine = noise2(x * 0.33 + c * 91.3 + Math.sin(t * 0.2 + c) * 3, t * 0.45 + c * 3.1);
        const env = smooth(Math.min(1, Math.max(0, (noise2(u * 4 + c * 5.3 - t * 0.07, c * 9.9 + t * 0.09) - 0.3) / 0.45)));
        ray[c * W + x] = (0.2 + 0.8 * fine ** 1.8) * env * 1.6;
      }
    }
    const hi = mix(th.accent, th.warn, 0.25), sky = scale(th.accent, 0.07), ground = scale(th.faint, 0.45);
    s.half((px, py) => {
      if (P.mountains && py >= H * (1 - ridge[px])) return ground;
      let I = 0, hgt = 0;
      for (let c = 0; c < n; c++) {
        const dy = base[c * W + px] - py;
        const v = (dy >= 0 ? Math.exp(-dy / len) : Math.exp(dy / 1.3)) * ray[c * W + px];
        I += v; hgt += v * (dy > 0 ? dy / len : 0);
      }
      const bg = mix(th.bg, sky, py / H);
      if (I < 0.06) {
        if (P.stars) {
          const r = hash1(px * 53 + py * 977);
          if (r > 0.992) return Math.sin(t * 1.5 + r * 5000) > -0.3 ? (r > 0.998 ? th.fg : th.dim) : bg;
        }
        return bg;
      }
      // lime at the hard lower edge, shifting to the accent colour up the rays
      const col = mix(th.accent2, hi, Math.min(1, (hgt / I) * 1.5));
      return mix(mix(bg, col, Math.min(1, I)), th.fg, Math.max(0, I - 1) * 0.6);
    });
    s.text(1, 0, `KP ${(3 + 4 * noise2(t * 0.05, 1.5)).toFixed(1)} ▪ ${String(n).padStart(2, '0')} ARCS`, th.dim);
  },
};

const smooth = (v) => v * v * (3 - 2 * v);
