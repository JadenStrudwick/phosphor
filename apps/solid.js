// Raymarched signed-distance solids, shaded into glyphs. The classic
// "spinning donut", generalised: any shape you can write a distance function
// for can be rendered this way.
import { ramps } from 'phosphor';

const smin = (a, b, k) => { const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k)); return b + (a - b) * h - k * h * (1 - h); };

const SHAPES = {
  torus: (x, y, z) => Math.hypot(Math.hypot(x, z) - 1, y) - 0.42,
  blobs: (x, y, z, t) => {
    let d = 9;
    for (let i = 0; i < 4; i++) {
      const a = t * (0.7 + i * 0.23) + i * 1.9;
      d = smin(d, Math.hypot(x - Math.cos(a) * 0.9, y - Math.sin(a * 1.3) * 0.6, z - Math.sin(a) * 0.9) - 0.48, 0.5);
    }
    return d;
  },
  cube: (x, y, z) => {
    const qx = Math.abs(x) - 0.8, qy = Math.abs(y) - 0.8, qz = Math.abs(z) - 0.8;
    const box = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - 0.08;
    return Math.max(box, -(Math.hypot(x, y, z) - 1.05)); // sphere carved out
  },
  gyroid: (x, y, z) => {
    const g = Math.sin(x * 4) * Math.cos(y * 4) + Math.sin(y * 4) * Math.cos(z * 4) + Math.sin(z * 4) * Math.cos(x * 4);
    return Math.max(Math.abs(g) * 0.16 - 0.03, Math.hypot(x, y, z) - 1.35);
  },
};

export default {
  title: 'solid',
  tagline: 'raymarched distance fields',
  description: 'Shapes are distance functions, lit and mapped to a glyph ramp.',
  fps: 24,
  theme: 'volt',
  params: {
    shape: { type: 'choice', options: Object.keys(SHAPES), value: 'torus' },
    spin: { type: 'range', min: 0, max: 3, step: 0.1, value: 1 },
    glyphs: { type: 'choice', options: ['ascii', 'tech', 'blocks', 'dots', 'binary'], value: 'ascii' },
    gloss: { type: 'range', min: 0, max: 1, step: 0.1, value: 0.5 },
    colour: { type: 'toggle', value: true },
  },

  draw(ctx, s) {
    const P = ctx.params, f = SHAPES[P.shape], t = ctx.t * P.spin, th = ctx.theme;
    const ca = Math.cos(t * 0.7), sa = Math.sin(t * 0.7), cb = Math.cos(t * 0.43), sb = Math.sin(t * 0.43);
    // distance in the object's rotating frame
    const sd = (x, y, z) => {
      const x1 = x * ca + z * sa, z1 = -x * sa + z * ca;
      return f(x1, y * cb - z1 * sb, y * sb + z1 * cb, ctx.t);
    };
    const aspect = s.w / (s.h * 2), e = 0.002;
    s.field((u, v) => {
      const rx = (u - 0.5) * 2 * aspect * 0.46, ry = -(v - 0.5) * 2 * 0.46, rl = Math.hypot(rx, ry, 1);
      const dx = rx / rl, dy = ry / rl, dz = 1 / rl;
      let d = 0;
      for (let i = 0; i < 48; i++) {
        const x = dx * d, y = dy * d, z = dz * d - 4;
        const h = sd(x, y, z);
        if (h < 0.004) {
          const nx = sd(x + e, y, z) - sd(x - e, y, z), ny = sd(x, y + e, z) - sd(x, y - e, z), nz = sd(x, y, z + e) - sd(x, y, z - e);
          const nl = Math.hypot(nx, ny, nz) || 1;
          const diff = Math.max(0, (nx * -0.5 + ny * 0.7 + nz * -0.5) / nl);
          const spec = Math.pow(Math.max(0, (nx * -0.3 + ny * 0.5 + nz * -0.8) / nl), 24) * P.gloss;
          return 0.26 + diff * 0.62 + spec;
        }
        d += h * 0.9;
        if (d > 8) break;
      }
      return 0;
    }, { ramp: ramps[P.glyphs], palette: P.colour ? (k) => th.ramp(0.3 + 0.7 * k) : () => th.fg });
  },
};
