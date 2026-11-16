// Single-frame generative art: fps 0 means draw() runs once (and again when a
// param, the theme or the size changes). Deterministic for a given seed.
import { Surface, mulberry32, fbm, mix, ramps } from 'phosphor';

const WORDS = ['VOID', 'RELAY', 'ORBIT', 'SIGNAL', 'DRIFT', 'TETHER', 'ASCENT', 'VECTOR', 'CINDER', 'HALO'];

export default {
  title: 'poster',
  tagline: 'single frame // seeded composition',
  description: 'Change the seed for a new print.',
  fps: 0,
  theme: 'paper',
  params: {
    seed: { type: 'range', min: 1, max: 99, step: 1, value: 7 },
    grain: { type: 'range', min: 0, max: 1, step: 0.1, value: 0.5 },
    labels: { type: 'toggle', value: true },
  },
  draw(ctx, s) {
    const th = ctx.theme, P = ctx.params, rnd = mulberry32(P.seed * 7919);
    const W = s.w, H = s.h, aspect = 0.5;

    // ground texture
    s.field((u, v) => fbm(u * 9 + P.seed, v * 4) * P.grain, { ramp: '   ·.:', palette: (t) => mix(th.bg, th.dim, 0.3 + t) });

    // the disc: a dithered sun, sliced by horizon bands
    const cx = W * (0.5 + rnd() * 0.3), cy = H * (0.35 + rnd() * 0.2), R = H * (0.32 + rnd() * 0.18);
    const bands = 3 + Math.floor(rnd() * 4);
    s.field((_u, _v, x, y) => {
      const dx = (x - cx) * aspect, dy = y - cy, d = Math.hypot(dx, dy) / R;
      if (d > 1) return 0;
      if (dy > 0 && Math.floor((dy / R) * bands * 2) % 2 === 1) return 0;
      return 0.35 + 0.65 * (1 - (dy / R + 1) / 2);
    }, { ramp: ' ░▒▓█', palette: (t) => mix(th.accent2, th.accent, t), transparent: true });

    // orbit ring
    for (let a = 0; a < Math.PI * 2; a += 0.01) {
      const x = cx + (Math.cos(a) * R * 1.45) / aspect, y = cy + Math.sin(a) * R * 0.38;
      if (Math.sin(a) > -0.15 || Math.hypot((x - cx) * aspect, y - cy) > R) s.set(x, y, '━', th.fg);
    }

    // heavy type
    const word = WORDS[Math.floor(rnd() * WORDS.length)];
    const sx = Surface.bigTextWidth(word, 3) < W * 0.6 ? 3 : 2, sy = sx === 3 ? 2 : 1;
    const ty = H - 5 * sy - 3;
    s.fill(0, ty - 1, W, 5 * sy + 2, ' ', th.fg, th.fg);
    s.bigText(3, ty, word, th.bg, { sx, sy, bg: th.fg });
    const num = String(P.seed).padStart(2, '0');
    s.bigText(W - Surface.bigTextWidth(num, sx) - 3, ty, num, th.accent, { sx, sy, bg: th.fg });

    if (P.labels) {
      s.text(3, 1, '▌▐▌▌▐▐▌▐▌▌▌▐', th.fg);
      s.text(3, 2, `PRINT ${num}/99 ▪ PHOSPHOR EDITIONS`, th.fg);
      s.text(3, 3, `LAT ${(rnd() * 90).toFixed(3)} ▪ LON ${(rnd() * 180).toFixed(3)}`, th.dim);
      s.textRight(W - 3, 1, '◢ NOT FOR RESALE', th.accent);
      for (let i = 0; i < 6; i++) s.text(3 + Math.floor(rnd() * (W - 12)), 5 + Math.floor(rnd() * Math.max(1, ty - 8)), '+', th.fg);
      s.text(3, H - 1, ramps.blocks.repeat(3) + ' SEED-DETERMINISTIC ▪ ' + W + '×' + H, th.dim);
    }
  },
};
