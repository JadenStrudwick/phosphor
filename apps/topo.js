// A slowly shifting topographic map. Heights come from fractal noise; a pixel
// is a contour line wherever its height band differs from its right or lower
// neighbour. Every fourth contour is an index line in the accent colour. A
// survey reticle follows the pointer (or wanders by itself) and reads the height.
import { fbm, noise2, mix, scale } from 'phosphor';

export default {
  title: 'topo',
  tagline: 'contour map // survey reticle',
  description: 'Quiet and legible: a good background for text.',
  fps: 30,
  theme: 'volt',
  params: {
    levels: { type: 'range', min: 6, max: 30, step: 1, value: 11 },
    scale: { label: 'map scale', type: 'range', min: 0.5, max: 4, step: 0.25, value: 1.25 },
    speed: { type: 'range', min: 0, max: 3, step: 0.25, value: 1 },
    sea: { label: 'sea level', type: 'range', min: 0, max: 0.6, step: 0.05, value: 0.3 },
    reticle: { type: 'toggle', value: true },
  },

  init(ctx) {
    return { h: new Float32Array((ctx.w + 1) * (ctx.h * 2 + 1)), time: 0 };
  },

  update(ctx) { ctx.state.time += ctx.dt * ctx.params.speed; },

  draw(ctx, s) {
    const st = ctx.state, P = ctx.params, th = ctx.theme, W = ctx.w, H = ctx.h * 2, R = W + 1, t = st.time, h = st.h;
    const k = P.scale / Math.min(W, H), N = P.levels;
    for (let y = 0; y <= H; y++) {
      for (let x = 0; x <= W; x++) {
        const X = x * k + t * 0.02, Y = y * k;
        // the second term slides through the first, so landforms rise and sink instead of only panning
        const v = fbm(X, Y, 4) + 0.3 * (noise2(X * 0.8 + 40, Y * 0.8 + t * 0.05) - 0.5);
        h[x + y * R] = Math.min(0.999, Math.max(0, (v - 0.5) * 1.9 + 0.5));
      }
    }
    const p = ctx.pointer;
    const rx = Math.floor(p.inside ? p.x : W * (0.5 + 0.36 * Math.sin(t * 0.21))), ry = Math.floor(p.inside ? p.y * 2 : H * (0.5 + 0.3 * Math.sin(t * 0.33 + 1)));
    const water = scale(th.accent2, 0.16), index = th.accent, minor = mix(th.bg, th.dim, 0.45), mark = th.accent2;
    s.half((px, py) => {
      const i = px + py * R, v = h[i], l = Math.floor(v * N), lr = Math.floor(h[i + 1] * N), ld = Math.floor(h[i + R] * N);
      if (P.reticle && (px === rx || py === ry) && (Math.abs(px - rx) + Math.abs(py - ry)) % 2 === 0 && Math.abs(px - rx) + Math.abs(py - ry) > 3) return mark;
      const sea = v < P.sea;
      if (l !== lr || l !== ld) {
        const top = Math.max(l, lr, ld);
        if (sea) return mix(water, th.accent2, 0.25);
        return top % 4 === 0 ? index : minor;
      }
      if (sea) return water;
      return mix(th.bg, th.faint, (l / N) * 0.6);
    });
    if (P.reticle) {
      const elev = Math.round((h[Math.min(W, rx) + Math.min(H, ry) * R] - P.sea) * 4000);
      const label = ` ${elev < 0 ? 'DEPTH' : 'ELEV'} ${String(Math.abs(elev)).padStart(4, '0')} M `;
      const lx = rx + 2 + label.length > W ? rx - 1 - label.length : rx + 2, ly = Math.max(0, (ry >> 1) - 1 < 1 ? (ry >> 1) + 1 : (ry >> 1) - 1);
      s.text(lx, ly, label, th.bg, mark);
    }
    s.text(1, 0, `GRID ${String(Math.floor(t * 0.02 * 1000)).padStart(5, '0')}E ▪ INTERVAL ${Math.round(4000 / N)} M`, th.dim);
  },
};
