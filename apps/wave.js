// A plane of points seen in perspective, rolling under layered waves. The grid
// is fixed in the world and the camera drifts forward over it, so points are
// sparse up close and pack into bright bands toward the horizon. The pointer
// drops a ripple where it touches the plane.
import { Dots, fbm } from 'phosphor';

export default {
  title: 'wave',
  tagline: 'point lattice // perspective swell',
  description: 'Move the pointer over the surface to ripple it.',
  fps: 30,
  theme: 'ion',
  params: {
    density: { type: 'range', min: 0.5, max: 2, step: 0.1, value: 1.2 },
    swell: { type: 'range', min: 0, max: 2, step: 0.1, value: 1 },
    speed: { type: 'range', min: 0, max: 3, step: 0.25, value: 1 },
    travel: { label: 'forward speed', type: 'range', min: 0, max: 2, step: 0.1, value: 0.4 },
  },

  init(ctx) { return { d: new Dots(ctx.w, ctx.h), scroll: 0, time: 0 }; },

  update(ctx) {
    const st = ctx.state, P = ctx.params;
    st.time += ctx.dt * P.speed; st.scroll += ctx.dt * P.travel;
  },

  draw(ctx, s) {
    const st = ctx.state, P = ctx.params, d = st.d, W = d.w, H = d.h, th = ctx.theme, t = st.time, p = ctx.pointer;
    const hy = -H * 0.12, f = W * 0.7, camH = 2.2, zFar = 7; // horizon above the top edge: the plane fills the view
    const zNear = Math.min(1, (camH * f) / ((H - hy) * 1.2));
    const step = 0.13 / P.density, off = st.scroll % step, base = Math.floor(st.scroll / step) * step;
    const rows = Math.ceil((zFar - zNear) / step), half = Math.ceil(((0.55 * W) / f) * zFar / step);
    // where the pointer's ray meets the plane
    let gx = 0, gz = -1;
    if (p.inside && p.y * 4 > hy + 6) { gz = (camH * f) / (p.y * 4 - hy); gx = ((p.x * 2 - W / 2) * gz) / f; }
    d.clear();
    for (let j = 0; j < rows; j++) {
      const z = zNear + (j + 1) * step - off, zw = z + st.scroll;
      // far rows land less than a dot apart on screen; scale their weight down so they don't pile up into a white bar
      const depth = (z - zNear) / (zFar - zNear), fadeFar = Math.min(1, (1 - depth) * 5) * Math.min(1, (camH * f * step) / (z * z)) * (0.7 + 0.3 * (1 - depth));
      const lim = (0.56 * W * z) / f;
      for (let i = -half; i <= half; i++) {
        const x = i * step;
        if (x < -lim || x > lim) continue;
        let y = 0.6 * Math.sin(x * 1.1 + t * 0.9) * Math.cos(zw * 0.8 - t * 0.6) + 1.5 * (fbm(x * 0.4 + t * 0.08, zw * 0.4, 2) - 0.5);
        if (gz > 0) { const r2 = (x - gx) ** 2 + (z - gz) ** 2; y += 0.7 * Math.exp(-r2 * 1.2) * Math.cos(Math.sqrt(r2) * 7 - ctx.t * 9); }
        y *= P.swell;
        const X = W / 2 + (x * f) / z, Y = hy + ((camH - y) * f) / z;
        const a = fadeFar * (0.2 + 1.1 * Math.min(1, Math.max(0, 0.5 + y * 0.9)) ** 1.6);
        d.plot(X, Y, a);
        if (z < 3.4) { d.plot(X + 1, Y, a); if (z < 2.6) { d.plot(X, Y + 1, a); d.plot(X + 1, Y + 1, a); } }
      }
    }
    d.draw(s, { palette: (v) => th.ramp(0.16 + 0.84 * v), max: 1.15, threshold: 0.03 });
    s.text(1, 0, `LATTICE ${rows}×${half * 2 + 1} ▪ Z ${(base + st.scroll % step).toFixed(1).padStart(5, '0')}`, th.dim);
  },
};
