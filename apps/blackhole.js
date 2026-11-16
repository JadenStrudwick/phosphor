// A black hole with an accretion disc, ray-traced per pixel. Each ray is bent
// by gravity (the standard Schwarzschild null-geodesic approximation), so the
// far side of the disc appears lifted over the top of the shadow.
import { noise2, hash1 } from 'phosphor';

export default {
  title: 'blackhole',
  tagline: 'gravitational lensing // ray-traced',
  description: 'Every pixel is a light ray bent by gravity. Drag up/down to change inclination.',
  fps: 20,
  theme: 'flare',
  params: {
    tilt: { label: 'inclination', type: 'range', min: 0.02, max: 0.6, step: 0.02, value: 0.14 },
    disc: { label: 'disc radius', type: 'range', min: 4, max: 14, step: 0.5, value: 9 },
    spin: { type: 'range', min: 0, max: 4, step: 0.25, value: 1 },
    doppler: { type: 'range', min: 0, max: 1, step: 0.1, value: 0.6 },
    stars: { type: 'toggle', value: true },
    quality: { label: 'ray steps', type: 'range', min: 30, max: 120, step: 10, value: 70 },
  },

  draw(ctx, s) {
    const P = ctx.params, th = ctx.theme, p = ctx.pointer;
    if (p.down) ctx.set('tilt', P.tilt - p.dy * 0.02);
    const W = s.w, H = s.h * 2, t = ctx.t * P.spin;
    const camR = 26, ce = Math.cos(P.tilt), se = Math.sin(P.tilt);
    // camera sits at (0, camR·sin, -camR·cos), looking at the origin; y is up
    const cx = 0, cy = camR * se, cz = -camR * ce;
    const fov = 0.62 / Math.min(W, H * 1.15), rin = 2.6, rout = P.disc, steps = P.quality;

    s.half((px, py) => {
      const sx = (px - W / 2) * fov, sy = -(py - H / 2) * fov;
      // ray direction in world space (camera basis: right = x, up = (0, ce, se), forward = (0, -se, ce))
      let vx = sx, vy = sy * ce - se, vz = sy * se + ce;
      const vl = Math.hypot(vx, vy, vz);
      vx /= vl; vy /= vl; vz /= vl;
      let x = cx, y = cy, z = cz, glow = 0;
      // conserved angular momentum squared: |pos × vel|²
      const hx = y * vz - z * vy, hy = z * vx - x * vz, hz = x * vy - y * vx, h2 = hx * hx + hy * hy + hz * hz;
      for (let i = 0; i < steps; i++) {
        const r2 = x * x + y * y + z * z;
        if (r2 < 1) return th.bg; // crossed the horizon (rs = 1)
        if (r2 > 1600 && i > 4) break;
        const r = Math.sqrt(r2), dt = Math.max(0.08, r * 0.09);
        const k = (-1.5 * h2) / (r2 * r2 * r);
        vx += x * k * dt; vy += y * k * dt; vz += z * k * dt;
        const ny = y + vy * dt;
        if ((y > 0) !== (ny > 0)) {
          const f = y / (y - ny), ix = x + vx * dt * f, iz = z + vz * dt * f, ir = Math.hypot(ix, iz);
          if (ir > rin && ir < rout) {
            const ang = Math.atan2(iz, ix), w = 3 / Math.pow(ir, 1.5);
            const band = noise2(ir * 2.2, (ang + t * w) * 3) * 0.6 + noise2(ir * 0.7 + 9, (ang + t * w) * 1.5) * 0.4;
            const fall = Math.pow(1 - (ir - rin) / (rout - rin), 1.6) * Math.min(1, (ir - rin) * 2);
            const beam = 1 + P.doppler * Math.cos(ang) * 0.9; // approaching side is brighter
            glow += (0.25 + 0.9 * band) * fall * beam;
            if (glow > 1) break;
          }
        }
        x += vx * dt; y = ny; z += vz * dt;
      }
      if (glow > 0.02) return th.ramp(Math.min(1, glow));
      if (P.stars) {
        // background stars, addressed by the *bent* outgoing direction
        const a = Math.floor((Math.atan2(vz, vx) + Math.PI) * 110), b = Math.floor((vy + 1) * 170);
        const hsh = hash1(a * 7919 + b * 104729);
        if (hsh > 0.992) return th.ramp(0.3 + (hsh - 0.992) * 80);
      }
      return th.bg;
    });
  },
};
