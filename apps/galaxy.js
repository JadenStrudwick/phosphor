// Two disc galaxies on a bound orbit: massive cores attract each other and
// thousands of massless stars (restricted N-body, after Toomre & Toomre).
import { Dots } from 'phosphor';

const EPS2 = 0.09; // gravitational softening

function seedDisc(st, from, to, core, radius, tilt, rng) {
  const { pos, vel } = st, ct = Math.cos(tilt), sn = Math.sin(tilt);
  for (let i = from; i < to; i++) {
    // 18% of stars form a dense central bulge, the rest an even disc
    const r = rng() < 0.18 ? 0.08 + radius * 0.22 * rng() ** 1.5 : 0.3 + radius * Math.sqrt(rng()), a = rng() * Math.PI * 2;
    const vc = Math.sqrt((core.m * r * r) / Math.pow(r * r + EPS2, 1.5));
    const x = r * Math.cos(a), y = r * Math.sin(a), z = (rng() - 0.5) * 0.08;
    const vx = -vc * Math.sin(a), vy = vc * Math.cos(a);
    // tilt the disc about the x axis
    pos[i * 3] = core.x + x; pos[i * 3 + 1] = core.y + y * ct - z * sn; pos[i * 3 + 2] = core.z + y * sn + z * ct;
    vel[i * 3] = core.vx + vx; vel[i * 3 + 1] = core.vy + vy * ct; vel[i * 3 + 2] = core.vz + vy * sn;
  }
}

function step(st, dt) {
  const [A, B] = st.cores, { pos, vel, n } = st;
  // core ↔ core
  const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z;
  const inv = Math.pow(dx * dx + dy * dy + dz * dz + EPS2, -1.5);
  A.vx += B.m * dx * inv * dt; A.vy += B.m * dy * inv * dt; A.vz += B.m * dz * inv * dt;
  B.vx -= A.m * dx * inv * dt; B.vy -= A.m * dy * inv * dt; B.vz -= A.m * dz * inv * dt;
  // stars feel both cores
  for (let i = 0; i < n; i++) {
    const k = i * 3, x = pos[k], y = pos[k + 1], z = pos[k + 2];
    let ax = 0, ay = 0, az = 0;
    for (const c of st.cores) {
      const rx = c.x - x, ry = c.y - y, rz = c.z - z;
      const f = c.m * Math.pow(rx * rx + ry * ry + rz * rz + EPS2, -1.5);
      ax += rx * f; ay += ry * f; az += rz * f;
    }
    vel[k] += ax * dt; vel[k + 1] += ay * dt; vel[k + 2] += az * dt;
    pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
  }
  for (const c of st.cores) { c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; }
}

export default {
  title: 'galaxy',
  tagline: 'restricted n-body // tidal encounter',
  description: 'Drag to orbit the camera. Tidal tails form at first pericentre.',
  fps: 30,
  theme: 'ion',
  params: {
    stars: { type: 'range', min: 1000, max: 12000, step: 1000, value: 6000, reinit: true },
    ratio: { label: 'mass ratio', type: 'range', min: 0.1, max: 1, step: 0.1, value: 0.5, reinit: true },
    pericentre: { type: 'range', min: 1.5, max: 7, step: 0.5, value: 4.5, reinit: true },
    speed: { type: 'range', min: 0, max: 4, step: 0.25, value: 1 },
    zoom: { type: 'range', min: 0.4, max: 2.5, step: 0.1, value: 1 },
    trails: { type: 'range', min: 0, max: 0.95, step: 0.05, value: 0.7 },
    halftone: { type: 'range', min: 0, max: 1, step: 0.1, value: 0.7 },
    spin: { label: 'auto orbit', type: 'toggle', value: true },
  },

  init(ctx) {
    const n = ctx.params.stars, q = ctx.params.ratio, M = 1 + q;
    // cores start at apocentre of an eccentric bound orbit about the common centre of mass
    const ra = 11, rp = ctx.params.pericentre, v = Math.sqrt(M * (2 / ra - 2 / (ra + rp)));
    const A = { m: 1, x: (-q / M) * ra, y: 0, z: 0, vx: 0, vy: (-q / M) * v, vz: 0 };
    const B = { m: q, x: (1 / M) * ra, y: 0, z: 0, vx: 0, vy: (1 / M) * v, vz: 0 };
    const st = { n, cores: [A, B], pos: new Float32Array(n * 3), vel: new Float32Array(n * 3), dots: new Dots(ctx.w, ctx.h), yaw: 0.3, pitch: 1.0, drawn: -1 };
    const nA = Math.round(n / (1 + q * 0.8));
    seedDisc(st, 0, nA, A, 3.2, 0, ctx.rng);
    seedDisc(st, nA, n, B, 3.2 * Math.sqrt(q), 1.0, ctx.rng);
    return st;
  },

  update(ctx) {
    const st = ctx.state, P = ctx.params;
    const sub = Math.max(1, Math.ceil(P.speed * 5));
    for (let i = 0; i < sub; i++) step(st, (ctx.dt * P.speed * 4) / sub);
    if (P.spin) st.yaw += ctx.dt * 0.12;
  },

  draw(ctx, s) {
    const st = ctx.state, d = st.dots, p = ctx.pointer;
    if (p.down) { st.yaw += p.dx * 0.06; st.pitch = Math.max(0, Math.min(Math.PI, st.pitch + p.dy * 0.08)); }
    if (st.drawn !== ctx.frame || p.down) {
      st.drawn = ctx.frame;
      d.fade(p.down ? 0 : ctx.params.trails);
      const cy = Math.cos(st.yaw), sy = Math.sin(st.yaw), cp = Math.cos(st.pitch), sp = Math.sin(st.pitch);
      const k = (Math.min(d.w, d.h) / 18) * ctx.params.zoom, ox = d.w / 2, oy = d.h / 2;
      const put = (x, y, z, a) => d.plot(ox + (x * cy - y * sy) * k, oy + ((x * sy + y * cy) * cp - z * sp) * k, a);
      const { pos, n } = st, w = Math.max(0.12, 900 / n * 0.25);
      for (let i = 0; i < n; i++) put(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], w);
      for (const c of st.cores) for (let j = -1; j <= 1; j++) { put(c.x + j * 0.08, c.y, c.z, 2); put(c.x, c.y + j * 0.08, c.z, 2); }
    }
    d.draw(s, { palette: (t) => ctx.theme.ramp(0.25 + 0.75 * t), max: 10, threshold: 0.05, log: true, dither: ctx.params.halftone });
    const sep = Math.hypot(st.cores[1].x - st.cores[0].x, st.cores[1].y - st.cores[0].y, st.cores[1].z - st.cores[0].z);
    s.text(1, 0, `SEP ${sep.toFixed(2).padStart(5, '0')} KPC·U`, ctx.theme.dim);
    s.text(1, 1, `N ${st.n}`, ctx.theme.faint);
  },
};
