// A rotating planet drawn in glyphs: continents from noise sampled on the
// sphere, a day/night terminator, clouds and city lights on the night side.
import { fbm, hash1, mix, scale, ramps } from 'phosphor';

export default {
  title: 'globe',
  tagline: 'procedural planet // glyph shading',
  description: 'Glyph picks brightness, colour picks material. Drag to turn the sun.',
  fps: 20,
  theme: 'volt',
  params: {
    seed: { type: 'range', min: 1, max: 50, step: 1, value: 4 },
    sea: { label: 'sea level', type: 'range', min: 0.3, max: 0.7, step: 0.02, value: 0.5 },
    spin: { type: 'range', min: 0, max: 2, step: 0.1, value: 0.4 },
    clouds: { type: 'range', min: 0, max: 1, step: 0.1, value: 0.5 },
    sun: { label: 'sun angle', type: 'range', min: -3.1, max: 3.1, step: 0.1, value: 0.9 },
    glyphs: { type: 'choice', options: ['tech', 'ascii', 'blocks', 'dots'], value: 'tech' },
  },

  draw(ctx, s) {
    const P = ctx.params, th = ctx.theme, p = ctx.pointer;
    if (p.down) ctx.set('sun', P.sun + p.dx * 0.06);
    const ramp = [...ramps[P.glyphs]], last = ramp.length - 1;
    const R = Math.min(s.w / 4, s.h / 2) * 0.92, cx = s.w / 2, cy = s.h / 2;
    const rot = ctx.t * P.spin * 0.35, cr = Math.cos(rot), sr = Math.sin(rot);
    const lx = Math.sin(P.sun) * 0.95, lz = Math.cos(P.sun) * 0.95, ly = -0.3, off = P.seed * 17.3;
    const tiltc = Math.cos(0.4), tilts = Math.sin(0.4);

    for (let j = 0; j < s.h; j++) {
      for (let i = 0; i < s.w; i++) {
        const nx = (i + 0.5 - cx) / (R * 2), ny = (j + 0.5 - cy) / R, d2 = nx * nx + ny * ny;
        if (d2 > 1) {
          // space: sparse stars and a thin atmosphere rim
          const rim = Math.max(0, 1 - (Math.sqrt(d2) - 1) * 14);
          if (rim > 0) s.set(i, j, '·', mix(th.bg, th.accent2, rim * 0.6 * Math.max(0.15, nx * lx + 0.5)));
          else if (hash1(i * 928371 + j * 1237) > 0.985) s.set(i, j, hash1(i + j * 77) > 0.5 ? '.' : '·', th.dim);
          continue;
        }
        const nz = Math.sqrt(1 - d2);
        // surface point in the planet's own frame: axial tilt, then spin
        const y1 = ny * tiltc - nz * tilts, z1 = ny * tilts + nz * tiltc;
        const x2 = nx * cr + z1 * sr, z2 = -nx * sr + z1 * cr;
        const height = 0.5 * fbm(x2 * 1.6 + z2 + off, y1 * 1.6 + off, 4) + 0.5 * fbm(y1 * 1.6 - z2 + off * 2, x2 * 1.6 + 7, 4);
        const cloud = fbm(x2 * 2.4 + z2 * 1.3 + ctx.t * 0.03 + 40, y1 * 3.2 + 40, 3);
        const light = Math.max(0, nx * lx + -ny * ly * -1 + nz * lz);
        const land = height > P.sea, ice = Math.abs(y1) > 0.86 - height * 0.12;
        let color, lum;
        if (ice) { color = th.fg; lum = 0.9; } else if (land) { color = mix(th.accent, th.fg, Math.min(1, (height - P.sea) * 3.5)); lum = 0.45 + (height - P.sea) * 2.2; } else { color = th.accent2; lum = 0.18 + (height / P.sea) * 0.22; }
        if (cloud > 1 - P.clouds * 0.55) { color = mix(color, th.fg, 0.8); lum = Math.max(lum, 0.75); }
        const lit = lum * (0.04 + light * 1.1);
        if (light < 0.06 && land && !ice && hash1(Math.floor(x2 * 60) * 7919 + Math.floor(y1 * 60) * 31 + Math.floor(z2 * 60)) > 0.82) {
          s.set(i, j, '∙', th.warn); // city lights
          continue;
        }
        const k = Math.min(1, lit);
        s.set(i, j, ramp[Math.max(light > 0.02 ? 1 : 0, Math.round(k * last))], scale(color, 0.25 + 0.75 * Math.min(1, lit * 1.4)));
      }
    }
  },
};
