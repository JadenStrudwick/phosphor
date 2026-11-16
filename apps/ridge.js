// Flying over ridged terrain drawn as stacked profile lines with hidden-line
// removal: lines are drawn nearest first, and each dot column remembers the
// highest point drawn so far, so anything behind a nearer ridge is skipped.
import { Dots, fbm, hash1, smoothstep } from 'phosphor';

function terrain(x, z, valley) {
  const n = fbm(x * 0.33 + 9.1, z * 0.33, 4), r = 1 - Math.abs(2 * n - 1);
  const h = r * r * 1.7 + 0.25 * fbm(x * 0.09, z * 0.09 + 4, 2);
  return valley ? h * (0.12 + 0.88 * smoothstep(0.2, 2.6, Math.abs(x))) : h;
}

export default {
  title: 'ridge',
  tagline: 'terrain flyover // hidden-line profiles',
  description: 'Profile lines of a noise landscape, occluded front to back.',
  fps: 30,
  theme: 'flare',
  params: {
    lines: { type: 'range', min: 12, max: 70, step: 2, value: 40 },
    height: { type: 'range', min: 0.2, max: 2, step: 0.1, value: 1 },
    speed: { type: 'range', min: 0, max: 3, step: 0.25, value: 1 },
    valley: { type: 'toggle', value: true },
    sun: { type: 'toggle', value: true },
  },

  init(ctx) {
    const d = new Dots(ctx.w, ctx.h);
    return { d, hor: new Float32Array(d.w), scroll: 0 };
  },

  update(ctx) { ctx.state.scroll += ctx.dt * ctx.params.speed * 1.1; },

  draw(ctx, s) {
    const st = ctx.state, P = ctx.params, { d, hor } = st, W = d.w, H = d.h, th = ctx.theme;
    const hy = H * 0.36, f = W * 0.6, camH = 0.95, amp = P.height;
    // the nearest line must start below the bottom edge so it never pops in
    const zNear = Math.min(1, (camH * f) / ((H - hy) * 1.15)), zFar = 10, gap = (zFar - zNear) / P.lines;
    const off = st.scroll % gap, base = Math.floor(st.scroll / gap) * gap;
    d.clear(); hor.fill(H);
    for (let j = 0; j < P.lines; j++) {
      const z = zNear + (j + 1) * gap - off, zw = zNear + (j + 1) * gap + base;
      const depth = (z - zNear) / (zFar - zNear), a = (1 - depth) ** 1.3 * Math.min(1, (1 - depth) * 12);
      let prev = -1;
      for (let x = 0; x < W; x++) {
        const y = hy + ((camH - terrain(((x - W / 2) * z) / f, zw, P.valley) * amp) * f) / z;
        if (y < hor[x]) {
          if (prev >= 0 && Math.abs(y - prev) > 1) d.line(x - 1, prev, x, y, a); else d.plot(x, y, a);
          hor[x] = y; prev = y;
        } else prev = -1;
      }
    }
    // sky: stars and a striped sun, only where no ridge covers the cell
    const R = H * 0.27, cx0 = W / 2, cy0 = hy - R * 0.25;
    for (let cy = 0; cy < s.h; cy++) {
      for (let cx = 0; cx < s.w; cx++) {
        if (cy * 4 + 3 >= Math.min(hor[cx * 2], hor[cx * 2 + 1])) continue;
        const inSun = (half) => {
          const dx = cx * 2 + 1 - cx0, dy = cy * 4 + 1 + half * 2 - cy0, row = cy * 2 + half - Math.round(cy0 / 2);
          return P.sun && dx * dx + dy * dy < R * R && !(row > 0 && row % 3 === 0);
        };
        const top = inSun(0), bot = inSun(1);
        if (top || bot) {
          const col = th.ramp(0.92 - 0.42 * Math.min(1, Math.max(0, (cy * 4 - (cy0 - R)) / (2 * R))));
          if (top && bot) s.set(cx, cy, 32, col, col); else s.set(cx, cy, top ? 0x2580 : 0x2584, col);
        } else {
          const r = hash1(cx * 131 + cy * 7919);
          if (r > 0.985) s.set(cx, cy, r > 0.995 ? '+' : '·', Math.sin(ctx.t * 2 + r * 900) > 0.2 ? th.dim : th.faint);
        }
      }
    }
    d.draw(s, { palette: (t) => th.ramp(0.2 + 0.62 * t), max: 1, threshold: 0.02 });
    s.text(1, 0, `ALT ${String(Math.round(camH * 1000)).padStart(4, '0')} ▪ DIST ${st.scroll.toFixed(1).padStart(6, '0')}`, th.dim);
  },
};
